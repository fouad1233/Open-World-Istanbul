import type { Vec3, Vehicle } from '@contracts';
import { GHOST_STEP, type GhostRun } from '../records.ts';

/** Twelve minutes; a longer run is not worth the space in the saved game. */
const LONGEST = (12 * 60) / GHOST_STEP;

export class GhostRecorder {
  readonly #run: number[] = [];
  #next = 0;

  tick(time: number, v: Vehicle): void {
    if (time < this.#next || this.#run.length >= LONGEST * 4) return;
    this.#next += GHOST_STEP;
    const { x, y, z } = v.position;
    this.#run.push(Math.round(x * 10), Math.round(y * 10), Math.round(z * 10), Math.round(v.yaw * 100));
  }

  get run(): GhostRun {
    return this.#run;
  }
}

export function ghostAt(run: GhostRun, time: number): { position: Vec3; yaw: number } | null {
  const f = time / GHOST_STEP, i = Math.floor(f), t = f - i, k = i * 4;
  if (k + 7 >= run.length) return null;
  const mix = (n: number): number => run[k + n]! + (run[k + 4 + n]! - run[k + n]!) * t, a = run[k + 3]! / 100, b = run[k + 7]! / 100;
  return { position: [mix(0) / 10, mix(1) / 10, mix(2) / 10], yaw: a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t };
}
