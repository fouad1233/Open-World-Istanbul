import { HEIGHT_ROW, nodeNormal, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';

/** Side of a terrain cell. */
export const CELL = TILE_SIZE / (HEIGHT_ROW - 3);
export const CELLS = HEIGHT_ROW - 3;
/**
 * Blocks whose terrain is even to this many metres are drawn in one piece. The heights in the file are rounded to 2 cm, so
 * a smooth slope shows bends of that size; in a single cell they move the surface by a quarter of the bend at most.
 */
const EVEN = 0.012, EVEN_CELL = 0.041;
/** Largest even block: 8 cells = 32 m. The software renderer flickers on bigger triangles. */
const LEVELS = 4;

/** Terrain of one tile: heights, smooth normals, and where it is even enough for big triangles. */
export class Relief {
  readonly heights: Float32Array;
  readonly #normals: Float32Array;
  readonly #even: Int8Array[] = [];

  constructor(heights: Float32Array) {
    this.heights = heights;
    const n = CELLS + 1;
    this.#normals = new Float32Array(n * n * 3);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) nodeNormal(heights, i, j, this.#normals, k);
    for (let l = 0; l < LEVELS; l++) this.#even.push(new Int8Array((CELLS >> l) ** 2));
  }

  height(x: number, z: number): number {
    return sampleHeight(this.heights, x, z);
  }

  /** Smooth normal, the same as on the terrain mesh. */
  normal(x: number, z: number, out: number[]): void {
    const n = CELLS + 1, u = Math.min(Math.max(x / CELL, 0), CELLS - 1e-4), v = Math.min(Math.max(z / CELL, 0), CELLS - 1e-4);
    const i = Math.floor(u), j = Math.floor(v), fx = u - i, fz = v - j, a = (j * n + i) * 3, c = a + n * 3, N = this.#normals;
    for (let k = 0; k < 3; k++) out[k] = (N[a + k] * (1 - fx) + N[a + 3 + k] * fx) * (1 - fz) + (N[c + k] * (1 - fx) + N[c + 3 + k] * fx) * fz;
  }

  /** True when the block of 2^level cells with its corner at cell (i, j) is a flat piece of slope. */
  even(i: number, j: number, level: number): boolean {
    if (level >= LEVELS || i < 0 || j < 0 || i >= CELLS || j >= CELLS) return false;
    const row = CELLS >> level, at = (j >> level) * row + (i >> level), known = this.#even[level];
    if (known[at] === 0) known[at] = this.#measure(i, j, 1 << level) ? 1 : -1;
    return known[at] > 0;
  }

  #measure(i: number, j: number, size: number): boolean {
    const h = this.heights, nw = (j + 1) * HEIGHT_ROW + i + 1, ne = nw + size, sw = nw + size * HEIGHT_ROW, y = h[nw];
    const dx = (h[ne] - y) / size, dz = (h[sw] - y) / size;
    // The two triangles of the block share the north-east to south-west diagonal; the far corner may bend a little.
    for (let b = 0; b <= size; b++) for (let a = 0; a <= size; a++) if (Math.abs(h[nw + b * HEIGHT_ROW + a] - y - dx * a - dz * b) > (size === 1 ? EVEN_CELL : EVEN)) return false;
    return true;
  }
}
