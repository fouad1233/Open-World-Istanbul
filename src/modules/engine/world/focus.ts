import type { Point3 } from '@contracts';
import type { Focus } from './rings.ts';

/** Faster than any aircraft in the game: such a step was a teleport. */
const TELEPORT_SPEED = 700;

/** Follows the focus point and estimates its speed. */
export class FocusTracker implements Focus {
  x = 0;
  y = 0;
  z = 0;
  altitude = 0;
  vx = 0;
  vz = 0;
  source: () => Readonly<Point3>;
  readonly #ground: (x: number, z: number) => number;

  constructor(source: () => Readonly<Point3>, ground: (x: number, z: number) => number) {
    this.source = source;
    this.#ground = ground;
  }

  update(dt: number): void {
    const { x, y, z } = this.source();
    if (!Number.isFinite(x + y + z)) return;
    const dx = x - this.x, dz = z - this.z;
    if (dt > 0) {
      if (Math.hypot(dx, dz) > Math.max(20, TELEPORT_SPEED * dt)) this.vx = this.vz = 0;
      else {
        const k = 1 - Math.exp(-dt * 3);
        this.vx += (dx / dt - this.vx) * k;
        this.vz += (dz / dt - this.vz) * k;
      }
    }
    this.x = x;
    this.y = y;
    this.z = z;
    this.altitude = Math.max(0, y - Math.max(0, this.#ground(x, z)));
  }
}
