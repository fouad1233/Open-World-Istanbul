/** Somebody close by: a skeleton of their own with soft changes, gaze, aim, lean and feet on real ground. */
import { Animator, aimTorso, Footing, Gaze, lean, type ClipId, type Ground } from '@kit/person/motion/index.ts';
import type { PoseFrame } from '@contracts/ext/characters.ts';
import type { Act, Steps } from './acts.ts';
import type { BodyClass } from './body-class.ts';
import { maskOf } from './clip-rows.ts';
import { ROW } from './format.ts';

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

/** Ground under a point of the model, metres over the origin; false = unknown. */
export type GroundUnder = (x: number, z: number) => number;

/** See `CharacterHandle.adjust`. */
export type PoseLayer = (pose: Float32Array, rig: unknown, frame: PoseFrame) => void;

export class LiveBody {
  /** Line in the texture of live people. */
  readonly line: number;
  readonly body: BodyClass;
  readonly animator: Animator;
  readonly #gaze = new Gaze();
  readonly #footing = new Footing();
  readonly #out: Float32Array;
  readonly #target = { x: 0, y: 0, z: 0 };
  /** Size and lift are written by the person, the rest here. */
  readonly frame: PoseFrame = { dt: 0, scale: 1, lift: 0, ground: null };
  #speed = 0;
  #side = 0;
  #aim = 0;
  #aimYaw = 0;
  #aimPitch = 0;
  #planted = 0;
  readonly #ground: { under: GroundUnder | null; exact: boolean } = { under: null, exact: false };

  constructor(line: number, body: BodyClass, steps: Steps, out: Float32Array) {
    this.line = line;
    this.body = body;
    this.#out = out;
    this.animator = new Animator(body.library, body.rig, steps);
  }

  /** `from` = phase to go on at when somebody comes out of the crowd. */
  act(act: Act, fade: number | undefined, from?: number): void {
    const { animator } = this;
    if (act.gait) {
      if (from !== undefined) {
        animator.stride.phase = from;
        animator.stride.speed = this.#speed = act.ground;
      }
      animator.release(fade ?? 0.25);
    } else animator.play(act.clip, { rate: act.rate, once: act.once || undefined, hold: act.hold, fade, from });
  }

  upper(clip: ClipId | null, once: boolean, fade: number | undefined, from?: number): void {
    if (clip) this.animator.playUpper(clip, { mask: maskOf(clip), once: once || undefined, fade, from });
    else this.animator.releaseUpper(fade);
  }

  /** `turn` = radians per second to the left; `look` in model space of the scaled figure. */
  update(dt: number, act: Act, turn: number, look: { x: number; y: number; z: number } | null, aims: boolean, ground: GroundUnder | null, exact: boolean, layer: PoseLayer | null = null): void {
    const { animator, body: { rig } } = this, { pose } = animator, soft = 1 - Math.exp(-14 * dt);
    this.#speed += ((act.gait ? act.ground : 0) - this.#speed) * soft;
    animator.stride.speed = Math.abs(this.#speed) < 0.03 ? 0 : this.#speed;
    animator.update(dt);
    // Into the curve, as much as speed and turn ask for.
    this.#side += (clamp((this.#speed * turn) / 9.81, -0.24, 0.24) * 0.8 - this.#side) * (1 - Math.exp(-6 * dt));
    if (act.gait) lean(pose, rig, this.#side, 0);

    this.#aim = clamp(this.#aim + (aims && look ? dt : -dt) * 6, 0, 1);
    if (look) {
      const eye = rig.joints[4 * 3 + 1]! * 0.95, yaw = Math.atan2(-look.x, -look.z), pitch = Math.atan2(look.y - eye, Math.hypot(look.x, look.z));
      this.#aimYaw = yaw;
      this.#aimPitch = pitch;
    }
    if (this.#aim > 0) aimTorso(pose, rig, this.#aimYaw, this.#aimPitch, this.#aim);
    this.#gaze.target = look && !aims ? Object.assign(this.#target, look) : null;
    this.#gaze.update(pose, rig, dt);

    // Feet follow the ground only where the clip stands on it.
    this.#planted = clamp(this.#planted + (ground && act.gait && !animator.playing ? dt : -dt) * 5, 0, 1);
    if (ground && this.#planted > 0) {
      this.#ground.under = ground;
      this.#ground.exact = exact;
      this.#footing.update(pose, rig, dt, this.#probe, this.#planted);
    }
    if (layer) {
      this.frame.dt = dt;
      this.frame.ground = ground;
      layer(pose, rig, this.frame);
    }
    this.body.writeRow(this.#out, this.line * ROW, pose);
  }

  readonly #probe = (x: number, z: number, out: Ground): boolean => {
    const { under, exact } = this.#ground, y = under!(x, z);
    if (!Number.isFinite(y)) return false;
    out.y = y;
    out.nx = out.nz = 0;
    out.ny = 1;
    if (exact) {
      const e = 0.12, nx = (y - under!(x + e, z)) / e, nz = (y - under!(x, z + e)) / e;
      // A kerb is an edge, not a slope.
      if (Math.abs(nx) < 0.7 && Math.abs(nz) < 0.7) {
        const l = Math.hypot(nx, 1, nz);
        out.nx = nx / l;
        out.ny = 1 / l;
        out.nz = nz / l;
      }
    }
    return true;
  };
}
