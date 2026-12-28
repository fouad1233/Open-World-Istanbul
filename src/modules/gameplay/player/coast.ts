/** The coast of the real map with everything solid on it, for tests of the player in Node: terrain, streets, houses, landmarks, street furniture. */
import { existsSync, readFileSync } from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import type { ColliderShape, DistrictManifest, GameContext, JobService, PhysicsLayer, PhysicsService, TileKey, TileView, Unsubscribe, Vec3, WorldIndex, WorldPack, WorldService } from '@contracts';
import type { StreetTile } from '@contracts/ext/streets.ts';
import { Kernel } from '@core';
import { HEIGHT_ROW, innerHeights, TILE_SIZE } from '@kit/world/index.ts';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import { TestWorld } from './body/testing.ts';
import { Stage } from './stage.ts';

type Module = Record<string, unknown>;
// Modules do not import each other; a test may look at their files.
const engine = import.meta.glob<Module>('/src/modules/engine/{world/world-map,physics/shapes,physics/layers,streets/solidity,landmarks/catalogue}.ts');
const handlers = import.meta.glob<{ default: (input: unknown) => { output: unknown } | Promise<{ output: unknown }> }>('/src/modules/*/*/jobs/*.ts');
const DISTRICTS = import.meta.glob<DistrictManifest>('/src/content/districts/*/district.json', { eager: true, import: 'default' });
const FOLDER = 'public/worlds/istanbul/';
const part = async <T>(name: string): Promise<T> => (await engine[`/src/modules/engine/${name}.ts`]!()) as T;
const bytes = (file: string): ArrayBuffer => {
  const b = readFileSync(FOLDER + file);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

export const hasMap = existsSync(`${FOLDER}far.owc`);

/** Every job of the game, at once and in this thread. */
const jobs = {
  async run(name: string, input: unknown) {
    const [module, job] = name.split('/'), path = Object.keys(handlers).find((p) => p.endsWith(`/${module}/jobs/${job}.ts`))!;
    return (await (await handlers[path]!()).default(input)).output;
  },
  main: async (fn: () => unknown) => fn(),
} as unknown as JobService;

type AddStatic = (shapes: readonly ColliderShape[], at: { position: Vec3; yaw: number }) => Unsubscribe;
/** A place where the land ends in deep water. (nx, nz) points out to the sea. */
export interface Edge { x: number; z: number; nx: number; nz: number; height: number }

interface Site { id: string; file: string; x: number; z: number; yaw: number; entry: { y?: number; radius: number } }

/** Metres around the asked place in which things are solid. */
const AROUND = 70;

export class Coast {
  readonly stage: Stage;
  readonly world: WorldService;
  readonly #test: TestWorld;
  readonly #sites: Site[];
  readonly #built = new Set<string>();
  readonly #focus: { x: number; y: number; z: number };
  readonly #addStatic: AddStatic;

  static async open(): Promise<Coast> {
    await RAPIER.init();
    const [{ WorldMap }, { staticDescs }, { layerGroups }, { Solidity }, { collectSites }] = await Promise.all([
     
      part<{ WorldMap: new (o: object) => WorldService }>('world/world-map'), part<{ staticDescs(s: readonly ColliderShape[], at: Vec3, yaw: number): RAPIER.ColliderDesc[] }>('physics/shapes'),
      part<{ layerGroups(l: PhysicsLayer): number }>('physics/layers'),
      part<{ Solidity: new () => { add(t: StreetTile, v: TileView, p: PhysicsService, main: (f: () => void) => Promise<void>): Promise<void> } }>('streets/solidity'),
      part<{ collectSites(m: Iterable<DistrictManifest>, to: WorldService['toLocal'], report: (s: string) => void): Site[] }>('landmarks/catalogue'),
    ]);
    const test = new TestWorld(), focus = { x: 0, y: 0, z: 0 };
    // See the `physics` module: a search for soft bodies after every step, slower than the step itself.
    (test.world as unknown as { mapNewSoftBodies: () => void }).mapNewSoftBodies = () => undefined;
    const addStatic = (shapes: readonly ColliderShape[], { position, yaw }: { position: Vec3; yaw: number }, layer: PhysicsLayer = 'static'): Unsubscribe => {
      const all = staticDescs(shapes, position, yaw).map((d) => test.world.createCollider(d.setCollisionGroups(layerGroups(layer))));
      return () => all.forEach((c) => test.world.removeCollider(c, false));
    };
    Object.assign(test.physics, { addStatic, groups: layerGroups, groupsOf: () => layerGroups('character') });
    const ctx: GameContext = new Kernel([], { logLevel: 'error' }).context;
    const provide = ctx.services.provide.bind(ctx.services);
    provide('jobs', jobs);
    const index = JSON.parse(readFileSync(`${FOLDER}index.json`, 'utf8')) as WorldIndex, far = await jobs.run('world/far', bytes('far.owc'));
    const world = new WorldMap({
      ctx, pack: pack as unknown as WorldPack, index, far, manifests: Object.values(DISTRICTS), rings: { near: AROUND, mid: AROUND }, focus: () => focus,
      files: { name: 'disk', index: async () => index, far: async () => bytes('far.owc'), tile: async (key: TileKey) => bytes(`tiles/${key}.owt`) },
    });
    const near = (view: TileView) => (c: { x: number; z: number }): boolean => Math.hypot(view.data.x + c.x - focus.x, view.data.z + c.z - focus.z) < AROUND + 90;
    world.addLayer({
      id: 'ground', levels: ['near'], order: 0, required: true,
      async build(view) {
        const shore = await jobs.run('terrain/shore', view.source), at = { position: [view.data.x, 0, view.data.z] as Vec3, yaw: 0 };
        view.onDispose(addStatic([{ shape: 'heightfield', cells: HEIGHT_ROW - 3, size: TILE_SIZE, heights: shore?.heights ?? innerHeights(view.data.heights) }, ...(shore ? [{ shape: 'mesh', positions: shore.positions, indices: shore.indices } as const] : [])], at, 'terrain'));
        const streets = await jobs.run('streets/tile', { source: view.source, bridges: [] }), raised = streets.raised.filter(near(view)), firm = streets.firm.filter(near(view));
        await new Solidity().add({ ...streets, raised, firm }, { ...view, priority: 100, onDispose: view.onDispose.bind(view) } as TileView, test.physics, async (f) => f());
        const styles = { of: [], all: [] };
        const shell = await jobs.run('buildings/shell', { source: view.source, styles, level: 'near' } as never).catch(() => null);
        for (const c of shell?.colliders ?? []) if (c) view.onDispose(addStatic([{ shape: 'mesh', ...c }], at));
      },
    });
    return new Coast(test, world, collectSites(world.districts.values(), (at) => world.toLocal(at), () => undefined), focus, addStatic);
  }

  private constructor(test: TestWorld, world: WorldService, sites: Site[], focus: { x: number; y: number; z: number }, addStatic: AddStatic) {
    this.#test = test;
    this.world = world;
    this.#sites = sites;
    this.#focus = focus;
    this.#addStatic = addStatic;
    this.stage = new Stage(test, world);
  }

  /** Makes everything around a place solid. */
  async go(lat: number, lon: number): Promise<{ x: number; z: number }> {
    const { x, z } = this.world.toLocal([lat, lon]);
    Object.assign(this.#focus, { x, z });
    await this.world.prepare(x, z, AROUND);
    for (const s of this.#sites) {
      if (this.#built.has(s.id) || Math.hypot(s.x - x, s.z - z) - s.entry.radius > AROUND) continue;
      this.#built.add(s.id);
      const { model } = await jobs.run('landmarks/build', { file: s.file, id: s.id, lod: 0 });
      this.#addStatic(model.colliders, { position: [s.x, s.entry.y ?? Math.max(0, this.world.groundHeight(s.x, s.z)), s.z], yaw: s.yaw });
    }
    this.#test.world.step();
    return { x, z };
  }

  /** Height of whatever is on top at a place, seen from `from` metres; -9 = nothing down to half a metre below the sea. */
  top(x: number, z: number, from = 5): number {
    const { Ray } = RAPIER, h = this.#test.world.castRay(new Ray({ x, y: from, z }, { x: 0, y: -1, z: 0 }), from + 0.6, true, undefined, undefined, undefined, this.stage.player.body);
    return h ? from - h.timeOfImpact : -9;
  }

  /** Open water without anything in it down to a swimmer's feet, on the map and for bodies. */
  #open(x: number, z: number): boolean {
    return this.world.isWater(x, z) && this.top(x, z, 5) < -0.4 && !this.#test.world.castRay(new RAPIER.Ray({ x, y: 0.5, z }, { x: 0, y: -1, z: 0 }), 2, true);
  }

  /** Quays, piers and banks around a place, at most `count`, far apart: the one next to it first. */
  async edges(lat: number, lon: number, count: number): Promise<Edge[]> {
    const p = await this.go(lat, lon), found: Edge[] = [], out: Edge[] = [];
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a);
      let last = -9;
      for (let r = 0.5; r < 110; r += 0.5) {
        const x = p.x + dx * r, z = p.z + dz * r, y = this.top(x, z);
        if (last > 0.4 && last < 4.4 && y < 0.2 && [0.5, 1, 2, 3, 4].every((k) => this.#open(x + dx * k, z + dz * k))) found.push({ x: x - dx * 0.25, z: z - dz * 0.25, nx: 0, nz: 0, height: last });
        last = y;
      }
    }
    while (out.length < count) {
      let best: Edge | null = null, most = 12;
      for (const f of found) {
        const far = out.length ? Math.min(...out.map((q) => Math.hypot(q.x - f.x, q.z - f.z))) : 1000 - Math.hypot(f.x - p.x, f.z - p.z);
        if (far > most) [most, best] = [far, f];
      }
      if (!best) break;
      for (let k = 0; k < 32; k++) {
        const s = Math.sin((k / 16) * Math.PI), c = Math.cos((k / 16) * Math.PI);
        if (this.top(best.x + s * 1.5, best.z + c * 1.5) < 0.2) best.nx += s, best.nz += c;
      }
      const l = Math.hypot(best.nx, best.nz) || 1;
      best.nx /= l;
      best.nz /= l;
      out.push(best);
    }
    return out;
  }
}
