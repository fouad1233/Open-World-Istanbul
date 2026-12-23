/** Quality of clips in numbers, for tests and for `dev/samples/motion-measure.ts`. */
import { sampleClip, type Clip, type ClipDef } from './clip.ts';
import { stand } from './controls.ts';
import { checkLimits } from './limits.ts';
import { createPose, ROOT, type Pose } from './pose.ts';
import { DEG, qAngle, qRotate } from './quat.ts';
import { B, solveSkeleton, type Rig } from './rig.ts';
import { Solver } from './solve.ts';

const P = new Float64Array(26 * 3), W = new Float64Array(26 * 4), v = new Float64Array(3);

/** Heel, ball and toe tip of a sole in model space: 3 x (x, y, z). */
export function solePoints(out: Float64Array, pose: Pose, rig: Rig, side: 'l' | 'r'): void {
  solveSkeleton(pose, rig, P, W);
  const foot = B[`foot.${side}`], toes = foot + 1, { heel, ankle, ball, tip } = rig.sole;
  const put = (i: number, bone: number, y: number, z: number): void => {
    qRotate(v, 0, W, bone * 4, 0, y, z);
    for (let k = 0; k < 3; k++) out[i * 3 + k] = v[k]! + P[bone * 3 + k]!;
  };
  put(0, foot, -ankle, heel);
  put(1, toes, -ball, 0);
  put(2, toes, -ball, -tip);
}

/**
 * Metres the loaded point of a foot travels over the ground in one stance, the worse foot. Follows the lowest of heel,
 * ball and tip from sample to sample while it is less than half a millimetre above the ground.
 */
export function footSlide(clip: Clip, rig: Rig, samples = 400): number {
  const pose = createPose(), now = new Float64Array(9), before = new Float64Array(9), step = clip.stride / samples;
  let worst = 0;
  for (const side of ['l', 'r'] as const) {
    let stance = 0, down = false;
    // Two rounds: a stance may begin before the end of the clip.
    for (let i = 0; i <= samples * 2; i++) {
      sampleClip(pose, clip, i / samples);
      solePoints(now, pose, rig, side);
      if (i) {
        let low = 0;
        for (let p = 1; p < 3; p++) if (now[p * 3 + 1]! < now[low * 3 + 1]!) low = p;
        const y = now[low * 3 + 1]!;
        const touches = y < 0.0005;
        if (!touches || !down) stance = 0;
        // Everything on the ground moves back by `step`.
        else stance += Math.hypot(now[low * 3]! - before[low * 3]!, now[low * 3 + 2]! - before[low * 3 + 2]! - step);
        down = touches;
        worst = Math.max(worst, stance);
      }
      before.set(now);
    }
  }
  return worst;
}

/** Degrees between the author's pose at phase 1 and at phase 0: the jump a loop would show. Root offset counts 1 cm as 1 degree. */
export function closure(def: ClipDef, rig: Rig): number {
  const solver = new Solver(rig), a = createPose(), b = createPose(), first = stand(), last = stand();
  def.author(first, 0, rig);
  solver.solve(first, a);
  def.author(last, 1 - 1e-6, rig);
  solver.solve(last, b);
  let worst = 0;
  for (let i = 0; i < ROOT; i += 4) worst = Math.max(worst, qAngle(a, i, b, i) / DEG);
  for (let i = ROOT; i < ROOT + 3; i++) worst = Math.max(worst, Math.abs(a[i]! - b[i]!) * 100);
  return worst;
}

/** Largest distance between a hand or foot and the place the author wanted. */
export function targetMiss(def: ClipDef, rig: Rig): { cm: number; at: number; what: string } {
  const solver = new Solver(rig), pose = createPose(), worst = { cm: 0, at: 0, what: '' };
  for (let i = 0; i <= 100; i++) {
    const c = stand();
    def.author(c, i / 100, rig);
    solver.solve(c, pose);
    ['armL', 'armR', 'legL', 'legR'].forEach((what, k) => {
      const cm = solver.miss[k]! * 100;
      if (cm > worst.cm) Object.assign(worst, { cm, at: i / 100, what });
    });
  }
  return worst;
}

/** Thickness of the reference body around joints that may touch the ground. */
const FLESH = { hips: 0.09, chest: 0.1, head: 0.05, 'forearm.l': 0.035, 'forearm.r': 0.035, 'hand.l': 0.02, 'hand.r': 0.02, 'shin.l': 0.045, 'shin.r': 0.045 } as const;

/** Deepest point of soles and body: height over the ground in centimetres, negative = sunk in. */
export function lowest(clip: Clip, rig: Rig): { cm: number; at: number; what: string } {
  const pose = createPose(), points = new Float64Array(9), worst = { cm: Infinity, at: 0, what: '' };
  const see = (height: number, at: number, what: string): void => {
    if (height * 100 < worst.cm) Object.assign(worst, { cm: height * 100, at, what });
  };
  for (let i = 0; i <= 200; i++) {
    sampleClip(pose, clip, i / 200);
    for (const side of ['l', 'r'] as const) {
      solePoints(points, pose, rig, side);
      see(Math.min(points[1]!, points[4]!, points[7]!), i / 200, `sole.${side}`);
    }
    for (const [bone, radius] of Object.entries(FLESH)) see(P[B[bone as keyof typeof FLESH] * 3 + 1]! - radius * rig.scale, i / 200, bone);
  }
  return worst;
}

/** Fastest turn of any joint, degrees in a sixtieth of a second: finds hands and knees that flip over. */
export function fastest(clip: Clip): number {
  const a = createPose(), b = createPose(), n = Math.round(clip.seconds * 60);
  let worst = 0;
  for (let f = 0; f < n; f++) {
    sampleClip(a, clip, f / n);
    // Just before the end: a loop would show its first frame.
    sampleClip(b, clip, (f + 1) / n - 1e-9);
    for (let i = 0; i < ROOT; i += 4) worst = Math.max(worst, qAngle(a, i, b, i) / DEG);
  }
  return worst;
}

/** Joints more than `tolerance` degrees outside their range, one line; empty = none. */
export function limitsOf(clip: Clip, tolerance = 0.05): string {
  const pose = createPose(), worst = new Map<string, { excess: number; degrees: number; at: number }>();
  for (let i = 0; i <= 100; i++) {
    sampleClip(pose, clip, i / 100);
    checkLimits(pose, (bone, what, degrees, excess) => {
      const key = `${bone} ${what}`;
      if (excess > (worst.get(key)?.excess ?? tolerance)) worst.set(key, { excess, degrees, at: i / 100 });
    });
  }
  return [...worst].map(([key, w]) => `${key} ${w.degrees.toFixed(0)} (+${w.excess.toFixed(1)}) at ${w.at.toFixed(2)}`).join(', ');
}
