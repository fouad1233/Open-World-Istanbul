/** Clips from key poses: a short table of moments, each saying only what changes. */
import { apply, copyControls, FIELDS, readField, stand, writeField, type Controls, type Group, type Patch } from './controls.ts';
import { hermite, monotoneSlopes } from './curves.ts';

export type Key = readonly [seconds: number, change: Patch];

export interface KeyedOptions {
  /** The curve runs from the last key back into the first one; the clip then lasts `seconds`. */
  loop?: boolean;
  /** Pose the first key starts from; default: standing at ease. */
  base?: Patch;
  /** Seconds a part comes later than the hips: heads and hands that arrive late make a movement soft. */
  lag?: Partial<Record<'spine' | 'head' | 'arms' | 'hands', number>>;
}

const HAND_FIELDS = new Set(['bend', 'cock', 'curl', 'thumb', 'px', 'py', 'pz', 'nx', 'ny', 'nz']);

const PLACE = ['x', 'y', 'z', 'onHips', 'onChest', 'onHead', 'onThigh', 'ex', 'ey', 'ez'] as const;
const DIRECTION = ['px', 'py', 'pz', 'nx', 'ny', 'nz'] as const;
const GROUND = ['x', 'y', 'z', 'pitch', 'yaw', 'tilt', 'kneeOut', 'kneeUp'] as const;

/** A limb that is still free goes straight for its first target: until then the target is the coming one, not a default. */
function aimAhead(poses: readonly Controls[]): void {
  const pull = (group: Group, gate: string, fields: readonly string[]): void => {
    const first = poses.findIndex((p) => readField(p, [group, gate]) > 0);
    for (let i = 0; i < first; i++) for (const f of fields) writeField(poses[i]!, [group, f], readField(poses[first]!, [group, f]));
  };
  for (const arm of ['armL', 'armR'] as const) {
    pull(arm, 'ik', PLACE);
    pull(arm, 'hold', DIRECTION);
  }
  for (const leg of ['legL', 'legR'] as const) pull(leg, 'ik', GROUND);
}

/** Author function that runs through the keys. Values that a key leaves out stay as they were. */
export function keyed(seconds: number, keys: readonly Key[], options: KeyedOptions = {}): (c: Controls, u: number) => void {
  const { loop = false, base, lag = {} } = options;
  const times = keys.map(([t]) => t);
  const poses: Controls[] = [];
  let last = base ? apply(stand(), base) : stand();
  for (const [, change] of keys) {
    last = apply(copyControls(last), change);
    poses.push(last);
  }
  aimAhead(poses);
  const lagOf = (group: Group, field: string): number => {
    if (group === 'spine') return lag.spine ?? 0;
    if (group === 'head') return lag.head ?? 0;
    if (group === 'armL' || group === 'armR') return HAND_FIELDS.has(field) ? (lag.hands ?? lag.arms ?? 0) : (lag.arms ?? 0);
    return 0;
  };
  // Only fields that move get a curve.
  const curves: Array<{ path: (typeof FIELDS)[number]; values: Float64Array; slopes: Float64Array; lag: number }> = [];
  for (const path of FIELDS) {
    const values = Float64Array.from(poses, (p) => readField(p, path));
    if (values.every((v) => v === values[0])) continue;
    const slopes = new Float64Array(values.length);
    monotoneSlopes(times, values, loop ? seconds : 0, slopes);
    curves.push({ path, values, slopes, lag: lagOf(...path) });
  }
  const n = times.length;
  return (c, u) => {
    copyControls(poses[0]!, c);
    for (const { path, values, slopes, lag: late } of curves) {
      let t = u * seconds - late;
      if (loop) t = times[0]! + ((((t - times[0]!) % seconds) + seconds) % seconds);
      let i = n - 1;
      while (i > 0 && t < times[i]!) i--;
      let v: number;
      if (!loop && (i === n - 1 || t <= times[0]!)) v = values[t <= times[0]! ? 0 : n - 1]!;
      else {
        const j = (i + 1) % n, span = (j ? times[j]! : times[0]! + seconds) - times[i]!;
        v = hermite((t - times[i]!) / span, values[i]!, slopes[i]! * span, values[j]!, slopes[j]! * span);
      }
      writeField(c, path, v);
    }
  };
}
