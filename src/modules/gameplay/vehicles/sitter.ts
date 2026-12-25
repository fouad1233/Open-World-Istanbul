/** Bends one figure into its seat and lets it lean with the vehicle: the layer on its pose while somebody close by can see it. */
import type { CharacterHandle } from '@contracts';
import type { PoseFrame } from '@contracts/ext/characters.ts';
import { leanWith, sitInto } from '@kit/person/motion/clips/seated.ts';
import type { Rig } from '@kit/person/motion/index.ts';
import type { Posture } from './posture.ts';
import type { Quat } from './quat.ts';

/** Seconds from the pose of the clip into the pose of this seat. */
const SETTLE = 0.4;

export class Sitter {
  readonly posture: Posture | null;
  readonly #handle: CharacterHandle;
  /** Turn of the vehicle without its heading. */
  readonly #lean = new Float64Array([0, 0, 0, 1]);
  #weight = 0;
  /** Frames since the figure asked for its pose; far away it only plays its clip. */
  #asleep = 9;

  constructor(handle: CharacterHandle, posture: Posture | null) {
    this.#handle = handle;
    this.posture = posture;
    handle.adjust?.(this.#layer);
  }

  /** Once per frame. True = it has a skeleton of its own and leans with the vehicle. */
  awake(): boolean {
    return this.#asleep++ < 3;
  }

  /** Metres the figure is moved down now, because the clip alone does not fit under the roof. */
  get drop(): number {
    return this.posture ? this.posture.drop * (this.#asleep < 4 ? 1 - this.#weight : 1) : 0;
  }

  lean(q: Quat, yaw: number): void {
    const c = Math.cos(yaw / 2), s = -Math.sin(yaw / 2), l = this.#lean;
    l[0] = c * q.x + s * q.z;
    l[1] = c * q.y + s * q.w;
    l[2] = c * q.z - s * q.x;
    l[3] = c * q.w - s * q.y;
  }

  readonly #layer = (pose: Float32Array, rig: unknown, { dt, scale, lift }: PoseFrame): void => {
    this.#asleep = 0;
    this.#weight = Math.min(1, this.#weight + dt / SETTLE);
    const w = this.#weight;
    if (this.posture) sitInto(pose, rig as Rig, this.posture, scale, lift, w * w * (3 - 2 * w));
    leanWith(pose, rig as Rig, this.#lean, scale, lift);
  };

  release(): void {
    this.#handle.adjust?.(null);
  }
}
