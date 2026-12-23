import type { Point3 } from '@contracts';
import { STYLE_ROWS } from './styles.ts';

/** Floats per particle: x y z birth | vx vy vz life | size style+seed ground colour | windX windZ light opacity. */
export const STRIDE = 16;
export const F = { x: 0, y: 1, z: 2, birth: 3, vx: 4, vy: 5, vz: 6, life: 7, size: 8, style: 9, ground: 10, color: 11, windX: 12, windZ: 13, light: 14, opacity: 15 } as const;

export const LEAST_BOUNCE = 0.02;
/** Replaces the air drag of a bouncing body once it has touched the ground, 1/s. */
export const FRICTION = 2.6;

/**
 * Where a particle is `age` seconds after its birth. A particle never needs to be simulated: its whole path is one formula,
 * the same here and in `motion-nodes.ts`. Air drag pulls the start speed towards the final speed (wind sideways,
 * gravity / drag downwards). Bodies that bounce fall without drag; their bounces are a geometric series.
 */
export function positionAt(table: Float32Array, p: ArrayLike<number>, o: number, age: number, out: Point3): Point3 {
  const s = Math.floor(p[o + F.style]!) * STYLE_ROWS * 4;
  const drag = table[s]!, gravity = table[s + 1]!, ground = table[s + 27]!;
  let lost = (1 - Math.exp(-drag * age)) / drag;
  if (ground >= 0) {
    const h = Math.max(p[o + 1]! - p[o + F.ground]!, 0), vy = p[o + F.vy]!;
    const slide = age - (vy + Math.sqrt(vy * vy + 2 * gravity * h)) / gravity;
    if (slide > 0) lost = (1 - Math.exp(-drag * (age - slide)) * (1 - (1 - Math.exp(-FRICTION * slide)) * (drag / FRICTION))) / drag;
  }
  const wx = p[o + F.windX]!, wz = p[o + F.windZ]!;
  out.x = p[o]! + (p[o + F.vx]! - wx) * lost + wx * age;
  out.z = p[o + 2]! + (p[o + F.vz]! - wz) * lost + wz * age;
  if (ground >= 0) out.y = p[o + F.ground]! + bounceHeight(p[o + 1]! - p[o + F.ground]!, p[o + F.vy]!, gravity, ground, age);
  else {
    const fall = -gravity / drag;
    out.y = p[o + 1]! + (p[o + F.vy]! - fall) * lost + fall * age;
    if (ground === -1) out.y = Math.max(out.y, p[o + F.ground]!);
  }
  return out;
}

/** Height above the ground after `t` seconds of falling and bouncing. `keep` = share of the speed left after a hit. */
export function bounceHeight(start: number, speed: number, g: number, keep: number, t: number): number {
  const h = Math.max(start, 0), hit = Math.sqrt(speed * speed + 2 * g * h), first = (speed + hit) / g;
  if (t < first) return h + speed * t - 0.5 * g * t * t;
  const e = Math.max(keep, LEAST_BOUNCE), up = e * hit, hop = (2 * up) / g, after = t - first;
  // All hops together last hop / (1 - e); after that it lies still.
  const left = 1 - (after * (1 - e)) / Math.max(hop, 1e-6);
  if (left <= 1e-4) return 0;
  const n = Math.floor(Math.log(left) / Math.log(e)), shrink = e ** n;
  const s = after - (hop * (1 - shrink)) / (1 - e);
  return Math.max(up * shrink * s - 0.5 * g * s * s, 0);
}
