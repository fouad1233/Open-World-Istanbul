import type { EntityRef, GameContext, Npc, Point3, Vehicle } from '@contracts';
import '@contracts/ext/player.ts';
import '@contracts/ext/vehicles.ts';

/** Metres from the axis of a body that a bullet still hits. */
const TORSO = 0.27, HEAD = 0.15;

export interface BodyHit { entity: EntityRef; distance: number; /** 0 = sole, 1 = top. */ share: number }

/** Distance along a ray to an upright cylinder, or -1. `d` is a unit vector. */
export function rayColumn(o: Point3, d: Point3, foot: Readonly<Point3>, height: number, radius = TORSO): number {
  const x = o.x - foot.x, z = o.z - foot.z, a = d.x * d.x + d.z * d.z, b = x * d.x + z * d.z, c = x * x + z * z - radius * radius;
  if (a < 1e-6) return -1;
  const q = b * b - a * c;
  if (q < 0) return -1;
  const t = (-b - Math.sqrt(q)) / a;
  if (t < 0) return -1;
  const y = o.y + d.y * t - foot.y;
  if (y < 0 || y > height) return -1;
  // Beside the ear is beside the head.
  if (y > height * 0.88 && radius > HEAD) return rayColumn(o, d, foot, height, HEAD);
  return t;
}

/** Children cannot be harmed: for every weapon they are not there. */
export const untouchable = (e: EntityRef): boolean => e.tags.has('child');

export function heightOf(e: EntityRef, seated: boolean): number {
  if (seated) return 1.3;
  if (e.kind === 'animal') return Math.max(0.35, e.radius * 1.6);
  const tall = (e as Partial<Npc>).handle?.look.height ?? 1.76;
  return e.kind === 'player' && (e as { crouching?: boolean }).crouching ? 1.15 : tall;
}

/**
 * The nearest person or animal on a ray. People have no solid bodies, and beyond 45 m not even a shell for rays, so they are
 * found by calculation. Whoever sits in a closed car is left to `occupantHit`.
 */
export function bodyHit(ctx: GameContext, o: Point3, d: Point3, reach: number, not: EntityRef): BodyHit | null {
  const { services } = ctx, half = reach / 2, vehicles = services.tryGet('vehicles');
  let best: BodyHit | null = null;
  for (const e of services.get('entities').near({ x: o.x + d.x * half, y: o.y + d.y * half, z: o.z + d.z * half }, half + 1.5, ['npc', 'animal', 'player'])) {
    if (e === not || !e.alive || untouchable(e)) continue;
    const seat = vehicles?.vehicleOf?.(e) ?? null;
    if (seat && seat.def.kind !== 'bike' && seat.def.kind !== 'bicycle') continue;
    const h = heightOf(e, seat !== null), t = rayColumn(o, d, e.position, h, e.kind === 'animal' ? Math.max(0.2, e.radius) : TORSO);
    if (t < 0 || t > reach || (best && t >= best.distance)) continue;
    best = { entity: e, distance: t, share: (o.y + d.y * t - e.position.y) / h };
  }
  return best;
}

/** Behind the glass: who sits in the way of a shot that went through a window. */
export function occupantHit(v: Vehicle, o: Point3, d: Point3, not: EntityRef): EntityRef | null {
  for (const e of v.occupants.values()) if (e !== not && e.alive && !untouchable(e) && rayColumn(o, d, e.position, 1.45, 0.34) >= 0) return e;
  return null;
}
