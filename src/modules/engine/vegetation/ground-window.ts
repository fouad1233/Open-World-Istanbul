import { DataTexture, FloatType, NearestFilter, RGBAFormat } from 'three/webgpu';
import type { GroundId, TileData, TileKey } from '@contracts';
import { GROUND, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';

/** Metres per side; the picture is a torus, so moving only writes new rows. */
export const WINDOW = 128;
const STEP = 4;

/** Share of ground with tufts, blade length, share of flowers. */
const GRASS: Partial<Record<GroundId, readonly [number, number, number]>> = {
  grass: [1, 0.2, 0.05], park: [1, 0.17, 0.05], garden: [0.9, 0.24, 0.09], forest: [0.42, 0.3, 0.03], scrub: [0.95, 0.44, 0.1], cemetery: [0.95, 0.38, 0.08], farmland: [0.5, 0.36, 0.04], 'pitch-grass': [1, 0.09, 0], dirt: [0.1, 0.24, 0.02], yard: [0.035, 0.22, 0.02], rail: [0.05, 0.25, 0],
};
const TABLE = GROUND.map((g) => GRASS[g.id] ?? null);

/** Height and growth of the ground round the camera, one texel per metre: x height, y share, z length, w class + flowers. */
export class GroundWindow {
  readonly texture: DataTexture;
  readonly #data = new Float32Array(WINDOW * WINDOW * 4);
  readonly #tile: (key: TileKey) => TileData | undefined;
  /** First column and row, world metres. */
  #x = NaN;
  #z = NaN;
  #last: TileData | undefined;

  constructor(tile: (key: TileKey) => TileData | undefined) {
    this.#tile = tile;
    this.texture = new DataTexture(this.#data as Float32Array<ArrayBuffer>, WINDOW, WINDOW, RGBAFormat, FloatType);
    this.texture.name = 'grass-window';
    this.texture.magFilter = this.texture.minFilter = NearestFilter;
    this.texture.needsUpdate = true;
  }

  /** Reads everything again at the next move: a tile came or went. */
  forget(): void {
    this.#x = this.#z = NaN;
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
    const d = this.#data;
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) {
      const o = ((z & (WINDOW - 1)) * WINDOW + (x & (WINDOW - 1))) * 4, t = this.#at(x, z);
      if (!t) {
        d[o + 1] = 0;
        continue;
      }
      const lx = x - t.x, lz = z - t.z, id = t.ground[lz * TILE_SIZE + lx]!, g = TABLE[id];
      d[o] = sampleHeight(t.heights, lx, lz);
      d[o + 1] = g ? g[0] : 0;
      d[o + 2] = g ? g[1] : 0;
      d[o + 3] = id + (g ? g[2] : 0);
    }
  }

  #at(x: number, z: number): TileData | undefined {
    const t = this.#last;
    if (t && x >= t.x && z >= t.z && x < t.x + TILE_SIZE && z < t.z + TILE_SIZE) return t;
    return (this.#last = this.#tile(`${Math.floor(x / TILE_SIZE)}_${Math.floor(z / TILE_SIZE)}`));
  }

  dispose(): void {
    this.texture.dispose();
  }
}
