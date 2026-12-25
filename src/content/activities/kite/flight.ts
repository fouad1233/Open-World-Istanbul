import type { Vec3 } from '@contracts';
import { clamp } from '@core';

/** Metres of line. */
export const LINE = 26;

/** A kite on a line: angle to the side, height over the horizon, pull on the line. */
export class Kite {
  /** Radians, right positive. */
  angle = 0;
  /** Radians over the horizon. */
  lift = 0.5;
  tension = 0.45;
  gust = 0;
  turn = 0;
  state: 'up' | 'down' | 'torn' = 'up';
  /** Where the next ring hangs. */
  ringAngle = 0.4;
  ringLift = 0.9;
  readonly #next: () => number;
  readonly #wind: number;
  #time = 0;
  #gustIn = 5;

  constructor(next: () => number, wind = 1) {
    this.#next = next;
    this.#wind = wind;
  }

  get place(): Vec3 {
    return Kite.at(this.angle, this.lift);
  }

  get ring(): Vec3 {
    return Kite.at(this.ringAngle, this.ringLift);
  }

  static at(angle: number, lift: number): Vec3 {
    const flat = Math.cos(lift) * LINE;
    return [Math.sin(angle) * flat, 1.8 + Math.sin(lift) * LINE, -Math.cos(angle) * flat];
  }

  /** True = flew through the ring. */
  update(dt: number, steer: number, pull: boolean): boolean {
    this.#time += dt;
    if ((this.#gustIn -= dt) < 0) {
      this.gust = 1;
      this.#gustIn = 5 + this.#next() * 6;
    }
    this.gust = Math.max(0, this.gust - dt * 0.42);
    const wind = this.#wind * (1 + this.gust * 0.9);
    this.turn += (steer - this.turn) * Math.min(1, dt * 3.5);
    this.angle = clamp(this.angle + (this.turn * 0.55 + Math.sin(this.#time * 0.9) * 0.07 * wind) * dt, -1, 1);
    this.tension = clamp(this.tension + ((pull ? 0.62 : 0.16) * wind - this.tension) * dt * (pull ? 1.5 : 2.6) + (pull ? this.gust * 0.35 * dt : 0), 0, 1);
    this.lift = clamp(this.lift + (this.tension * 0.42 - 0.16 - Math.abs(this.turn) * 0.05 - Math.max(0, this.lift - 1.05) * 0.4) * dt, -0.1, 1.35);
    if (this.tension > 0.985) this.state = 'torn';
    else if (this.lift < 0) this.state = 'down';
    if (Math.hypot(this.angle - this.ringAngle, this.lift - this.ringLift) > 0.09) return false;
    const side = this.ringAngle > 0 ? -1 : 1;
    this.ringAngle = side * (0.15 + this.#next() * 0.6);
    this.ringLift = 0.45 + this.#next() * 0.6;
    return true;
  }
}
