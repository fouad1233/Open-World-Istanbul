import type { RigidFrame } from './rigid-frame.ts';

const SECONDS = 1.5;

/** Counts how long an aircraft without a pilot stands still. */
export class Rest {
  #time = 0;

  /** True once it may sleep. */
  after(dt: number, idle: boolean, { velocity: v }: RigidFrame): boolean {
    this.#time = idle && v.x * v.x + v.z * v.z < 0.01 && Math.abs(v.y) < 0.25 ? this.#time + dt : 0;
    return this.#time > SECONDS;
  }
}
