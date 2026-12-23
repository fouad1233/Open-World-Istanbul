import { hash2 } from '@core/math/rng.ts';

/** Side of the noise cube in texels. */
export const NOISE_SIZE = 64;

/**
 * Tiling 3D noise for the clouds, RGBA per texel:
 * R billowing base shape, G medium lumps, B fine lumps, A soft low-frequency noise (coverage, ice clouds).
 */
export function cloudNoise(size = NOISE_SIZE): Uint8Array<ArrayBuffer> {
  const count = size ** 3;
  const [w4, w8, w16] = [4, 8, 16].map((cells) => worley(size, cells)) as [Float32Array, Float32Array, Float32Array];
  const [p2, p4, p8, p16] = [2, 4, 8, 16].map((cells) => perlin(size, cells)) as [Float32Array, Float32Array, Float32Array, Float32Array];
  const out = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    const lumps = w4[i]! * 0.6 + w8[i]! * 0.28 + w16[i]! * 0.12;
    const soft = 0.5 + (p4[i]! * 0.55 + p8[i]! * 0.3 + p16[i]! * 0.15) * 1.1;
    // "Perlin-Worley": soft noise whose edges bulge like cauliflower.
    const base = clamp01((soft - (lumps - 1)) / (2 - lumps));
    out[i * 4] = 255 * clamp01((lumps * 0.55 + base * 0.45 - 0.2) * 1.45);
    out[i * 4 + 1] = 255 * clamp01(w8[i]! * 0.65 + w16[i]! * 0.35);
    out[i * 4 + 2] = 255 * w16[i]!;
    out[i * 4 + 3] = 255 * clamp01(0.5 + (p2[i]! * 0.62 + p4[i]! * 0.28 + p8[i]! * 0.1) * 1.3);
  }
  return out;
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** 1 at the centre of a cell point, falling to 0 half a cell away. */
function worley(size: number, cells: number): Float32Array {
  const points = new Float32Array(cells ** 3 * 3);
  for (let i = 0; i < cells ** 3; i++) for (let k = 0; k < 3; k++) points[i * 3 + k] = hash2(i, k, 11 + cells);
  const out = new Float32Array(size ** 3), scale = cells / size;
  let o = 0;
  for (let z = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = (x + 0.5) * scale, py = (y + 0.5) * scale, pz = (z + 0.5) * scale;
    const cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
    let best = 9;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = cx + i, gy = cy + j, gz = cz + k;
      const p = (((gz + cells) % cells) * cells * cells + ((gy + cells) % cells) * cells + ((gx + cells) % cells)) * 3;
      const dx = gx + points[p]! - px, dy = gy + points[p + 1]! - py, dz = gz + points[p + 2]! - pz;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) best = d;
    }
    out[o++] = clamp01(1 - Math.sqrt(best));
  }
  return out;
}

/** Tiling gradient noise, about -1..1. */
function perlin(size: number, cells: number): Float32Array {
  const gradients = new Float32Array(cells ** 3 * 3);
  for (let i = 0; i < cells ** 3; i++) {
    const y = hash2(i, 1, cells) * 2 - 1, a = hash2(i, 2, cells) * Math.PI * 2, r = Math.sqrt(1 - y * y);
    gradients.set([r * Math.cos(a), y, r * Math.sin(a)], i * 3);
  }
  const out = new Float32Array(size ** 3), scale = cells / size;
  const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  let o = 0;
  for (let z = 0; z < size; z++) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = (x + 0.5) * scale, py = (y + 0.5) * scale, pz = (z + 0.5) * scale;
    const cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz), fx = px - cx, fy = py - cy, fz = pz - cz;
    const ux = fade(fx), uy = fade(fy), uz = fade(fz);
    let sum = 0;
    for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const g = (((cz + k) % cells) * cells * cells + ((cy + j) % cells) * cells + ((cx + i) % cells)) * 3;
      const value = gradients[g]! * (fx - i) + gradients[g + 1]! * (fy - j) + gradients[g + 2]! * (fz - k);
      sum += value * (i ? ux : 1 - ux) * (j ? uy : 1 - uy) * (k ? uz : 1 - uz);
    }
    out[o++] = sum * 1.6;
  }
  return out;
}
