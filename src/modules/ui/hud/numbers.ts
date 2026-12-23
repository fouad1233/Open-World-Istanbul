/** Pure arithmetic behind the display; tested in hud.test.ts. */

/** Runs a shown number towards its target in about a second, whole steps only. */
export class CountUp {
  shown: number;
  target: number;
  #speed = 0;

  constructor(value: number) {
    this.shown = this.target = value;
  }

  to(target: number, seconds = 0.9): void {
    this.target = target;
    this.#speed = Math.abs(target - this.shown) / seconds;
  }

  /** True when `shown` changed. */
  step(dt: number): boolean {
    if (this.shown === this.target) return false;
    const rest = this.target - this.shown;
    const move = Math.max(1, Math.round(this.#speed * dt));
    this.shown = Math.abs(rest) <= move ? this.target : this.shown + Math.sign(rest) * move;
    return true;
  }
}

/**
 * Clockwise degrees from "straight ahead" on the screen to something at the offset (dx, dz).
 * `cameraYaw` is `rotation.y`: 0 looks to -z, positive turns left.
 */
export function screenBearing(dx: number, dz: number, cameraYaw: number): number {
  const degrees = ((cameraYaw - Math.atan2(-dx, -dz)) * 180) / Math.PI;
  return ((degrees % 360) + 540) % 360 - 180;
}

export type SpeedUnit = 'kmh' | 'mph' | 'knots';
const PER_METRE_PER_SECOND: Record<SpeedUnit, number> = { kmh: 3.6, mph: 2.2369, knots: 1.9438 };
export const inUnit = (metresPerSecond: number, unit: SpeedUnit): number => Math.round(Math.abs(metresPerSecond) * PER_METRE_PER_SECOND[unit]);

/** Seconds a line needs to be read. */
export const readingTime = (text: string): number => Math.min(9, Math.max(2.4, 1.2 + text.length * 0.058));
