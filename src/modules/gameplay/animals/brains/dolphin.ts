/** Dolphins cross the Bosphorus in small pods: a back, a fin, a breath, and now and then a leap. */
import { angleDelta, clamp } from '@core';
import type { Creature } from '../life/creature.ts';
import type { Surroundings } from '../life/surroundings.ts';

/** Metres per second. */
const SPEED = 4.4;
/** Depth of the body between two breaths, height above it at the top of the roll; the origin of the model is its belly. */
const DEEP = -2.1, BREATH = 1.98;
const GRAVITY = 9.81;

export interface Pod { x: number; z: number; heading: number; until: number; splash(x: number, y: number, z: number, strength: number): void }

export function settleDolphin(c: Creature, w: Surroundings, pod: Pod): void {
  c.enter('stroll', c.rng.range(4, 16));
  c.play('swim', 0.01);
  c.yaw = pod.heading;
  c.phase = c.rng.next();
  c.position.y = w.ground(c.position.x, c.position.z) + DEEP;
}

/** Swims the pod on and turns it away from the shore. */
export function steerPod(pod: Pod, dt: number, w: Surroundings): void {
  const look = (bend: number): boolean => {
    const a = pod.heading + bend;
    for (const d of [30, 70, 120]) if (!w.water(pod.x - Math.sin(a) * d, pod.z - Math.cos(a) * d)) return false;
    return true;
  };
  if (!look(0)) pod.heading += (look(0.7) ? 0.25 : look(-0.7) ? -0.25 : 0.5) * dt * 1.6;
  pod.x -= Math.sin(pod.heading) * SPEED * dt;
  pod.z -= Math.cos(pod.heading) * SPEED * dt;
}

export function dolphinBrain(c: Creature, dt: number, w: Surroundings, pod: Pod, place: number): void {
  const p = c.position, v = c.velocity, sea = w.ground(p.x, p.z), before = p.y;
  c.timer -= dt;
  if (c.mode === 'dive') {
    // In the air nothing steers.
    v.y -= GRAVITY * dt;
    p.x += v.x * dt;
    p.y += v.y * dt;
    p.z += v.z * dt;
    c.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z));
    if (v.y < 0 && p.y < sea - 0.3) {
      pod.splash(p.x, sea, p.z, 1);
      c.enter('stroll', c.rng.range(9, 40));
      c.pace = 0;
    }
    return;
  }
  // Places in the pod: beside and behind each other, never in a row.
  const side = ((place * 1.7) % 3.1) - 1.4 + Math.sin(w.now * 0.2 + place) * 0.6, back = place * 2.1, sn = Math.sin(pod.heading), cs = Math.cos(pod.heading);
  const gx = pod.x + sn * back + cs * side * 1.5, gz = pod.z + cs * back - sn * side * 1.5;
  const turn = angleDelta(c.yaw, Math.atan2(-(gx - sn * 9 - p.x), -(gz - cs * 9 - p.z)));
  c.yaw += clamp(turn, -0.9 * dt, 0.9 * dt);
  const gap = (gx - p.x) * -sn + (gz - p.z) * -cs, speed = clamp(SPEED + gap * 0.6, 2.5, 7.5);
  v.x = -Math.sin(c.yaw) * speed;
  v.z = -Math.cos(c.yaw) * speed;
  p.x += v.x * dt;
  p.z += v.z * dt;
  // Three breaths, then a longer time below.
  const cycle = (w.now * 0.155 + place * 0.37) % 1, t = cycle * 4, up = t < 3 ? Math.max(0, Math.sin((t % 1) * Math.PI)) ** 1.2 : 0;
  const depth = c.pace > 0 ? DEEP : DEEP + up * BREATH;
  p.y += (sea + depth - p.y) * Math.min(1, dt * 5);
  v.y = (p.y - before) / Math.max(dt, 0.001);
  c.pitch += (clamp(v.y * 0.3, -0.6, 0.6) - c.pitch) * Math.min(1, dt * 6);
  if (c.timer <= 0) {
    if (c.pace === 0) {
      // Goes down for a run-up.
      c.pace = 1;
      c.timer = 1.1;
      return;
    }
    const jump = c.rng.range(5.2, 7.2);
    v.x *= 1.35;
    v.z *= 1.35;
    v.y = jump;
    p.y = sea - 0.9;
    pod.splash(p.x, sea, p.z, 0.6);
    c.enter('dive', 9);
  }
}
