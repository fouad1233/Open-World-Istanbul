import { clamp } from '@core';

/** Metres a shot may miss by; the sweet range is 0.5 to 0.85. */
export function aimError(power: number): number {
  return power > 0.85 ? 0.25 + (power - 0.85) * 8 : power < 0.5 ? 0.35 : 0.12;
}

/** Does the keeper reach it? `dive` = where he throws himself, metres from the middle. */
export function saves(dive: number, hit: { x: number; y: number }, power: number): boolean {
  const reach = 0.95 - power * 0.4;
  return Math.abs(dive - hit.x) < reach && hit.y < 1.75 - Math.abs(dive) * 0.15;
}

const FOOT = 0.42;

/** Ball in the air over one foot. */
export class KeepUp {
  /** Metres beside the foot. */
  x = 0;
  y = 1.3;
  v = 1.5;
  count = 0;
  down = false;
  #side = 0;
  readonly #next: () => number;

  constructor(next: () => number) {
    this.#next = next;
  }

  /** Close enough to be played. */
  get good(): boolean {
    return this.v < 0 && this.y - FOOT < 0.42 && Math.abs(this.x) < 0.55;
  }

  /** True = touched. */
  update(dt: number, move: number, press: boolean): boolean {
    const quick = 1 + Math.min(0.5, this.count * 0.012);
    this.v -= 9.8 * dt * quick;
    this.y += this.v * dt * quick;
    this.x += (this.#side - move * 1.6) * dt;
    if (press && this.good) {
      const late = clamp(Math.abs(this.y - FOOT - 0.08) / 0.34, 0, 1);
      this.v = 4.6 - late * 0.9;
      this.#side = (this.#next() - 0.5) * (0.25 + late * 0.9);
      this.count++;
      return true;
    }
    this.down = this.y < 0.11;
    return false;
  }
}
