/** Feet on real ground: stairs, kerbs, ramps, rubble. Smooths what the ground gives, `plantFeet` does the rest. */
import { ankles, pelvisDrop, plantFeet, readPose, type Ground } from './ik.ts';
import type { Pose } from './pose.ts';
import type { Rig } from './rig.ts';

/** Fills `out` with the ground at a point of the model (y over the origin, normal); false = nothing there within reach. */
export type GroundAt = (x: number, z: number, out: Ground) => boolean;

const flat = (): Ground => ({ y: 0, nx: 0, ny: 1, nz: 0 });
const foot = new Float64Array(6), probe = flat(), ahead = flat();
/** Steps higher than this are walls, benches or planters, metres: two stairs still fit. */
const HIGHEST = 0.36;

/** One instance per person. */
export class Footing {
  readonly #ground = [flat(), flat()] as const;
  #drop = 0;

  /** `weight` 0 = in the air or swimming: feet go back to the clip. */
  update(pose: Pose, rig: Rig, dt: number, ground: GroundAt, weight = 1): void {
    readPose(pose, rig);
    ankles(foot);
    for (let i = 0; i < 2; i++) {
      const g = this.#ground[i]!, x = foot[i * 3]!, z = foot[i * 3 + 2]!;
      if (!ground(x, z, probe) || Math.abs(probe.y) > HIGHEST) Object.assign(probe, REST);
      // The toes meet a step first: the foot rises before the edge. A slope alone is no step.
      const reach = 0.2 * rig.scale, slope = probe.y + (reach * probe.nz) / probe.ny;
      if (ground(x, z - reach, ahead) && ahead.y > slope + 0.03 && ahead.y < HIGHEST) probe.y = ahead.y;
      const up = 1 - Math.exp(-dt * (probe.y > g.y ? 26 : 14)), turn = 1 - Math.exp(-dt * 16);
      g.y += (probe.y - g.y) * up;
      g.nx += (probe.nx - g.nx) * turn;
      g.nz += (probe.nz - g.nz) * turn;
    }
    const [left, right] = this.#ground;
    this.#drop += (pelvisDrop(left.y, right.y) - this.#drop) * (1 - Math.exp(-dt * 10));
    plantFeet(pose, rig, left, right, this.#drop, weight);
  }
}
const REST = flat();
