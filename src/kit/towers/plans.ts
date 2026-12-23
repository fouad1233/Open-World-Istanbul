import type { Vec2 } from '@contracts';
import { inset, oriented } from '../model/geometry2d.ts';

/**
 * Every plan of this kit runs from left to right for somebody who walks around the outside, and starts with the front.
 * With this direction `inset` of the modelling library moves the edges outwards.
 */
export const asPlan = (p: readonly Vec2[]): Vec2[] => oriented(p, false);

/** Plan moved outwards by `out` metres on every side; negative = inwards. */
export const grow = (p: readonly Vec2[], out: number): Vec2[] => (out === 0 ? p.map(([x, z]) => [x, z]) : inset(p, out));

/** Rectangular tower plan. */
export const rectPlan = (w: number, d: number): Vec2[] => [[w / 2, -d / 2], [-w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2]];

/** Rectangle with cut corners; `c` = length taken from each side. */
export function chamferPlan(w: number, d: number, c = 4): Vec2[] {
  const [x, z] = [w / 2, d / 2];
  return [[x - c, -z], [c - x, -z], [-x, c - z], [-x, z - c], [c - x, z], [x - c, z], [x, z - c], [x, c - z]];
}

/** Rectangle with round corners of radius `r`. */
export function roundedPlan(w: number, d: number, r = 6, steps = 5): Vec2[] {
  const corner = (cx: number, cz: number, from: number): Vec2[] => Array.from({ length: steps + 1 }, (_, i) => {
    const a = from - (i / steps) * (Math.PI / 2);
    return [cx + r * Math.cos(a), cz + r * Math.sin(a)];
  });
  const [x, z] = [w / 2 - r, d / 2 - r];
  return asPlan([...corner(-x, -z, -Math.PI / 2), ...corner(-x, z, -Math.PI), ...corner(x, z, Math.PI / 2), ...corner(x, -z, 0)]);
}

/** Ellipse; a circle when w = d. */
export function ovalPlan(w: number, d: number, steps = 32): Vec2[] {
  return Array.from({ length: steps }, (_, i) => {
    const a = (-0.5 - (i + 0.5) / steps) * Math.PI * 2 + Math.PI / 2;
    return [(w / 2) * Math.cos(a), (d / 2) * Math.sin(a)];
  });
}

/** Lens of two arcs with sharp ends left and right: slim towers with a bow front. */
export function lensPlan(w: number, d: number, steps = 12): Vec2[] {
  const r = (w * w / 4 + d * d / 4) / d, half = Math.asin(Math.min(1, w / 2 / r));
  const arc = (side: 1 | -1): Vec2[] => Array.from({ length: steps }, (_, i) => {
    const a = half - (i / steps) * half * 2;
    return [side * r * Math.sin(a), side * -(r * Math.cos(a) - (r - d / 2))];
  });
  return [...arc(1), ...arc(-1)];
}

/** Triangle with cut tips, point to the back. */
export function trianglePlan(side: number, tip = 6): Vec2[] {
  const h = side * Math.sqrt(3) / 2, c: Vec2[] = [[side / 2, -h / 3], [-side / 2, -h / 3], [0, (h * 2) / 3]];
  return c.flatMap((p, i) => [c[(i + 2) % 3]!, c[(i + 1) % 3]!].map((q): Vec2 => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [p[0] + ((q[0] - p[0]) / l) * tip, p[1] + ((q[1] - p[1]) / l) * tip];
  }));
}

/** L-shaped plan: a wing of depth `wing` along the front and one along the left side (+X). */
export const ellPlan = (w: number, d: number, wing: number): Vec2[] => {
  const [x, z] = [w / 2, d / 2];
  return [[x, -z], [-x, -z], [-x, wing - z], [x - wing, wing - z], [x - wing, z], [x, z]];
};

/** T-shaped plan: a wing along the front and one from its middle to the back. */
export const teePlan = (w: number, d: number, wing: number): Vec2[] => {
  const [x, z, h] = [w / 2, d / 2, wing / 2];
  return [[x, -z], [-x, -z], [-x, wing - z], [-h, wing - z], [-h, z], [h, z], [h, wing - z], [x, wing - z]];
};

/** Size of the rectangle around a plan and its middle. */
export function extent(p: readonly Vec2[]): { w: number; d: number; x: number; z: number } {
  const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  return { w: x1 - x0, d: z1 - z0, x: (x0 + x1) / 2, z: (z0 + z1) / 2 };
}
