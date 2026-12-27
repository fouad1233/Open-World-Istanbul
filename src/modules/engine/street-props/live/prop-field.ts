import { Group, Vector3, type PerspectiveCamera } from 'three/webgpu';
import type { JobService, TileKey } from '@contracts';
import type { PlacedProps } from '@contracts/ext/street-props.ts';
import { parseTileKey } from '@core';
import { FADE_SECONDS, shrinkEye } from '@kit/render/index.ts';
import { TILE_SIZE } from '@kit/world/index.ts';
import { LIT } from '../shapes/kinds.ts';
import { ShapePool } from './shape-pool.ts';

/** Farthest prop that is drawn, metres. */
const HORIZON = 435;
const SQUARE = 64;
/** The list is made again after this many metres, or after this much turning (cosine). */
const STEP = 5, TURN = Math.cos(0.17);
/** Geometries that are built in one frame at most; 60 at once would be a visible stop. */
const NEW_LEVELS = 4;
/** Half the angle of the view with a reserve for turning. */
const CONE = 0.36;

export interface LiveTile {
  readonly key: TileKey;
  readonly x: number;
  readonly z: number;
  readonly props: PlacedProps;
  /** 1 = knocked over, drawn by somebody else. */
  readonly hidden: Uint8Array;
  /** Added to the kind: state of a traffic light. */
  readonly state: Uint8Array;
  /** `performance.now()` when it came: its props grow out of the ground. */
  readonly born: number;
}

/** `@light:red` and its two brothers. */
const states = (kind: string): string[] => (kind.endsWith(':red') ? LIT.map((s) => kind.replace(/red$/, s)) : [kind]);

/** Draws the props of all near tiles with one set of instanced meshes per kind, whatever the number of tiles. */
export class PropField {
  readonly root = new Group();
  readonly tiles = new Map<TileKey, LiveTile>();
  stretch = 1;
  /** Milliseconds of the last list. */
  ms = 0;
  drawn = 0;
  readonly #pools = new Map<string, ShapePool | null>();
  readonly #waiting = new Map<string, Promise<void>>();
  readonly #jobs: JobService;
  readonly #at = new Vector3(Infinity, 0, 0);
  readonly #looked = new Vector3();
  readonly #look = new Vector3();
  #dirty = true;

  constructor(jobs: JobService) {
    this.#jobs = jobs;
    this.root.name = 'street props';
  }

