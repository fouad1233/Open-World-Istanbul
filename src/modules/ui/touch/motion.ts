/** Sums behind stick, wheel, tilt and view. No DOM. */

/** The stick rests in the middle this far. */
const DEAD = 0.14;
/** Pushed this far over the rim the player starts to run. */
export const RUN_AT = 1.45;

/** Finger to stick: -1..1 each, y up. `d` = distance in radii. */
export function stick(dx: number, dy: number, radius: number): { x: number; y: number; d: number } {
  const d = Math.hypot(dx, dy) / radius;
  if (d < DEAD) return { x: 0, y: 0, d };
  // Fine in the middle, full before the rim: thumbs are not joysticks.
  const f = Math.min(1, (d - DEAD) / (0.92 - DEAD)) ** 1.25 / (d * radius);
  return { x: dx * f, y: -dy * f, d };
}

/** A steering wheel that is turned by a finger on it and runs back by itself. */
export class Wheel {
  /** Radians, + = right. */
  angle = 0;
  held = false;
  #x = 0;
  #y = 0;

  static readonly LOCK = (115 * Math.PI) / 180;

  /** Place of the finger from the middle of the wheel in radii, y down. */
  grab(x: number, y: number): void {
    this.held = true;
    this.#x = x;
    this.#y = y;
  }

  /**
   * To the right turns right wherever the thumb lies, also at the hub and on the lower half, where a real wheel would go the other way;
   * at the sides of the rim up and down count as well, so that going round with the finger works too.
   */
  drag(x: number, y: number): void {
    if (!this.held) return;
    const r = Math.hypot(x, y), rim = Math.min(1, Math.max(0, r - 0.35) / 0.35);
    this.angle += (x - this.#x) / 0.65 + ((x * (y - this.#y)) / Math.max(0.1, r * r)) * rim;
    this.angle = Math.min(Wheel.LOCK, Math.max(-Wheel.LOCK, this.angle));
    this.#x = x;
    this.#y = y;
  }

  release(): void {
    this.held = false;
  }

  update(dt: number): number {
    if (!this.held && this.angle) {
      this.angle *= Math.exp(-9 * dt);
      if (Math.abs(this.angle) < 0.01) this.angle = 0;
    }
    return this.steer;
  }

  /** -1..1 */
  get steer(): number {
    const v = Math.max(0, Math.abs(this.angle) / Wheel.LOCK - 0.04) / 0.96;
    return Math.sign(this.angle) * v ** 1.3;
  }
}

/**
 * Steering by tilting the phone. `beta`, `gamma` in degrees as in `DeviceOrientationEvent`, `screen` = `screen.orientation.angle`.
 * Gravity along the lower edge of the screen decides, so it works sitting, lying and in both landscape positions.
 */
export function tilt(beta: number, gamma: number, screen: number): number {
  const r = Math.PI / 180, x = Math.sin(gamma * r) * Math.cos(beta * r), y = -Math.sin(beta * r), s = screen * r;
  const lean = (Math.asin(Math.min(1, Math.max(-1, x * Math.cos(s) - y * Math.sin(s)))) / r);
  const v = Math.max(0, Math.abs(lean) - 2) / 24;
  return Math.sign(lean) * Math.min(1, v);
}
