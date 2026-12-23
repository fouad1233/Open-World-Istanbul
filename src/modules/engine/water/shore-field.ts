/** Waterline of a square window in fine cells: how far it is, how deep the water, and whether a wall or a beach waits there. */
import type { ShoreInput } from '@contracts/ext/water.ts';
import { clamp } from '@core/math/index.ts';
import { distanceField } from './distance-field.ts';

/** Metres that byte 0 and 255 of the distance stand for; below 0 is land. */
export const SHORE_NEAR = -8;
export const SHORE_FAR = 42;
export const DEPTH_MAX = 25;

export function buildShoreField(input: ShoreInput): Uint8Array<ArrayBuffer> {
  const { size: n, cell, x: x0, z: z0 } = input;
  // Share of sea per cell, 0..1. Cells without a loaded tile stay undecided and copy nothing.
  const sea = new Float32Array(n * n).fill(1), depth = new Float32Array(n * n).fill(DEPTH_MAX), known = new Uint8Array(n * n), beach = new Uint8Array(n * n);
  for (const t of input.tiles) {
    const i0 = Math.round((t.x - x0) / cell), j0 = Math.round((t.z - z0) / cell);
    for (let j = Math.max(0, -j0); j < Math.min(t.cells, n - j0); j++) for (let i = Math.max(0, -i0); i < Math.min(t.cells, n - i0); i++) {
      const from = j * t.cells + i, to = (j + j0) * n + i + i0;
      sea[to] = t.sea[from]! / 255;
      depth[to] = t.depth[from]! / 10;
      known[to] = 1;
      if (t.beach) beach[to] = t.beach[from]!;
    }
  }
  for (let p = 0; p < input.piers.length; p += 3) {
    const px = (input.piers[p]! - x0) / cell - 0.5, pz = (input.piers[p + 1]! - z0) / cell - 0.5, r = input.piers[p + 2]! / cell;
    for (let j = Math.max(0, Math.floor(pz - r - 1)); j <= Math.min(n - 1, Math.ceil(pz + r + 1)); j++) {
      for (let i = Math.max(0, Math.floor(px - r - 1)); i <= Math.min(n - 1, Math.ceil(px + r + 1)); i++) {
        const cover = clamp(Math.hypot(i - px, j - pz) - r + 0.5, 0, 1), k = j * n + i;
        sea[k] = Math.min(sea[k]!, cover);
      }
    }
  }
  const isLand = new Uint8Array(n * n), isSea = new Uint8Array(n * n);
  for (let k = 0; k < sea.length; k++) {
    isSea[k] = sea[k]! >= 0.5 ? 1 : 0;
    isLand[k] = 1 - isSea[k]!;
  }
  const toLand = distanceField(isLand, n, n), toSea = distanceField(isSea, n, n), toBeach = beach.includes(1) ? distanceField(beach, n, n) : null;
  const out = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    // The waterline runs between two cells; partly covered cells move it by up to half a cell.
    let d = isSea[k] ? toLand[k]! - 0.5 : 0.5 - toSea[k]!;
    if (Math.abs(d) <= 0.5) d = sea[k]! - 0.5;
    out[k * 4] = Math.round(clamp((d * cell - SHORE_NEAR) / (SHORE_FAR - SHORE_NEAR), 0, 1) * 255);
    out[k * 4 + 1] = Math.round(Math.sqrt(clamp(depth[k]! / DEPTH_MAX, 0, 1)) * 255);
    out[k * 4 + 2] = toBeach ? Math.round(clamp(1.5 - (toBeach[k]! * cell) / 30, 0, 1) * 255) : 0;
    out[k * 4 + 3] = known[k] ? 255 : 0;
  }
  return out;
}