  /** Builds the kinds that nobody has asked for yet. */
  async load(kinds: readonly string[], priority: number): Promise<void> {
    const all = kinds.flatMap(states), missing = all.filter((k) => !this.#pools.has(k) && !this.#waiting.has(k));
    for (let i = 0; i < missing.length; i += 8) {
      const batch = missing.slice(i, i + 8), job = this.#jobs.run('street-props/shapes', batch, { priority: priority + 0.5 }).then((shapes) => {
        for (const k of batch) this.#pools.set(k, null);
        for (const s of shapes) this.#pools.set(s.kind, new ShapePool(s, this.root));
      });
      for (const k of batch) this.#waiting.set(k, job);
      void job.catch(() => {}).finally(() => batch.forEach((k) => this.#waiting.delete(k)));
    }
    await Promise.all(new Set(all.map((k) => this.#waiting.get(k))));
  }

  pool(tile: LiveTile, prop: number): ShapePool | null {
    const kind = tile.props.kinds[tile.props.kind[prop]!]!;
    return this.#pools.get(tile.state[prop] ? states(kind)[tile.state[prop]!]! : kind) ?? null;
  }

  add(key: TileKey, props: PlacedProps): LiveTile {
    const { tx, tz } = parseTileKey(key), tile: LiveTile = { key, x: tx * TILE_SIZE, z: tz * TILE_SIZE, props, hidden: new Uint8Array(props.count), state: new Uint8Array(props.count), born: performance.now() };
    this.tiles.set(key, tile);
    this.#dirty = true;
    return tile;
  }

  /** The same key may already belong to a newer view of the tile. */
  remove(tile: LiveTile): void {
    if (this.tiles.get(tile.key) === tile) this.tiles.delete(tile.key);
    this.#dirty = true;
  }

  touch(): void {
    this.#dirty = true;
  }

  update(camera: PerspectiveCamera): void {
    const eye = camera.position, look = camera.getWorldDirection(this.#look), { position } = this.root;
    shrinkEye.value.set(eye.x - position.x, eye.y, eye.z - position.z);
    if (!this.#dirty && eye.distanceToSquared(this.#at) < STEP * STEP && look.dot(this.#looked) > TURN) return;
    const t = performance.now();
    this.#dirty = false;
    this.#at.copy(eye);
    this.#looked.copy(look);
    this.#list(eye, look);
    this.ms += (performance.now() - t - this.ms) * 0.2;
  }

  #list(eye: Vector3, look: Vector3): void {
    // Numbers near zero keep their millimetres on the GPU.
    const ox = Math.round(eye.x / 256) * 256, oz = Math.round(eye.z / 256) * 256, level = Math.hypot(look.x, look.z), all = level < 0.75, dx = look.x / (level || 1), dz = look.z / (level || 1);
    const pools: ShapePool[] = [];
    this.root.position.set(ox, 0, oz);
    this.root.updateMatrixWorld(true);
    for (const p of this.#pools.values()) if (p) {
      p.clear();
      pools.push(p);
    }
    shrinkEye.value.set(eye.x - ox, eye.y, eye.z - oz);
    const now = performance.now();
    let drawn = 0, growing = false;
    ShapePool.allowance = NEW_LEVELS;
    const horizon = HORIZON * this.stretch;
    for (const tile of this.tiles.values()) {
      if (Math.max(tile.x - eye.x, eye.x - tile.x - TILE_SIZE, tile.z - eye.z, eye.z - tile.z - TILE_SIZE) > horizon) continue;
      const { cells, kind, kinds, place } = tile.props, own = kinds.map((k) => this.#pools.get(k) ?? null), size = Math.min(1, (now - tile.born) / (FADE_SECONDS * 1000) + 0.02);
      growing ||= size < 1;
      for (let c = 0; c < 64; c++) {
        if (cells[c] === cells[c + 1]) continue;
        const cx = tile.x + ((c & 7) + 0.5) * SQUARE - eye.x, cz = tile.z + ((c >> 3) + 0.5) * SQUARE - eye.z, far = Math.hypot(cx, cz);
        if (far - 46 > horizon || (!all && far > 90 && cx * dx + cz * dz < far * CONE - 46)) continue;
        for (let i = cells[c]!; i < cells[c + 1]!; i++) {
          if (tile.hidden[i]) continue;
          const o = i * 5, x = place[o]! - eye.x, y = place[o + 1]! - eye.y, z = place[o + 2]! - eye.z, d = Math.sqrt(x * x + y * y + z * z);
          // What stands close behind the camera still throws its shadow into the picture.
          if (d > horizon || (!all && d > 40 && x * dx + z * dz < d * CONE)) continue;
          const pool = tile.state[i] ? this.pool(tile, i) : own[kind[i]!];
          if (!pool || d > pool.reach[2] * this.stretch) continue;
          pool.add(d, this.stretch, place[o]! - ox, place[o + 1]!, place[o + 2]! - oz, place[o + 3]!, place[o + 4]! * size);
          drawn++;
        }
      }
    }
    for (const p of pools) p.send(eye.x - ox, eye.y, eye.z - oz, this.stretch);
    this.drawn = drawn;
    this.#dirty = growing || ShapePool.allowance < 0;
  }

  get stats(): string {
    let calls = 0, triangles = 0;
    for (const p of this.#pools.values()) if (p) {
      calls += p.drawCalls;
      triangles += p.triangles;
    }
    return `${this.drawn} props, ${calls} calls, ${Math.round(triangles / 1000)} K triangles`;
  }

  dispose(): void {
    this.root.removeFromParent();
    for (const p of this.#pools.values()) p?.dispose();
    this.#pools.clear();
    this.tiles.clear();
  }
}
