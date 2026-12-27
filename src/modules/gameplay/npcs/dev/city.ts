/** The real map without a picture: world, roads, entities and people run in Node. Used by tests and by `simulate.test.ts`. */
import { Object3D, Scene } from 'three/webgpu';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CharacterArchetype, CharacterHandle, CharacterLook, CharacterService, GameModule, JobService, ModuleManifest, Point3 } from '@contracts';
import '@contracts/ext/environment.ts';
import { Kernel, SeededRng, type ModuleSource } from '@core';

const manifests = import.meta.glob<ModuleManifest>('/src/modules/*/*/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/*/*/index.ts');
const jobFiles = import.meta.glob<{ default: (input: never) => unknown }>('/src/modules/*/{world,roads,seating,npcs,landmarks}/jobs/*.ts');
const people = import.meta.glob<CharacterArchetype>('/src/content/characters/*/index.ts', { eager: true, import: 'default' });
const MAP = join(process.cwd(), 'public/worlds/istanbul');

export const mapExists = existsSync(join(MAP, 'index.json'));

/** Workers do not exist here: a job runs at once. `pending` counts those that have not answered. */
function jobs(): JobService {
  const pending = { worker: 0, main: 0 };
  return {
    pending,
    async run(name: string, input: unknown) {
      const [module, job] = name.split('/'), path = Object.keys(jobFiles).find((p) => p.endsWith(`/${module}/jobs/${job}.ts`));
      if (!path) throw new Error(`no job ${name}`);
      pending.worker++;
      try {
        const result = (await ((await jobFiles[path]!()).default as unknown as { (i: unknown): unknown })(input)) as { output: unknown };
        return result.output as never;
      } finally {
        pending.worker--;
      }
    },
    main: (task) => Promise.resolve(task()),
  } as JobService;
}

/** Remembers what was asked of it, draws nothing. */
export class Puppet implements CharacterHandle {
  position: Point3 = { x: 0, y: 0, z: 0 };
  yaw = 0;
  visible = true;
  animation: CharacterHandle['animation'] = 'idle';
  held: string | null = null;
  gone = false;
  look: CharacterLook;
  constructor(look: CharacterLook) {
    this.look = look;
  }
  play(a: CharacterHandle['animation'], o?: { upperBody?: boolean }): void {
    if (!o?.upperBody) this.animation = a;
  }
  playClip(): void {}
  lookAt(): void {}
  hold(prop: string | null): void {
    this.held = prop;
  }
  bone(_: string, out: Point3): Point3 {
    return Object.assign(out, this.position);
  }
  setLook(look: CharacterLook): void {
    this.look = look;
  }
  dispose(): void {
    this.gone = true;
  }
}

export interface City {
  kernel: Kernel;
  /** What the environment service answers; write into it. */
  sky: { timeOfDay: number; day: number; rain: number; weather: string; date: { year: number; month: number; day: number }; night: number; wetness: number };
  player: { position: Point3; velocity: Point3; [key: string]: unknown };
  puppets: Set<Puppet>;
  step(dt?: number): void;
  /** Moves the player and waits until the tiles are there. */
  go(lat: number, lon: number): Promise<void>;
}

export async function openCity(lat: number, lon: number, modules: readonly string[] = ['world', 'roads', 'entities', 'interaction', 'npcs']): Promise<City> {
  const g = globalThis as Record<string, unknown>;
  g.document ??= { baseURI: 'http://map/' };
  g.fetch = async (url: string) => {
    const path = join(MAP, new URL(url).pathname.replace('/worlds/istanbul/', ''));
    return existsSync(path) ? new Response(readFileSync(path), { headers: { 'content-type': path.endsWith('.json') ? 'application/json' : 'application/octet-stream' } }) : new Response('', { status: 404 });
  };
  const sky: City['sky'] = { timeOfDay: 12, day: 0, rain: 0, weather: 'clear', date: { year: 2025, month: 5, day: 14 }, night: 0, wetness: 0 };
  const zero = { x: 0, y: 0, z: 0 }, puppets = new Set<Puppet>(), archetypes = new Map(Object.values(people).map((a) => [a.id, a]));
  const player: City['player'] = { id: 0, kind: 'player', position: { ...zero }, velocity: { ...zero }, yaw: 0, radius: 0.3, alive: true, tags: new Set(), mode: 'foot', vehicle: null, health: 100, character: null, lock: () => () => {}, damage() {} };
  const characters: CharacterService = {
    archetypes,
    randomLook: (id, seed) => (archetypes.get(id) ?? archetypes.get('local-man')!).look(new SeededRng(seed)),
    create(look) {
      const p = new Puppet(look);
      puppets.add(p);
      return p;
    },
  };
  // The police and others look at the clothes of the player from the first frame on.
  player.character = characters.create(characters.randomLook('local-man', 3));
  // Landmarks bring their floors only where they are shown.
  const model = (): object => ({ root: new Object3D(), dispose() {} }), camera = new Object3D();
  const stage = modules.includes('landmarks') ? { render: { scene: new Scene(), camera, quality: { level: 'low', nearRadius: 220, midRadius: 500, farRadius: 1000 } }, models: { instanced: model, instantiate: model } } : null;
  const stub: ModuleSource = {
    manifest: { id: 'stub', layer: 'engine', title: { tr: 'Sahne', en: 'Stage' }, summary: 'Stands in for everything with a picture.', provides: ['jobs', 'environment', 'player', 'characters', ...(stage ? (['render', 'models'] as const) : [])] },
    load: () => Promise.resolve({ default: { init(ctx) {
      const stubs = { jobs: jobs(), environment: { ...sky, sunDirection: zero, wind: zero, setTime() {}, setWeather() {}, timeScale: 1, snow: 0 }, player, characters, ...stage };
      for (const [name, service] of Object.entries(stubs)) ctx.services.provide(name as 'jobs', service as never);
    } } }),
  };
  const sources = Object.entries(manifests).filter(([, m]) => modules.includes(m.id)).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')] as ModuleSource['load'] }));
  const kernel = new Kernel([stub, ...sources], { params: new URLSearchParams({ shot: '1', at: `${lat},${lon}` }), logLevel: 'warn' });
  await kernel.boot();
  for (const id of modules) {
    const r = kernel.reports.get(id);
    if (r && r.state === 'failed') throw new Error(`${id}: ${String(r.reason)}`);
  }
  const { services } = kernel.context, environment = services.tryGet('environment')!;
  const city: City = {
    kernel, sky, player, puppets,
    step(dt = 1 / 30) {
      Object.assign(environment, sky);
      camera.position.copy(player.position);
      kernel.step(dt);
    },
    async go(la, lo) {
      const world = services.get('world'), { x, z } = world.toLocal([la, lo]);
      world.setFocus(() => player.position);
      Object.assign(player.position, { x, z, y: world.groundHeight(x, z) });
      // Between two steps everything arrives that is on its way: the same city on a fast machine and on a busy one.
      const { pending } = services.get('jobs'), late = performance.now() + 120000;
      for (let i = 0; i < 24; i++) {
        kernel.step(1 / 30);
        for (let calm = 0; calm < 5; ) {
          if (performance.now() > late) throw new Error(`the tiles around ${la}, ${lo} did not arrive in two minutes`);
          await new Promise((r) => setTimeout(r, 1));
          calm = pending.worker === 0 && (i < 2 || world.isReady(x, z, 150)) ? calm + 1 : 0;
        }
      }
      player.position.y = world.surfaceHeight(x, z);
    },
  };
  await city.go(lat, lon);
  return city;
}
