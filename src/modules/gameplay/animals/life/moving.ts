/** Moving on the ground and through the air. Used by all brains. */
import { angleDelta, approach, clamp, damp, TAU } from '@core';
import type { ClipId } from '@kit/animal/index.ts';
import type { Creature } from './creature.ts';
import type { Mover, Surroundings } from './surroundings.ts';

/** Metres per second for each gait; the clip follows the speed. */
export const GAITS = {
  cat: { walk: 0.6, trot: 1.7, run: 6.2 },
  dog: { walk: 1.15, trot: 2.9, run: 7.6 },
  horse: { walk: 1.6, trot: 3.6, run: 9 },
} as const;

export function gaitClip(c: Creature, speed: number): ClipId {
  const g = GAITS[c.species as keyof typeof GAITS] ?? GAITS.dog, s = speed / c.scale;
  return s < 0.06 ? 'stand' : s < (g.walk + g.trot) * 0.55 ? 'walk' : s < g.trot * 1.35 ? 'trot' : 'run';
}

export const flat = (c: Creature, p: { x: number; z: number }): number => Math.hypot(p.x - c.position.x, p.z - c.position.z);

/** Walks towards `goal` at `pace`; returns the distance that is left. Legs, height and slope follow. */
export function walk(c: Creature, dt: number, w: Surroundings): number {
  const p = c.position, dx = c.goal.x - p.x, dz = c.goal.z - p.z, left = Math.hypot(dx, dz), v = c.velocity;
  const old = Math.hypot(v.x, v.z), turn = left > 0.02 ? angleDelta(c.yaw, Math.atan2(-dx, -dz)) : 0;
  // A sharp turn is taken slowly.
  const wanted = left < 0.04 ? 0 : Math.min(c.pace, left * 3 + 0.15) * clamp(1.25 - Math.abs(turn) * 0.7, 0.15, 1);
  const speed = approach(old, wanted, (wanted > old ? 6 : 11) * dt), agility = 2.6 + speed * 1.1;
  c.yaw += clamp(turn, -agility * dt, agility * dt);
  v.x = -Math.sin(c.yaw) * speed;
  v.z = -Math.cos(c.yaw) * speed;
  if (speed > 0.001) {
    p.x += v.x * dt;
    p.z += v.z * dt;
    follow(c, dt, w);
  }
  const clip = gaitClip(c, speed);
  if (speed > 0.06 || old > 0.06) c.play(clip, 0.22);
  return left;
}

/** Feet on the ground: height, slope and the lean into a curve. */
export function follow(c: Creature, dt: number, w: Surroundings): void {
  const p = c.position, reach = c.def.radius * c.scale, sn = Math.sin(c.yaw), cs = Math.cos(c.yaw);
  if (c.perch !== null) return;
  // Whoever has stood still for a second stands well.
  c.still = Math.hypot(c.velocity.x, c.velocity.z) > 0.01 ? 0 : c.still + dt;
  if (c.still > 1) return;
  const front = w.ground(p.x - sn * reach, p.z - cs * reach, p.y + 0.6), back = w.ground(p.x + sn * reach, p.z + cs * reach, p.y + 0.6);
  p.y = damp(p.y, (front + back) / 2, 16, dt);
  c.pitch = damp(c.pitch, clamp(Math.atan2(front - back, reach * 2), -0.6, 0.6), 9, dt);
  c.roll = damp(c.roll, 0, 6, dt);
}

export function halt(c: Creature): void {
  c.velocity.x = c.velocity.y = c.velocity.z = 0;
}

/** Jumps to a place in an arc; `leap` goes on every frame until it returns false. */
export function beginLeap(c: Creature, to: { x: number; y: number; z: number }): void {
  const d = Math.hypot(to.x - c.position.x, to.z - c.position.z), up = to.y - c.position.y;
  c.goal.x = to.x;
  c.goal.y = to.y;
  c.goal.z = to.z;
  c.yaw = d > 0.05 ? Math.atan2(-(to.x - c.position.x), -(to.z - c.position.z)) : c.yaw;
  halt(c);
  const seconds = clamp(0.32 + d * 0.13 + Math.abs(up) * 0.12, 0.35, 0.9);
  c.play('leap', 0.1, 1 / seconds);
  c.jump = { ...c.position, t: 0, seconds, rise: Math.max(up, 0) + 0.12 + d * 0.08 };
}

/** False when it has landed. */
export function leap(c: Creature, dt: number): boolean {
  const l = c.jump;
  if (!l) return false;
  l.t = Math.min(1, l.t + dt / l.seconds);
  const p = c.position, t = l.t, before = p.y;
  p.x = l.x + (c.goal.x - l.x) * t;
  p.z = l.z + (c.goal.z - l.z) * t;
  // The highest point lies `rise` above the start; the end is exact.
  p.y = l.y + (c.goal.y - l.y) * t + 4 * (l.rise - Math.max(c.goal.y - l.y, 0) * 0.5) * t * (1 - t);
  c.pitch = clamp((p.y - before) / Math.max(dt, 0.001) * 0.12, -0.5, 0.6);
  if (t < 1) return true;
  c.pitch = 0;
  c.jump = null;
  halt(c);
  return false;
}

