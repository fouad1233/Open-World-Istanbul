import type { Point3 } from '@contracts';
import { clamp, damp } from '@core';
import type { Walker } from './walker.ts';

/** Metres above the ground below which the parachute stays shut. */
export const OPEN_ABOVE = 22;
const CRUISE = { ahead: 9, down: 5.2 }, DIVE = { ahead: 13, down: 9.5 }, BRAKE = { ahead: 4.5, down: 3 };

/** A square parachute: turns with a bank, dives when leaning forward, brakes when pulling. */
export class Glider {
  yaw = 0;
  /** Radians, for the picture. */
  bank = 0;
  /** 0..1 while the canopy fills. */
  open = 0;
  readonly #walker: Walker;
  #turn = 0;

  constructor(walker: Walker, yaw: number) {
    this.#walker = walker;
    this.yaw = yaw;
    walker.leaveCarrier(true);
    walker.crouch(false);
    walker.grounded = walker.sliding = walker.loose = false;
  }

  /** `steer` + = right, `lean` + = forward. True when the feet are on the ground. */
  step(dt: number, steer: number, lean: number, wind: Readonly<Point3> | null): boolean {
    const w = this.#walker, v = w.velocity;
    this.open = Math.min(1, this.open + dt / 0.9);
    this.#turn = damp(this.#turn, clamp(steer, -1, 1), 3.5, dt);
    this.yaw -= this.#turn * 1.05 * dt;
    this.bank = -this.#turn * 0.5;
    const to = lean > 0 ? DIVE : BRAKE, k = Math.abs(lean), grip = this.open * this.open;
    const ahead = CRUISE.ahead + (to.ahead - CRUISE.ahead) * k, down = CRUISE.down + (to.down - CRUISE.down) * k + Math.abs(this.#turn) * 1.6;
    const push = 0.35 * grip, x = -Math.sin(this.yaw) * ahead + (wind?.x ?? 0) * push, z = -Math.cos(this.yaw) * ahead + (wind?.z ?? 0) * push;
    v.x = damp(v.x, x, 2.2 * grip, dt);
    v.z = damp(v.z, z, 2.2 * grip, dt);
    v.y = damp(v.y - 14 * (1 - grip) * dt, -down, 3.2 * grip, dt);
    w.drift(v.x * dt, v.y * dt, v.z * dt);
    return w.settle(0.12);
  }
}
