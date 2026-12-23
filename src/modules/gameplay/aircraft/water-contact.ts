import type { Point3 } from '@contracts';
import { clamp, smoothstep } from '@core/math/index.ts';
import type { RigidFrame } from './rigid-frame.ts';
import type { Sky } from './sky.ts';

const GRAVITY = 9.81;

export interface Keels {
  /** Half distance of the two rows, length, height of the lowest point in the model. */
  x: number;
  length: number;
  y: number;
}

/** Floats of a seaplane, or the belly of any other aircraft that comes down on the sea and slowly fills. */
export class WaterContact {
  /** Share of the weight that rests on the water. */
  load = 0;
  readonly floats: boolean;
  readonly #mass: number;
  readonly #draft: number;
  readonly #points: Array<{ x: number; z: number; depth: number }> = [];
  readonly #y: number;
  readonly #centreZ: number;
  /** Greatest lift as a multiple of the weight. */
  #reserve: number;
  readonly #hump: number;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  readonly #v: Point3 = { x: 0, y: 0, z: 0 };

  /** `takeOff` = speed at which the wings carry, m/s. */
  constructor(mass: number, keels: Keels, floats: boolean, centreZ: number, takeOff: number) {
    this.#mass = mass;
    this.floats = floats;
    this.#draft = 0.034 * mass ** (1 / 3);
    this.#y = keels.y;
    this.#centreZ = centreZ;
    this.#reserve = floats ? 2.2 : 1.15;
    this.#hump = 0.35 * takeOff;
    for (const x of [-keels.x, keels.x]) for (const z of [-0.42, -0.14, 0.14, 0.42]) this.#points.push({ x, z: centreZ + z * keels.length, depth: 0 });
  }

  /** `steer` -1..1 to the right turns the water rudders. */
  push(f: RigidFrame, sky: Sky, steer: number, dt: number): void {
    this.load = 0;
    const n = this.#points.length, share = this.#mass / n, weight = share * GRAVITY, draft = this.#draft;
    if (sky.water(f.origin.x, f.origin.z) + 3 < f.origin.y + this.#y) return;
    const speed = Math.hypot(f.velocity.x, f.velocity.z), planing = smoothstep(this.#hump, 2.2 * this.#hump, speed);
    // Displacing, the floats push a wave; on the step they only rub.
    const rub = this.floats ? 0.02 + 0.17 * Math.min(1, (speed / this.#hump) ** 2) * (1 - 0.6 * planing) : 0.9;
    let touching = 0;
    for (const c of this.#points) {
      const p = f.point(c.x, this.#y, c.z, this.#at), depth = sky.water(p.x, p.z) - p.y, before = c.depth;
      c.depth = depth;
      if (!(depth > 0)) continue;
      touching++;
      const v = f.velocityAt(p, this.#v);
      const sink = clamp((depth - Math.max(before, -1)) / dt, -20, 20), soak = Math.min(1, depth / draft);
      const up = clamp(weight * Math.min((depth / draft) * (1 + 1.4 * planing), this.#reserve) + 0.9 * share * Math.sqrt(GRAVITY / draft) * soak * sink, 0, 6 * weight);
      this.load += up / (weight * n);
      const drag = Math.min((rub * up) / Math.max(speed, 0.5), share / dt / 4), keel = this.floats ? share * soak * (0.8 + 0.12 * speed) : 0;
      const side = v.x * f.right.x + v.z * f.right.z;
      // On the step the water carries the middle of the floats, and the nose is free to rise.
      f.point(c.x, this.#y, this.#centreZ + (c.z - this.#centreZ) * (1 - 0.8 * planing), p);
      f.push(-v.x * drag - f.right.x * side * keel, up, -v.z * drag - f.right.z * side * keel, p);
    }
    if (!touching) return;
    const wet = touching / n;
    if (this.floats) f.turn(this.#mass * 9 * wet * (-steer * 0.45 * Math.min(1, 0.35 + speed / 6) * (1 - 0.7 * planing) - f.spin.y));
    else {
      f.turn(-this.#mass * 9 * wet * f.spin.y);
      this.#reserve = Math.max(0.5, this.#reserve - 0.012 * dt);
    }
  }
}
