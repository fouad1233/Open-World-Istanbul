/** Definition, baking and sampling of clips. */
import { stand, type Controls } from './controls.ts';
import { keepAbove } from './ik.ts';
import { createPose, lerpPose, POSE_SIZE, ROOT, type Pose } from './pose.ts';
import { soleHeights, type Rig } from './rig.ts';
import { Solver } from './solve.ts';

export type Foot = 'l' | 'r';
export interface Step { readonly foot: Foot; readonly at: number }

export interface ClipDef {
  seconds: number;
  loop: boolean;
  /** Metres per second the ground moves backwards under the reference body; absent = stays in place. */
  speed?: number;
  /** Double steps in the clip; default 1. */
  cycles?: number;
  /** Metres per second upwards (ladder). */
  climb?: number;
  /** Named moments as phases: `strike`, `release`, `grab`. */
  marks?: Readonly<Record<string, number>>;
  /** Footsteps, where the clip knows them; otherwise they are found by looking at the soles. */
  steps?: readonly Step[];
  /** Height of the seat above the model origin, metres on the reference body. Put the origin that far below the real seat. */
  seat?: number;
  /** Bodies that fall and lie: feet and hands that would sink into the ground are lifted onto it. */
  floor?: boolean;
  /** Frames per second of the table; slow clips need few. */
  fps?: number;
  /** Clip to continue with after a clip that does not loop. */
  next?: string;
  /** Sets the controls for phase u (0..1). They arrive standing at ease. */
  author(c: Controls, u: number, rig: Rig): void;
}

/** A clip baked for one rig: plain numbers, may be sent to another thread. */
export interface Clip {
  readonly id: string;
  readonly seconds: number;
  readonly loop: boolean;
  /** Metres per second and metres per cycle for this rig. */
  readonly speed: number;
  readonly stride: number;
  readonly cycles: number;
  readonly climb: number;
  readonly seat: number;
  readonly marks: Readonly<Record<string, number>>;
  readonly next: string | null;
  /** Moments a foot comes down, for footstep sounds. */
  readonly steps: readonly Step[];
  /** Number of intervals; the table has one more row, which repeats the first one in loops. */
  readonly frames: number;
  /** (frames + 1) poses. */
  readonly data: Float32Array;
}

export function bakeClip(id: string, def: ClipDef, rig: Rig): Clip {
  const { seconds, loop } = def, fps = def.fps ?? 30;
  const frames = Math.max(def.speed ? 48 * (def.cycles ?? 1) : 8, Math.ceil(seconds * fps));
  const data = new Float32Array((frames + 1) * POSE_SIZE), pose = createPose(), solver = new Solver(rig), start = stand();
  for (let f = 0; f <= frames; f++) {
    const row = f * POSE_SIZE;
    if (loop && f === frames) data.copyWithin(row, 0, POSE_SIZE);
    else {
      const c = f ? stand() : start;
      def.author(c, f / frames, rig);
      solver.solve(c, pose);
      if (def.floor) keepAbove(pose, rig);
      data.set(pose, row);
    }
    // Neighbouring rows stay in one hemisphere.
    if (f) for (let i = row; i < row + ROOT; i += 4) {
      const p = i - POSE_SIZE;
      if (data[i]! * data[p]! + data[i + 1]! * data[p + 1]! + data[i + 2]! * data[p + 2]! + data[i + 3]! * data[p + 3]! < 0) for (let k = 0; k < 4; k++) data[i + k] = -data[i + k]!;
    }
  }
  const speed = (def.speed ?? 0) * rig.scale;
  const clip: Clip = { id, seconds, loop, speed, stride: speed * seconds, cycles: def.cycles ?? 1, climb: (def.climb ?? 0) * rig.scale, seat: (def.seat ?? 0) * rig.scale, marks: def.marks ?? {}, next: def.next ?? null, steps: [], frames, data };
  return { ...clip, steps: def.steps ?? findSteps(clip, rig) };
}

/** Pose at phase u; loops wrap, other clips stop at their ends. */
export function sampleClip(out: Pose, clip: Clip, u: number): void {
  const { frames, data } = clip;
  if (clip.loop) u -= Math.floor(u);
  else u = u < 0 ? 0 : u > 1 ? 1 : u;
  const f = u * frames, i = f >= frames ? frames - 1 : f | 0;
  lerpPose(out, data, i * POSE_SIZE, data, (i + 1) * POSE_SIZE, f - i);
}

/** A step = a sole that was up in the air comes down to the ground. */
function findSteps(clip: Clip, rig: Rig): Step[] {
  const steps: Step[] = [], pose = createPose(), h = { l: 0, r: 0 }, n = clip.frames * 2, up = 0.022 * rig.scale, down = 0.008 * rig.scale;
  const armed = { l: false, r: false };
  for (let i = clip.loop ? -n : 0; i <= n; i++) {
    sampleClip(pose, clip, i / n);
    soleHeights(h, pose, rig);
    for (const foot of ['l', 'r'] as const) {
      if (h[foot] > up) armed[foot] = true;
      else if (h[foot] < down && armed[foot]) {
        armed[foot] = false;
        const at = i / n;
        if (i >= 0 && !steps.some((s) => s.foot === foot && Math.abs(s.at - (at % 1)) < 0.01)) steps.push({ foot, at: at >= 1 && clip.loop ? at - 1 : at });
      }
    }
  }
  return steps.sort((a, b) => a.at - b.at);
}
