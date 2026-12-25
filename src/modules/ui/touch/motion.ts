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

/** Shortest way from one angle to another. */
const turn = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/** A steering wheel that is turned by a finger on it and runs back by itself. */
export class Wheel {
  /** Radians, + = right. */
  angle = 0;
  held = false;
  #last = 0;

  static readonly LOCK = (115 * Math.PI) / 180;

  grab(x: number, y: number): void {
    this.held = true;
    this.#last = Math.atan2(y, x);
  }

  /** Place of the finger from the middle of the wheel, y down. */
  drag(x: number, y: number): void {
    if (!this.held) return;
    const now = Math.atan2(y, x);
    // Close to the hub the angle jumps: sideways movement counts there instead.
    this.angle = Math.min(Wheel.LOCK, Math.max(-Wheel.LOCK, this.angle + turn(this.#last, now)));
    this.#last = now;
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
    const v = this.angle / Wheel.LOCK;
    return Math.sign(v) * Math.abs(v) ** 1.15;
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

/** What the input module makes of a full stick, rad/s, and of the way to it; see `input-system.ts`. */
const RATE_X = 3.4, RATE_Y = 2.2, CURVE = 1.8;

/** Collects the way of the finger and hands it on as stick positions that turn the view by exactly that angle. */
export class LookDrag {
  #x = 0;
  #y = 0;

  /** Radians, + = right and up. */
  add(x: number, y: number): void {
    this.#x += x;
    this.#y += y;
  }

  clear(): void {
    this.#x = this.#y = 0;
  }

  /** For the next frame of `dt` seconds. What is too fast for one frame follows in the next ones. */
  take(dt: number, out: { x: number; y: number }): { x: number; y: number } {
    const x = this.#x / (RATE_X * dt), y = this.#y / (RATE_Y * dt), m = Math.hypot(x, y);
    if (m < 1e-4) {
      out.x = out.y = 0;
      return out;
    }
    const share = Math.min(1, 1 / m), k = (m * share) ** (1 / CURVE) / m;
    out.x = x * k;
    out.y = y * k;
    this.#x *= 1 - share;
    this.#y *= 1 - share;
    return out;
  }
}
