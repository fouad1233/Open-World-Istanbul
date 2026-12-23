import { Group, Mesh, type Material } from 'three/webgpu';
import type { JobMap, JobService, LightHandle, LightService, ModelSign, PhysicsService, TileView, Unsubscribe } from '@contracts';
import type { ShopfrontInput } from '@contracts/ext/shopfronts.ts';
import { classMaterial, signAtlas, signGeometry } from '@kit/render/index.ts';
import { CELL, CELLS } from './build/cells.ts';
import { bound, ledGeometry, solidGeometry, still } from './meshes.ts';

type Cell = JobMap['shopfronts/cell']['out'];
interface Lamp { handle: LightHandle; opens: number; closes: number }
interface Square { x: number; z: number; index: number; group: Group | null; goods: Mesh | null; abort: AbortController | null; lamps: Lamp[]; off: Unsubscribe[]; triangles: number; signs: number }
interface Tile { view: TileView; input: ShopfrontInput; squares: Square[] }

/** Metres from the player: signs and awnings, how much longer they stay, goods on the pavement. */
const LOAD = 125, STAY = 35, GOODS = 65;
/** New texts painted into the atlas per task on the main thread; one takes about half a millisecond. */
const TEXTS = 3;

export const isOpen = (hour: number, opens: number, closes: number): boolean => closes - opens >= 24 || (hour - opens + 24) % 24 < (closes - opens + 24) % 24;

/** Everything one can read or touch, for the 128 m squares around the player. */
export class SignRing {
  readonly #tiles = new Set<Tile>();
  readonly #jobs: JobService;
  readonly #led: Material;
  readonly #lights: LightService | undefined;
  readonly #physics: PhysicsService | undefined;
  /** Shrinks with the quality preset. */
  scale = 1;
  triangles = 0;
  signs = 0;
  squares = 0;

  constructor(jobs: JobService, led: Material, lights: LightService | undefined, physics: PhysicsService | undefined) {
    this.#jobs = jobs;
    this.#led = led;
    this.#lights = lights;
    this.#physics = physics;
  }

  add(view: TileView, input: ShopfrontInput): void {
    const squares = Array.from({ length: CELLS * CELLS }, (_, index): Square => ({ x: view.data.x + ((index % CELLS) + 0.5) * CELL, z: view.data.z + (Math.floor(index / CELLS) + 0.5) * CELL, index, group: null, goods: null, abort: null, lamps: [], off: [], triangles: 0, signs: 0 })), tile = { view, input, squares };
    this.#tiles.add(tile);
    view.onDispose(() => {
      this.#tiles.delete(tile);
      for (const s of squares) this.#drop(s);
    });
  }

  update(x: number, y: number, z: number): void {
    const load = LOAD * this.scale;
    for (const tile of this.#tiles) for (const s of tile.squares) {
      const dx = Math.max(0, Math.abs(s.x - x) - CELL / 2), dz = Math.max(0, Math.abs(s.z - z) - CELL / 2), d = Math.hypot(dx, dz, Math.max(0, y - tile.view.data.heights[8580]! - 40));
      if (!s.abort && d < load) void this.#load(tile, s, d);
      else if (s.abort && d > load + STAY) this.#drop(s);
      if (s.goods) s.goods.visible = d < GOODS * this.scale;
    }
  }

  /** Lamps follow the opening hours. */
  setHour(hour: number): void {
    for (const tile of this.#tiles) for (const s of tile.squares) for (const l of s.lamps) l.handle.visible = isOpen(hour, l.opens, l.closes);
  }

  async #load(tile: Tile, s: Square, distance: number): Promise<void> {
    const abort = (s.abort = new AbortController()), { signal } = abort, opts = { priority: 30 - distance / 10, signal }, held: ModelSign[] = [];
    try {
      const data = await this.#jobs.run('shopfronts/cell', { ...tile.input, cell: s.index }, opts), atlas = signAtlas();
      // Painting a text takes time: a few per task, then the mesh finds all of them in the atlas.
      const texts = [...new Map(data.signs.map((sign) => [`${sign.font}|${sign.text}`, sign])).values()];
      for (let i = 0; i < texts.length; i += TEXTS) await this.#jobs.main(() => {
        for (const sign of texts.slice(i, i + TEXTS)) {
          atlas.acquire(sign.text, sign.font);
          held.push(sign);
        }
      }, opts);
      await this.#jobs.main(() => this.#show(tile, s, data), opts);
    } catch (e) {
      if (!signal.aborted) throw e;
    } finally {
      for (const sign of held) signAtlas().release(sign.text, sign.font);
    }
  }

  #show(tile: Tile, s: Square, data: Cell): void {
    const group = new Group(), x0 = (s.index % CELLS) * CELL, z0 = Math.floor(s.index / CELLS) * CELL, solid = classMaterial('solid');
    group.name = `shop signs ${s.index}`;
    const add = (g: ReturnType<typeof solidGeometry> | null, material: Material, name: string, shadow: boolean): Mesh | null => {
      if (!g) return null;
      bound(g, x0, z0, CELL, data.low, data.high);
      const mesh = still(new Mesh(g, material), name);
      mesh.castShadow = shadow;
      group.add(mesh);
      s.triangles += (g.index?.count ?? 0) / 3;
      return mesh;
    };
    add(data.solid && solidGeometry(data.solid), solid, 'boards and awnings', true);
    s.goods = add(data.goods && solidGeometry(data.goods), solid, 'goods', true);
    add(signGeometry(data.signs), classMaterial('sign'), 'signs', false);
    add(data.leds && ledGeometry(data.leds), this.#led, 'leds', false);
    s.signs = data.signs.length;
    const { x, z } = tile.view.data;
    if (this.#lights) for (const l of data.lamps) s.lamps.push({ handle: this.#lights.add({ position: [l.x + x, l.y, l.z + z], color: l.color, intensity: 34, range: 7.5, when: 'night' }), opens: l.opens, closes: l.closes });
    if (this.#physics && data.bodies.length) s.off.push(this.#physics.addStatic(data.bodies, { position: [x, 0, z], yaw: 0 }, 'static'));
    tile.view.group.add(group);
    group.updateMatrixWorld(true);
    s.group = group;
    this.triangles += s.triangles;
    this.signs += s.signs;
    this.squares++;
  }

  #drop(s: Square): void {
    s.abort?.abort();
    s.abort = null;
    if (!s.group) return;
    for (const l of s.lamps) l.handle.remove();
    for (const off of s.off) off();
    s.group.removeFromParent();
    for (const m of s.group.children) (m as Mesh).geometry.dispose();
    this.triangles -= s.triangles;
    this.signs -= s.signs;
    this.squares--;
    s.lamps = [];
    s.off = [];
    s.group = s.goods = null;
    s.triangles = s.signs = 0;
  }
}
