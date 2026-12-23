import { hash2 } from '@core';

/** Unit gradients by hashed corner; a table is ten times faster than sines. */
const SIZE = 1024, MASK = SIZE - 1;
const GX = new Float64Array(SIZE), GY = new Float64Array(SIZE), SHUFFLE = new Uint16Array(SIZE);
for (let i = 0; i < SIZE; i++) {
  const a = hash2(i, 1) * Math.PI * 2;
  GX[i] = Math.cos(a);
  GY[i] = Math.sin(a);
  SHUFFLE[i] = hash2(i, 2) * SIZE;
}

/** Gradient noise about -1..1 that repeats after `period` cells. */
export function noise(x: number, y: number, salt: number, period = SIZE): number {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const x0 = wrap(xi, period), x1 = wrap(xi + 1, period), y0 = SHUFFLE[(wrap(yi, period) + salt * 57) & MASK]!, y1 = SHUFFLE[(wrap(yi + 1, period) + salt * 57) & MASK]!;
  const a = SHUFFLE[(x0 + y0) & MASK]!, b = SHUFFLE[(x1 + y0) & MASK]!, c = SHUFFLE[(x0 + y1) & MASK]!, d = SHUFFLE[(x1 + y1) & MASK]!;
  const va = GX[a]! * fx + GY[a]! * fy, vb = GX[b]! * (fx - 1) + GY[b]! * fy;
  const vc = GX[c]! * fx + GY[c]! * (fy - 1), vd = GX[d]! * (fx - 1) + GY[d]! * (fy - 1);
  return (va + (vb - va) * u + (vc - va + (va - vb - vc + vd) * u) * v) * 1.5;
}

/** Several octaves of `noise`, about -1..1. `x` and `y` in cells of the first octave; tiles after `period` cells. */
export function fbm(x: number, y: number, salt: number, octaves: number, period = 16): number {
  let sum = 0, weight = 0.5, scale = 1;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x * scale, y * scale, salt + i * 17, period * scale) * weight;
    weight *= 0.5;
    scale *= 2;
  }
  return sum;
}

function wrap(v: number, period: number): number {
  return ((v % period) + period) % period;
}
