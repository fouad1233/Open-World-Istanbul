import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three/webgpu';
import type { GroundId, TileData, TileKey } from '@contracts';
import { parseTileKey } from '@core';
import { GROUND, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';

/** Metres per side; the picture is a torus, so moving only writes new rows. */
export const WINDOW = 128;
const STEP = 4;

/** Share of ground with tufts, blade length, share of flowers. */
const GRASS: Partial<Record<GroundId, readonly [number, number, number]>> = {
  grass: [1, 0.12, 0.03], park: [1, 0.1, 0.025], garden: [0.9, 0.15, 0.05], forest: [0.45, 0.26, 0.02], scrub: [0.9, 0.4, 0.07], cemetery: [0.95, 0.3, 0.06], farmland: [0.5, 0.32, 0.03], 'pitch-grass': [1, 0.05, 0], dirt: [0.06, 0.2, 0.02], yard: [0.03, 0.18, 0.02], rail: [0.05, 0.22, 0], grove: [0.12, 0.2, 0],
};
const TABLE = GROUND.map((g) => GRASS[g.id] ?? null);

/** How the ground looks at a place: brightness 0..1 around one half, straw 0..1, bare soil 0..1. */
export type Meadow = (ground: number, x: number, z: number, out: Float32Array) => void;
const EVEN: Meadow = (_ground, _x, _z, out) => void out.set([0.5, 0, 0]);
/** Steps of brightness and straw, packed above the length of the blades. */
export const TONES = 64;

/**
 * Height and growth of the ground round the camera, one texel per metre: x height, y share, z length + brightness and straw in whole
 * numbers, w class + flowers. Tufts and the ground below them get the same patches this way, and no shader has to work them out.
 */
export class GroundWindow {
  readonly texture: DataTexture;
  readonly #data = new Float32Array(WINDOW * WINDOW * 4);
  readonly #tile: (key: TileKey) => TileData | undefined;
  readonly #paved: (key: TileKey) => Uint8Array | undefined;
  readonly #meadow: Meadow;
  readonly #look = new Float32Array(3);
  /** First column and row, world metres. */
  #x = NaN;
  #z = NaN;
  #last: TileData | undefined;
  #bare: Uint8Array | undefined;

  constructor(tile: (key: TileKey) => TileData | undefined, paved: (key: TileKey) => Uint8Array | undefined = () => undefined, meadow: Meadow = EVEN) {
    this.#tile = tile;
    this.#paved = paved;
    this.#meadow = meadow;
    this.texture = new DataTexture(this.#data as Float32Array<ArrayBuffer>, WINDOW, WINDOW, RGBAFormat, FloatType);
    this.texture.name = 'grass-window';
    this.texture.magFilter = this.texture.minFilter = NearestFilter;
    this.texture.needsUpdate = true;
  }

  /** Something about this tile is new: reads its part of the window again. */
  refresh(key: TileKey): void {
    const { tx, tz } = parseTileKey(key), x0 = Math.max(this.#x, tx * TILE_SIZE), z0 = Math.max(this.#z, tz * TILE_SIZE), x1 = Math.min(this.#x + WINDOW, (tx + 1) * TILE_SIZE), z1 = Math.min(this.#z + WINDOW, (tz + 1) * TILE_SIZE);
    if (!(x0 < x1 && z0 < z1)) return;
    this.#last = undefined;
    this.#fill(x0, z0, x1, z1);
    this.#last = undefined;
    this.texture.needsUpdate = true;
  }

  follow(x: number, z: number): void {
    const x0 = Math.round((x - WINDOW / 2) / STEP) * STEP, z0 = Math.round((z - WINDOW / 2) / STEP) * STEP;
    if (x0 === this.#x && z0 === this.#z) return;
    const dx = x0 - this.#x, dz = z0 - this.#z;
    this.#last = undefined;
    if (!(Math.abs(dx) < WINDOW / 2 && Math.abs(dz) < WINDOW / 2)) this.#fill(x0, z0, x0 + WINDOW, z0 + WINDOW);
    else {
      if (dx) this.#fill(dx > 0 ? x0 + WINDOW - dx : x0, z0, dx > 0 ? x0 + WINDOW : x0 - dx, z0 + WINDOW);
      if (dz) this.#fill(x0, dz > 0 ? z0 + WINDOW - dz : z0, x0 + WINDOW, dz > 0 ? z0 + WINDOW : z0 - dz);
    }
    this.#x = x0;
    this.#z = z0;
    this.#last = undefined;
    this.texture.needsUpdate = true;
  }

  #fill(x0: number, z0: number, x1: number, z1: number): void {
    const d = this.#data, look = this.#look;
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      const o = ((z & (WINDOW - 1)) * WINDOW + (x & (WINDOW - 1))) * 4, t = this.#at(x, z);
      if (!t) {
        d[o + 1] = 0;
        continue;
      }
      const lx = x - t.x, lz = z - t.z, c = lz * TILE_SIZE + lx, id = t.ground[c]!, g = this.#bare?.[c] ? null : TABLE[id];
      // Neighbours read the height for their corners.
      d[o] = sampleHeight(t.heights, lx, lz);
      if (!g) {
        d[o + 1] = d[o + 2] = 0;
        d[o + 3] = id;
        continue;
      }
      this.#meadow(id, x + 0.5, z + 0.5, look);
      d[o + 1] = g[0] * (1 - look[2]!);
      d[o + 2] = g[1] * (1 - look[2]! * 0.4) + Math.round(look[0]! * (TONES - 1)) + Math.round(look[1]! * (TONES - 1)) * TONES;
      d[o + 3] = id + g[2];
    }
  }

  #at(x: number, z: number): TileData | undefined {
    const t = this.#last;
    if (t && x >= t.x && z >= t.z && x < t.x + TILE_SIZE && z < t.z + TILE_SIZE) return t;
    const key: TileKey = `${Math.floor(x / TILE_SIZE)}_${Math.floor(z / TILE_SIZE)}`;
    this.#bare = this.#paved(key);
    return (this.#last = this.#tile(key));
  }

  dispose(): void {
    this.texture.dispose();
  }
}