export interface Wing { cruise: number; turn: number; climb: number }
export const WINGS: Record<'gull' | 'pigeon' | 'crow', Wing> = {
  gull: { cruise: 8.5, turn: 9, climb: 2.6 },
  pigeon: { cruise: 12, turn: 17, climb: 5 },
  crow: { cruise: 8.5, turn: 9, climb: 3 },
};

/**
 * Flies towards a point: velocity turns with limited force, the body banks into the curve, the wings beat while it climbs or
 * speeds up and rest while it falls. `still` = the speed over ground may drop to zero (hanging in the wind, landing).
 */
export function fly(c: Creature, dt: number, x: number, y: number, z: number, speed: number, still = false): void {
  const p = c.position, v = c.velocity, wing = WINGS[c.species as 'gull'] ?? WINGS.gull;
  const dx = x - p.x, dy = y - p.y, dz = z - p.z, d = Math.hypot(dx, dy, dz) || 1, wanted = still ? Math.min(speed, d * 1.6) : speed;
  let ax = (dx / d) * wanted - v.x, ay = clamp((dy / d) * wanted, -9, wing.climb) - v.y, az = (dz / d) * wanted - v.z;
  const force = Math.hypot(ax, ay, az), limit = wing.turn * dt * (still ? 1.6 : 1);
  if (force > limit) {
    ax *= limit / force;
    ay *= limit / force;
    az *= limit / force;
  }
  v.x += ax;
  v.y += ay;
  v.z += az;
  p.x += v.x * dt;
  p.y += v.y * dt;
  p.z += v.z * dt;
  const ground = Math.hypot(v.x, v.z);
  if (ground > 0.8) {
    const heading = Math.atan2(-v.x, -v.z), turn = angleDelta(c.yaw, heading);
    c.yaw += turn * (1 - Math.exp(-dt * 6));
    c.roll = damp(c.roll, clamp((turn / Math.max(dt, 0.008)) * 0.05 * Math.min(1, ground / 8), -1, 1), 5, dt);
  } else c.roll = damp(c.roll, 0, 5, dt);
  c.pitch = damp(c.pitch, clamp(Math.atan2(v.y, Math.max(ground, 3)) * 0.7, -0.9, 0.55), 6, dt);
}

/** Picks the wing movement that fits the flight. */
export function wings(c: Creature, effort: number): void {
  const beat = c.species === 'pigeon' ? 6.5 : 2.9;
  if (effort > 0.35) c.play('flap', 0.25, beat * (0.8 + 0.4 * Math.min(1, effort)) / Math.sqrt(c.scale));
  else c.play('glide', 0.45);
}

/** A random place around a point that can be reached on foot; false when none was found. */
export function wander(c: Creature, w: Surroundings, x: number, z: number, near: number, far: number, least = 0.25): boolean {
  for (let i = 0; i < 5; i++) {
    const a = c.rng.next() * TAU, r = c.rng.range(near, far), gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r;
    if (w.walkable(gx, gz) < least || !w.clear(c.position.x, c.position.z, gx, gz)) continue;
    c.goal.x = gx;
    c.goal.z = gz;
    c.goal.y = w.ground(gx, gz);
    return true;
  }
  return false;
}

/** The mover that will come closest within the next second and a half, if it comes within `reach`. */
export function danger(c: Creature, movers: readonly Mover[], reach: number, kinds: (m: Mover) => boolean): Mover | null {
  let worst: Mover | null = null, best = reach;
  for (const m of movers) {
    const dx = c.position.x - m.x, dz = c.position.z - m.z;
    if (Math.abs(dx) > 45 || Math.abs(dz) > 45 || !kinds(m) || Math.abs(m.y - c.position.y) > 4) continue;
    const v2 = m.vx * m.vx + m.vz * m.vz, t = v2 > 0.01 ? clamp((dx * m.vx + dz * m.vz) / v2, 0, 1.5) : 0;
    const d = Math.hypot(dx - m.vx * t, dz - m.vz * t) - m.size;
    if (d < best) {
      best = d;
      worst = m;
    }
  }
  return worst;
}

/** Goal away from a point, bent sideways until the way is free. */
export function escape(c: Creature, w: Surroundings, fromX: number, fromZ: number, metres: number): void {
  const away = Math.atan2(c.position.z - fromZ, c.position.x - fromX);
  let [bx, bz] = [c.position.x + Math.cos(away) * 2, c.position.z + Math.sin(away) * 2];
  for (const bend of [0.2, -0.5, 0.9, -1.2, 1.7, -2]) {
    const a = away + bend * (c.trust > 0.5 ? 1 : -1), x = c.position.x + Math.cos(a) * metres, z = c.position.z + Math.sin(a) * metres;
    if (w.walkable(x, z) <= 0 || !w.clear(c.position.x, c.position.z, x, z)) continue;
    [bx, bz] = [x, z];
    break;
  }
  c.goal.x = bx;
  c.goal.z = bz;
}
