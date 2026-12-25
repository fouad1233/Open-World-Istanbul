import { TILE_SIZE } from '@kit/world/index.ts';
import type { Ground } from './ground.ts';
import { Pen, skin, type P3 } from './pen.ts';
import { ROPE_SIDE } from './sizes.ts';

const STEEL = skin('metal-painted', '#d9dcdc'), DARK = skin('metal-painted', '#4a5054'), FOOT = skin('concrete', '#aaa69d'), WHEEL = skin('rubber');
const CARRIER = 0.021, PULL = 0.011;

/** Ropes of a cable car and the towers where they bend downwards. `rope` = one direction, tile-local. */
export function ropeway(rope: Float32Array, right: boolean, ground: Ground, pen: Pen, wires: number[], masts: number[]): void {
  const n = rope.length / 3, inside = (x: number, z: number): boolean => x >= 0 && z >= 0 && x < TILE_SIZE && z < TILE_SIZE, slope = (i: number): number => (rope[i * 3 + 4] - rope[i * 3 + 1]) / (Math.hypot(rope[i * 3 + 3] - rope[i * 3], rope[i * 3 + 5] - rope[i * 3 + 2]) || 1);
  for (let i = 0; i < n - 1; i++) {
    const k = i * 3;
    if (!inside((rope[k] + rope[k + 3]) / 2, (rope[k + 2] + rope[k + 5]) / 2)) continue;
    for (const [h, r] of [[0, CARRIER], [-0.45, PULL]]) wires.push(rope[k], rope[k + 1] + h, rope[k + 2], rope[k + 3], rope[k + 4] + h, rope[k + 5], r);
  }
  // One of the two directions brings the towers.
  if (!right) return;
  for (let i = 1; i < n - 1; i++) {
    const k = i * 3, dx = rope[k + 3] - rope[k - 3], dz = rope[k + 5] - rope[k - 1], l = Math.hypot(dx, dz) || 1, fx = dx / l, fz = dz / l, x = rope[k] + fz * ROPE_SIDE, z = rope[k + 2] - fx * ROPE_SIDE, y = rope[k + 1];
    if (slope(i - 1) - slope(i) < 0.04 || !inside(x, z)) continue;
    const g = ground.height(x, z), at = (u: number, h: number, f = 0): P3 => [x - fz * u + fx * f, y + h, z + fx * u + fz * f];
    // Four legs that lean together, braced, and a cross arm with rollers for both ropes.
    const legs = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const, wide = Math.min(0.55 + (y - g) * 0.045, 1.9), leg = ([a, b]: readonly [number, number], t: number): P3 => { const w = wide + (0.38 - wide) * t; return [x - fz * a * w + fx * b * w, g + (y - 0.5 - g) * t, z + fx * a * w + fz * b * w]; };
    for (const q of legs) pen.tube(leg(q, -0.01), leg(q, 1), 0.085, STEEL, 6, 0.065);
    const floors = Math.max(Math.round((y - g) / 2.6), 2);
    for (let f = 0; f < floors; f++) legs.forEach((q, m) => {
      const next = legs[(m + 1) % 4], a = f / floors, b = (f + 1) / floors;
      pen.tube(leg(q, b), leg(next, b), 0.035, STEEL, 4);
      pen.tube(leg(f % 2 ? q : next, a), leg(f % 2 ? next : q, b), 0.03, STEEL, 4);
    });
    pen.box(x, z, g - 0.4, g + 0.35, fx, fz, wide + 0.4, wide + 0.4, FOOT);
    pen.box(x, z, y - 0.55, y - 0.2, fx, fz, 0.22, ROPE_SIDE + 0.5, STEEL);
    for (const u of [-ROPE_SIDE, ROPE_SIDE]) {
      pen.box(at(u, 0)[0], at(u, 0)[2], y - 0.22, y - 0.03, fx, fz, 0.9, 0.09, DARK);
      for (const f of [-0.7, -0.25, 0.25, 0.7]) pen.tube(at(u - 0.05, -0.52, f), at(u + 0.05, -0.52, f), 0.13, WHEEL, 10);
    }
    masts.push(x, g, z, wide, y - g);
  }
}
