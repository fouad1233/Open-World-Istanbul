import type { Point3, WeaponDef } from '@contracts';
import '@contracts/ext/combat.ts';
import { clamp, lerp, smoothstep } from '@core/math/index.ts';

/** Numbers of a shot. No engine, no services. */

export type Zone = 'head' | 'body' | 'legs';
const ZONE: Record<Zone, number> = { head: 2.6, body: 1, legs: 0.65 };

/** `share` = height of the hit, 0 = sole, 1 = top of the head. */
export const zoneOf = (share: number): Zone => (share > 0.86 ? 'head' : share < 0.45 ? 'legs' : 'body');

/** Harm of one bullet or pellet at this distance. Beyond one and a half times the range it has fallen to the ground. */
export function damageAt(def: WeaponDef, metres: number, zone: Zone = 'body'): number {
  if (metres > def.range * 1.5) return 0;
  return def.damage * lerp(1, def.falloff ?? 1, smoothstep(def.range * 0.33, def.range, metres)) * ZONE[zone];
}

export interface Stance { aiming: boolean; crouching: boolean; /** Metres per second. */ speed: number; inVehicle: boolean }

/** Degrees between the barrel and the worst bullet. `heat` 0..1 grows with every shot. */
export function spreadOf(def: WeaponDef, s: Stance, heat: number): number {
  const still = s.aiming ? 0.3 : 1, low = s.crouching ? 0.72 : 1, moving = 1 + clamp(s.speed, 0, 7) * 0.13;
  // Pellets fly apart however well one aims.
  const own = def.pellets ? def.spread * (s.aiming ? 0.55 : 1) : def.spread * still * low * moving;
  return own * (1 + heat * 1.1) * (s.inVehicle ? 1.35 : 1);
}

/** Shots until the barrel is as hot as it gets, seconds until it is calm again. */
const HOT = 9, CALM = 0.55;
export const heatAfterShot = (heat: number): number => Math.min(1, heat + 1 / HOT);
export const heatAfter = (heat: number, dt: number): number => Math.max(0, heat - dt / CALM);

/** Degrees the view jumps with shot `n` of a burst: always the same path for a weapon, up first, then swaying from side to side. */
export function kick(def: WeaponDef, n: number): { pitch: number; yaw: number } {
  const r = def.recoil ?? 0, salt = def.id.length * 1.7;
  return { pitch: r * (n < 7 ? 1 : 0.35), yaw: r * 0.55 * Math.sin(salt + n * 0.62) * Math.min(1, n / 4) };
}

/** Turns a unit vector by up to `degrees`; `u`, `v` in 0..1. More shots land in the middle than at the edge. */
export function scatter(d: Point3, degrees: number, u: number, v: number, out: Point3): Point3 {
  const r = Math.tan((degrees * Math.PI) / 180) * u ** 0.7, a = v * Math.PI * 2;
  // Two axes across the direction.
  const flat = Math.hypot(d.x, d.z), sx = flat > 1e-3 ? -d.z / flat : 1, sz = flat > 1e-3 ? d.x / flat : 0;
  const ux = -sz * d.y, uy = sz * d.x - sx * d.z, uz = sx * d.y, c = Math.cos(a) * r, s = Math.sin(a) * r;
  const x = d.x + sx * c + ux * s, y = d.y + uy * s, z = d.z + sz * c + uz * s, l = Math.hypot(x, y, z);
  out.x = x / l;
  out.y = y / l;
  out.z = z / l;
  return out;
}

export interface Aim { metres: number; /** Metres per second across. */ targetSpeed: number; crouching: boolean; inVehicle: boolean; skill: number }

/** Chance that a computer fighter hits. Running, crouching and distance save lives. */
export function hitChance({ metres, targetSpeed, crouching, inVehicle, skill }: Aim): number {
  return clamp(skill * clamp(1.15 - metres / 45, 0.06, 1) * (crouching ? 0.6 : 1) * (inVehicle ? 0.6 : 1) / (1 + targetSpeed * 0.13), 0, 0.95);
}

export type Part = { kind: 'tyre'; wheel: number } | { kind: 'engine' | 'tank' | 'window' | 'body' };
interface Shell { kind: string; dimensions: { length: number; width: number; height: number }; wheels: ReadonlyArray<{ position: readonly [number, number, number]; radius: number }>; tags?: readonly string[] }

/** What a bullet has hit, in the frame of the vehicle: front to -Z, y = 0 on the road. */
export function partOf({ kind, dimensions: d, wheels, tags }: Shell, x: number, y: number, z: number): Part {
  for (let i = 0; i < wheels.length; i++) {
    const { position: p, radius: r } = wheels[i]!;
    if (Math.hypot(z - p[2], y - p[1]) < r * 1.12 && (wheels.length === 2 || x * Math.sign(p[0]) > Math.abs(p[0]) - 0.35)) return { kind: 'tyre', wheel: i };
  }
  if (kind !== 'car' || tags?.includes('open')) return { kind: 'body' };
  if (y > d.height * 0.6 && Math.abs(z) < d.length * 0.42) return { kind: 'window' };
  if (z < -d.length * 0.3) return { kind: 'engine' };
  // The filler cap: right rear quarter.
  if (z > d.length * 0.2 && z < d.length * 0.42 && x > d.width * 0.3) return { kind: 'tank' };
  return { kind: 'body' };
}

/** Factors for the health of the vehicle. */
export const PART: Record<Part['kind'], number> = { tyre: 0.2, engine: 2, tank: 3.4, window: 0.4, body: 1 };
