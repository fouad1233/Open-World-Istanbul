import type { PolygonSet } from '@contracts';
import { TILE_SIZE } from './constants.ts';

const ROW = TILE_SIZE + 1;
/** Every polygon over a cell adds this much, so the sum tells how many there are. */
const ONE = 256;

/** Difference image: the running sum along a row is `ONE` per covering polygon plus the sum of their values. */
function stamp(set: PolygonSet, value: (p: number) => number): Int32Array {
  const out = new Int32Array(ROW * TILE_SIZE), { xz } = set;
  for (let p = 0; p < set.count; p++) {
    const v = value(p);
    if (v < 0) continue;
    for (let r = set.polyStart[p]; r < set.polyStart[p + 1]; r++) {
      const first = set.ringStart[r], last = set.ringStart[r + 1];
      for (let i = first; i < last; i++) {
        const k = i + 1 < last ? i + 1 : first;
        const x0 = xz[i * 2], z0 = xz[i * 2 + 1], x1 = xz[k * 2], z1 = xz[k * 2 + 1];
        // Rows whose centre line the edge crosses. The same arithmetic as tools/geo/owi_geo/pack_raster.py.
        const from = Math.max(Math.ceil(Math.min(z0, z1) - 0.5), 0), to = Math.min(Math.ceil(Math.max(z0, z1) - 0.5), TILE_SIZE);
        const sign = z1 > z0 ? ONE + v : -ONE - v;
        for (let j = from; j < to; j++) {
          const x = x0 + ((j + 0.5 - z0) * (x1 - x0)) / (z1 - z0);
          out[j * ROW + Math.min(Math.max(Math.ceil(x - 0.5), 0), TILE_SIZE)] += sign;
        }
      }
    }
  }
  return out;
}

/** Paints one class (`fixed`) or the class of each polygon over the raster: a cell belongs to a polygon when its centre lies inside. */
export function paintPolygons(cells: Uint8Array, set: PolygonSet, value: (p: number) => number, fixed?: number): void {
  if (!set.count) return;
  const change = stamp(set, value);
  for (let j = 0, d = 0, c = 0; j < TILE_SIZE; j++, d++) {
    for (let i = 0, sum = 0; i < TILE_SIZE; i++, c++, d++) {
      sum += change[d];
      const count = sum >> 8;
      if (count <= 0) continue;
      if (fixed !== undefined) cells[c] = fixed;
      else if (count === 1) cells[c] = sum & 255;
      // Two surfaces overlap by a hair after rounding: follow the neighbour.
      else if (i > 0) cells[c] = cells[c - 1];
    }
  }
}
