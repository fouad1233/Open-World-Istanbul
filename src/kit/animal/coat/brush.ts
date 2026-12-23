import { hash2, smoothstep } from '@core/math/index.ts';
import type { PartId } from '../shape/weave.ts';

/** sRGB, 0..255. */
export type Paint = [number, number, number];

/** What the painter knows about one pixel. */
export interface Spot {
  part: PartId;
  /** Place on the standing animal, metres; the left side has negative x. */
  x: number;
  y: number;
  z: number;
  /** 0..1 along the part (rump to nose, shoulder to toe, root to tip) and around it (trunk: 0 and 1 belly, 0.5 back). */
  along: number;
  around: number;
}

/** Paints one pixel into `out` and returns the roughness: fur 0.95, bill and hoof 0.4, wet eye 0.05. */
export type Coat = (s: Spot, out: Paint) => number;

export const hex = (c: string): Paint => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

export function set(out: Paint, c: Paint): void {
  out[0] = c[0];
  out[1] = c[1];
  out[2] = c[2];
}

/** Lays colour over what is there. */
export function over(out: Paint, c: Paint, amount: number): void {
  const k = amount < 0 ? 0 : amount > 1 ? 1 : amount;
  out[0] += (c[0] - out[0]) * k;
  out[1] += (c[1] - out[1]) * k;
  out[2] += (c[2] - out[2]) * k;
}

export function shade(out: Paint, factor: number): void {
  out[0] *= factor;
  out[1] *= factor;
  out[2] *= factor;
}

/** Smooth noise 0..1 in three dimensions, cells of size 1. */
export function noise(x: number, y: number, z: number, salt = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const s = (v: number): number => v * v * (3 - 2 * v), u = s(x - ix), v = s(y - iy), w = s(z - iz);
  let sum = 0;
  for (let k = 0; k < 8; k++) {
    const dx = k & 1, dy = (k >> 1) & 1, dz = k >> 2;
    sum += hash2(ix + dx + (iz + dz) * 157, iy + dy, salt) * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
  }
  return sum;
}

export const fbm = (x: number, y: number, z: number, salt = 0): number => noise(x, y, z, salt) * 0.6 + noise(x * 2.1, y * 2.1, z * 2.1, salt + 1) * 0.4;

/** 1 inside `edge`, 0 outside, soft over `soft`. */
export const below = (v: number, edge: number, soft: number): number => 1 - smoothstep(edge - soft, edge + soft, v);
export const above = (v: number, edge: number, soft: number): number => smoothstep(edge - soft, edge + soft, v);

/** Strands that run along the part: the thing that makes a smooth body look like fur. */
export function strands(s: Spot, fine: number): number {
  const wide = s.part === 'body' ? 90 : 22, long = s.part === 'body' ? 34 : 9, wob = noise(s.along * long * 0.6, s.around * 9, 3, 7) * 2.5;
  return 1 - fine + fine * 2 * (noise(s.around * wide + wob, s.along * long, 0.5, 11) * 0.62 + noise(s.around * wide * 2.3 + wob, s.along * long * 2.1, 1.5, 12) * 0.38);
}

/** Eye seen from the front: `along` = distance from the middle, `around` = angle. */
export function eye(s: Spot, out: Paint, iris: Paint, pupil: 'slit' | 'round' | 'dark', rim: Paint): number {
  const a = s.around * Math.PI * 2, x = Math.cos(a) * s.along, y = Math.sin(a) * s.along;
  set(out, iris);
  shade(out, 0.78 + 0.5 * below(y, 0.25, 0.5));
  over(out, [20, 16, 12], above(s.along, 0.68, 0.1) * 0.85);
  const d = pupil === 'slit' ? Math.hypot(x / 0.24, y / 0.66) : pupil === 'round' ? s.along / 0.42 : s.along / 0.72;
  over(out, [6, 6, 8], below(d, 1, 0.12));
  over(out, [255, 255, 255], below(Math.hypot(x + 0.2, y - 0.26), 0.12, 0.04));
  if (s.along > 0.88) set(out, rim);
  return 0.06;
}
