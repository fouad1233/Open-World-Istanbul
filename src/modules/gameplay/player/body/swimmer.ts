import type { Point3 } from '@contracts';
import { approach, clamp, damp } from '@core';
import type { Walker } from './walker.ts';

/** Metres from the soles to the water line of a swimmer. */
export const FLOAT = 1.42;
/** From this depth on the legs lose the ground; back on it at the smaller one. */
export const SWIM_FROM = 1.38, SWIM_TO = 1.2;
const SPEED = 1.7, FAST = 2.7;
/** Upwards share of the speed: of whoever fell in, and what is added to the way of a diver, who is lighter than water too. */
const RISE = 0.7, LIGHT = 0.25;

export interface SwimWish {
  x: number;
  z: number;
  /** -1 down, +1 up. */
  y: number;
  fast: boolean;
}

/** Swims on the waves and dives. Moves the body of the walker, whose capsule does the bumping. */
export class Swimmer {
  /** Head under water. */
  under = false;
  /** Because he wanted to be there. */
  #dived = false;
  readonly #walker: Walker;

  constructor(walker: Walker) {
    this.#walker = walker;
  }

  /**
   * Up or down, -1..1. Under water one swims where one looks (`tilt`), but only who dived: whoever fell in comes up by himself, also with a
   * key held while the camera, as it always does behind a swimmer, looks a little down.
   */
  steer(dives: boolean, rises: boolean, tilt: number, forward: number): number {
    if (dives) this.#dived = true;
    else if (!this.under) this.#dived = false;
    if (dives) return -1;
    if (rises) return 1;
    if (!this.under) return 0;
    if (!this.#dived) return RISE;
    return Math.abs(forward) > 0.3 ? Math.min(1, Math.sin(tilt) * forward + LIGHT) : 0;
  }

  /** `surface` and `rise`: height of the water here and how fast it goes up; `floor`: height of the bed. */
  step(dt: number, wish: SwimWish, surface: number, floor: number): void {
    const { position: p, velocity: v } = this.#walker, speed = wish.fast ? FAST : SPEED, rate = 6 * dt;
    v.x = approach(v.x, wish.x * speed, rate);
    v.z = approach(v.z, wish.z * speed, rate);
    const line = surface - FLOAT, deep = line - p.y;
    if (deep > 0.35 || wish.y < 0) {
      // Under water the body rises slowly by itself.
      const target = wish.y ? wish.y * speed : 0.35;
      v.y = v.y < -4 ? damp(v.y, target, 3, dt) : approach(v.y, target, 8 * dt);
    } else {
      // A spring to the water line follows the waves without bobbing like a cork.
      v.y += (deep * 26 - v.y * 7) * dt;
      v.y = clamp(v.y, -9, 3);
    }
    this.#walker.drift(v.x * dt, v.y * dt, v.z * dt);
    if (p.y < floor) {
      p.y = floor;
      v.y = Math.max(0, v.y);
    }
    this.under = surface - p.y > 1.72;
  }

  enter(): void {
    const w = this.#walker, v: Point3 = w.velocity;
    this.#dived = false;
    w.leaveCarrier(true);
    w.crouch(false);
    w.grounded = w.sliding = w.loose = false;
    v.x *= 0.5;
    v.z *= 0.5;
    v.y = Math.max(v.y * 0.45, -9);
  }
}
