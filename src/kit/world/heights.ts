import { HEIGHT_ROW, TILE_SIZE } from './constants.ts';

const CELL = TILE_SIZE / (HEIGHT_ROW - 3);
const MAX = HEIGHT_ROW - 3;

/**
 * Terrain height at tile-local metres. Every 4 m cell is split along the diagonal from its south-west to
 * its north-east corner. Rapier's heightfield does the same and the terrain mesh must do the same, so
 * wheels, feet and pixels agree exactly.
 */
export function sampleHeight(heights: Float32Array, x: number, z: number): number {
  const gx = Math.min(Math.max(x / CELL, -1), MAX + 0.9999), gz = Math.min(Math.max(z / CELL, -1), MAX + 0.9999);
  const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
  const nw = (j + 1) * HEIGHT_ROW + i + 1, sw = nw + HEIGHT_ROW;
  if (fx + fz <= 1) return heights[nw] + fx * (heights[nw + 1] - heights[nw]) + fz * (heights[sw] - heights[nw]);
  return heights[sw + 1] + (1 - fx) * (heights[sw] - heights[sw + 1]) + (1 - fz) * (heights[nw + 1] - heights[sw + 1]);
}

/** Smooth normal at a grid node (i, j), both 0..128; uses the apron so tiles match. */
export function nodeNormal(heights: Float32Array, i: number, j: number, out: Float32Array | number[], at: number): void {
  const k = (j + 1) * HEIGHT_ROW + i + 1;
  const dx = (heights[k - 1] - heights[k + 1]) / (2 * CELL), dz = (heights[k - HEIGHT_ROW] - heights[k + HEIGHT_ROW]) / (2 * CELL);
  const l = 1 / Math.hypot(dx, 1, dz);
  out[at] = dx * l;
  out[at + 1] = l;
  out[at + 2] = dz * l;
}

/** Triangles of a terrain grid with `cells` cells per side and `row` vertices per row, same diagonal as above. */
export function gridIndices(cells: number, row = cells + 1): Uint32Array {
  const out = new Uint32Array(cells * cells * 6);
  let k = 0;
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    const nw = j * row + i, ne = nw + 1, sw = nw + row, se = sw + 1;
    out.set([nw, sw, ne, ne, sw, se], k);
    k += 6;
  }
  return out;
}

/** 129 x 129 nodes without the apron, for the physics heightfield. */
export function innerHeights(heights: Float32Array): Float32Array {
  const n = MAX + 1, out = new Float32Array(n * n);
  for (let j = 0; j < n; j++) out.set(heights.subarray((j + 1) * HEIGHT_ROW + 1, (j + 1) * HEIGHT_ROW + 1 + n), j * n);
  return out;
}
