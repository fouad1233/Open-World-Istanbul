/** Live corrections on a finished pose: feet on stairs and slopes, hands on wheels and railings. No allocations. */
import { limb, solveLimb } from './limb.ts';
import { ROOT, type Pose } from './pose.ts';
import { qAxis, qBetween, qFromMatrix, qLocal, qMul, qRotate, qSet, qSlerp } from './quat.ts';
import { B, GRIP, solveSkeleton, type Rig } from './rig.ts';
import type { Foot } from './clip.ts';

const P = new Float64Array(26 * 3), W = new Float64Array(26 * 4), q = new Float64Array(4 * 6), v = new Float64Array(3 * 3);

/** Skeleton of the last `readPose`; the corrections below work on it. */
export function readPose(pose: Pose, rig: Rig, count?: number): void {
  solveSkeleton(pose, rig, P, W, count);
}

/**
 * Moves one ankle by (dx, dy, dz) metres in model space; foot and knee keep their directions. Call `readPose` first.
 * `tilt` = extra world rotation of the foot (4 numbers at `ti`), for slopes.
 */
export function moveFoot(pose: Pose, rig: Rig, side: Foot, dx: number, dy: number, dz: number, tilt?: Float64Array, ti = 0): void {
  const thigh = side === 'l' ? B['thigh.l'] : B['thigh.r'], shin = thigh + 1, foot = thigh + 2, R = rig.rest, s = shin * 3, f = foot * 3, t = thigh * 3;
  // World rotation the foot shall keep.
  if (tilt) qMul(q, 0, tilt, ti, W, foot * 4);
  else for (let i = 0; i < 4; i++) q[i] = W[foot * 4 + i]!;
  // The back of the thigh stays the back.
  qRotate(v, 0, W, thigh * 4, 0, 0, 1);
  solveLimb(
    W, thigh * 4, R[s]!, R[s + 1]!, R[s + 2]!, R[f]!, R[f + 1]!, R[f + 2]!,
    P[f]! + dx - P[t]!, P[f + 1]! + dy - P[t + 1]!, P[f + 2]! + dz - P[t + 2]!, v[0]!, v[1]!, v[2]!, -1,
  );
  qLocal(pose, thigh * 4, W, 0, W, thigh * 4);
  qSet(pose, shin * 4, Math.sin(limb.hinge / 2), 0, 0, Math.cos(limb.hinge / 2));
  qMul(W, shin * 4, W, thigh * 4, pose, shin * 4);
  for (let i = 0; i < 4; i++) W[foot * 4 + i] = q[i]!;
  qLocal(pose, foot * 4, W, shin * 4, q, 0);
}
