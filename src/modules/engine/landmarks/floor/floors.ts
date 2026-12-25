import type { FloorRaster, FloorService, FootPatch } from '@contracts/ext/landmarks.ts';
import { BLOCK, CELL, TERRAIN, WALL } from './sizes.ts';

/** Metres per square of the register. */
const SQUARE = 64;
const SIDE = BLOCK * CELL;
/** Neighbours further apart than this belong to another floor. */
const STEP = 50;

/** All floors near the player. A question costs one look into the register and a few array reads. */
export class Floors implements FloorService {
  readonly patches = new Map<string, FootPatch>();
  readonly #all = new Map<string, FloorRaster>();
  readonly #squares = new Map<number, FloorRaster[]>();
  readonly #changed: (id: string, patch: FootPatch) => void;

  constructor(changed: (id: string, patch: FootPatch) => void) {
    this.#changed = changed;
  }

  get bytes(): number {
    let n = 0;
    for (const f of this.#all.values()) n += f.data.byteLength + f.start.byteLength + f.foot.cells.byteLength;
    return n;
  }

  /** `null` takes the floor away. */
  set(id: string, raster: FloorRaster | null): void {
    const last = this.#all.get(id);
    if (last) this.#register(last, (list) => list.splice(list.indexOf(last), 1));
    this.#all.delete(id);
    this.patches.delete(id);
    if (raster) {
      this.#all.set(id, raster);
      this.patches.set(id, raster.foot);
      this.#register(raster, (list) => list.push(raster));
    }
    const patch = raster?.foot ?? last?.foot;
    if (patch) this.#changed(id, patch);
  }

  height(x: number, z: number): number {
    const list = this.#squares.get(key(Math.floor(x / SQUARE), Math.floor(z / SQUARE)));
    let best = -Infinity;
    if (list) for (let i = 0; i < list.length; i++) best = Math.max(best, heightIn(list[i]!, x, z));
    return best;
  }

  blocked(x: number, z: number): boolean {
    const list = this.#squares.get(key(Math.floor(x / SQUARE), Math.floor(z / SQUARE)));
    if (list) for (let i = 0; i < list.length; i++) {
      const f = list[i]!;
      if (cellOf(f, Math.floor((x - f.x) / CELL), Math.floor((z - f.z) / CELL)) === WALL) return true;
    }
    return false;
  }

  #register(f: FloorRaster, visit: (list: FloorRaster[]) => void): void {
    const x1 = Math.floor((f.x + f.columns * SIDE) / SQUARE), z1 = Math.floor((f.z + f.rows * SIDE) / SQUARE);
    for (let j = Math.floor(f.z / SQUARE); j <= z1; j++) for (let i = Math.floor(f.x / SQUARE); i <= x1; i++) {
      const k = key(i, j), list = this.#squares.get(k) ?? [];
      visit(list);
      if (list.length) this.#squares.set(k, list);
      else this.#squares.delete(k);
    }
  }
}

const key = (i: number, j: number): number => (i + 32768) * 65536 + j + 32768;

function cellOf(f: FloorRaster, i: number, j: number): number {
  const bi = i >> 4, bj = j >> 4;
  if (i < 0 || j < 0 || bi >= f.columns || bj >= f.rows) return TERRAIN;
  const at = f.start[bj * f.columns + bi]!;
  return at < 0 ? TERRAIN : f.data[at + (j & 15) * BLOCK + (i & 15)]!;
}

function heightIn(f: FloorRaster, x: number, z: number): number {
  const u = (x - f.x) / CELL, v = (z - f.z) / CELL, i = Math.floor(u), j = Math.floor(v), c = cellOf(f, i, j);
  if (c === TERRAIN || c === WALL) return -Infinity;
  const y = c + slope(c, cellOf(f, i - 1, j), cellOf(f, i + 1, j)) * (u - i - 0.5) + slope(c, cellOf(f, i, j - 1), cellOf(f, i, j + 1)) * (v - j - 0.5);
  return f.y + y / 100;
}

/** Stairs become a ramp, edges stay sharp: only where it goes on in the same direction on both sides is there a slope. */
function slope(c: number, a: number, b: number): number {
  const left = c - a, right = b - c;
  if (left * right <= 0 || Math.abs(left) > STEP || Math.abs(right) > STEP) return 0;
  return Math.abs(left) < Math.abs(right) ? left : right;
}
