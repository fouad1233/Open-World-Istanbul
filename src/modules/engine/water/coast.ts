import type { FarData } from '@contracts';
import { clamp, hash2 } from '@core/math/index.ts';

/**
 * Numbers per coast point: position x z, normal x z towards the sea, height of the first row of buildings, height
 * and distance of what stands behind it (hills, towers), tree share 0..1, light at night 0..1.
 */
export const COAST_STRIDE = 9;

/** The outline of the city as the water sees it. Reflections and night lights are painted from these points. */
export function coastPoints(sea: Uint8Array, heights: FarData['heights'], buildings: Pick<FarData['buildings'], 'xz' | 'y' | 'height'>): Float32Array<ArrayBuffer> {
  const { width: w, height: h, cell, x: x0, z: z0, data } = heights;
  // Tallest roof and number of buildings per cell.
  const top = new Float32Array(w * h), count = new Uint8Array(w * h);
  for (let b = 0; b < buildings.y.length; b++) {
    const i = Math.round((buildings.xz[b * 2]! - x0) / cell), j = Math.round((buildings.xz[b * 2 + 1]! - z0) / cell);
    if (i < 0 || j < 0 || i >= w || j >= h) continue;
    const k = j * w + i;
    top[k] = Math.max(top[k]!, buildings.y[b]! + buildings.height[b]!);
    if (count[k]! < 255) count[k]!++;
  }
  const out: number[] = [];
  const at = (i: number, j: number): number => (i < 0 || j < 0 || i >= w || j >= h ? 1 : sea[j * w + i]!);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    if (sea[k] || !(at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1))) continue;
    let nx = 0, nz = 0;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (at(i + a, j + b)) {
      const l = Math.hypot(a, b) || 1;
      nx += a / l;
      nz += b / l;
    }
    const l = Math.hypot(nx, nz);
    // One cell of land with sea on all sides: a rock.
    if (l < 0.5) continue;
    nx /= l;
    nz /= l;
    let front = 0, back = 0, backDistance = 300, light = 0, trees = 0, steps = 0;
    for (let s = 0; s <= 1500; s += s < 200 ? cell * 0.75 : cell * 2) {
      const a = Math.round(i - nx * (s / cell)), b = Math.round(j - nz * (s / cell));
      if (a < 0 || b < 0 || a >= w || b >= h) break;
      const q = b * w + a, ground = Math.max(0, data[q]!), roof = Math.max(top[q]!, ground + 6);
      if (s < 90) {
        front = Math.max(front, roof);
        light += count[q]!;
      }
      if (s < 900) {
        trees += count[q] ? 0 : 1;
        steps++;
      }
      // Seen from the middle of the strait.
      if (s > 60 && roof / (700 + s) > back / (700 + backDistance)) {
        back = roof;
        backDistance = s;
      }
    }
    const jitter = hash2(i, j, 7);
    out.push(
      x0 + (i + nx * 0.5) * cell, z0 + (j + nz * 0.5) * cell, nx, nz, front, back, backDistance, trees / Math.max(steps, 1),
      clamp((0.25 + light * 0.12) * (0.5 + jitter), 0, 1),
    );
  }
  return Float32Array.from(out);
}
