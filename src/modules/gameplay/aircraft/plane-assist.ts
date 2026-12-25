import { approach, clamp, damp, lerp, smoothstep } from '@core/math/index.ts';
import { FLAPS } from './airframe.ts';
import type { PlaneDynamics } from './plane-dynamics.ts';
import type { RigidFrame } from './rigid-frame.ts';

const GRAVITY = 9.81;
const DEG = Math.PI / 180;
const CLIMB = 22 * DEG;
const DIVE = 30 * DEG;
/** Steepest path it takes by itself to keep its speed. */
const GLIDE = -18 * DEG;
const BANK = 60 * DEG;
/** Height at which the assistant begins to soften the descent, metres. */
const FLARE = 60;
/** Below this stall speed, m/s, a plane flares later and quicker: it has no speed to spend on a long one. */
const FLARE_SPEED = 24;

/** Stick and pedals -1..1: nose up, roll right, nose left. */
export interface Stick { pitch: number; roll: number; yaw: number }

/**
 * Flies the wishes of an untrained hand: the stick asks for a climb angle and a bank instead of for rates, let go it
 * levels off and holds its height, bends are clean, the last metres before the runway become a flare. It cannot repeal
 * the stall: who pulls hard at low speed gets one.
 */
export class PlaneAssist {
  #path = 0;
  #sum = 0;

  reset(): void {
    this.#path = this.#sum = 0;
  }

  /** `height` of the wheels over the ground, `grounded` with weight on them, `power` 0..1. */
  fly(d: PlaneDynamics, f: RigidFrame, stick: Stick, height: number, grounded: boolean, power: number, dt: number): void {
    const { frame: k, flow, surfaces: s, spin } = d, v = Math.max(flow.speed, 5), limit = k.stallAngle + FLAPS[d.flaps]!.stall;
    const path = Math.asin(clamp(f.velocity.y / Math.max(5, Math.hypot(f.velocity.x, f.velocity.y, f.velocity.z)), -1, 1)), roll = f.roll;
    const quick = clamp(v / k.cruise, 0.3, 1.5), tail = Math.sqrt(Math.max(0.05, flow.pressure));
    let angle: number;
    if (grounded) {
      this.#path = this.#sum = 0;
      angle = stick.pitch > 0 ? Math.min(1, 2 * stick.pitch) * 10 * DEG * smoothstep(0.7 * k.stallSpeed, 0.95 * k.stallSpeed, v) : stick.pitch * 3 * DEG;
    } else {
      let wish = stick.pitch * (stick.pitch > 0 ? CLIMB : DIVE);
      // With power it climbs as steeply as it can without losing its speed; without power the pilot may stall it.
      if (power > 0.4) wish = Math.min(wish, lerp(1.5 * DEG, CLIMB, smoothstep(1.1 * k.stallSpeed, 1.5 * k.stallSpeed, v)));
      // Without power it trades height for speed, like a pilot who lets the nose sink: gliding at about 1.3 × the stall speed.
      else if (stick.pitch <= 0.7) wish = Math.min(wish, lerp(GLIDE, CLIMB, smoothstep(1.15, 1.5, v / k.stallSpeedAt(d.flaps))));
      // Without power the ground ahead is meant for landing: never sink faster than the flare can catch.
      if (height < FLARE && power < 0.4) wish = Math.max(wish, -(0.6 + 0.27 * clamp(FLARE_SPEED / k.stallSpeed, 1, 3) * Math.max(0, height)) / v);
      this.#path = approach(this.#path, wish, 26 * DEG * dt);
      const error = this.#path - path, steady = Math.abs(stick.pitch) < 0.05 && Math.abs(error) < 6 * DEG;
      this.#sum = steady ? clamp(this.#sum + error * 0.9 * dt, -0.2, 0.2) : damp(this.#sum, 0, 1, dt);
      // In a bend the wing carries more than the weight.
      const turn = 1 / Math.max(0.4, Math.abs(Math.cos(roll)));
      const load = clamp(Math.cos(path) * turn + ((v * 1.3) / GRAVITY) * error + this.#sum, -0.4, 3.6);
      const lift = (load * k.mass * GRAVITY) / Math.max(1, 0.5 * flow.density * v * v * k.area);
      const most = limit + (stick.pitch > 0.7 ? 5 : -1.5) * DEG, rate = (GRAVITY / v) * (load - Math.cos(path) * Math.cos(roll));
      angle = clamp(k.angleFor(lift, d.flaps), -0.6 * limit, most) + (1.5 * rate) / (tail * k.pitchTone);
    }
    const off = (angle - d.trim) / d.bite, elevator = off > 0 ? off / (limit + 7 * DEG - d.trim) : off / (0.7 * limit + d.trim);
    s.elevator = damp(s.elevator, clamp(elevator, -1, 1), 12, dt);

    const bank = grounded ? 0 : stick.roll * BANK * smoothstep(0.7 * k.stallSpeed, 1.4 * k.stallSpeed, v);
    const rate = k.aileron / (k.slope * k.armX) * k.cruise * quick, wish = clamp(2.4 * (bank - roll), -rate, rate);
    s.aileron = damp(s.aileron, clamp((wish + 0.5 * (wish + spin.z)) / rate, -1, 1), 14, dt);
    // The fin resists the turn itself; a clean bend needs a little rudder to the inside.
    const turning = grounded ? 0 : (GRAVITY / v) * Math.sin(roll);
    s.rudder = damp(s.rudder, clamp(stick.yaw * 0.9 - (1.8 * turning) / (tail * k.yawTone * 14 * DEG * d.bite), -1, 1), 10, dt);
  }
}

/** Stick straight to the surfaces. */
export function flyDirect(d: PlaneDynamics, stick: Stick, dt: number): void {
  const s = d.surfaces;
  s.elevator = damp(s.elevator, clamp(stick.pitch, -1, 1), 9, dt);
  s.aileron = damp(s.aileron, clamp(stick.roll, -1, 1), 9, dt);
  s.rudder = damp(s.rudder, clamp(stick.yaw, -1, 1), 9, dt);
}
