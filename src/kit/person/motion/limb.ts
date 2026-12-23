/** Two-bone inverse kinematics for any rest offsets, shared by the clip solver and the live corrections. */
import { qFromYZ, qMul, type Floats } from './quat.ts';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const q = new Float64Array(16);
// Cosine of the greatest bend: elbow 150 degrees, knee 157.
const FOLD = { arm: Math.cos((150 * Math.PI) / 180), leg: Math.cos((157 * Math.PI) / 180) };

/** Results of the last `solveLimb`: rotation of the hinge about +X in radians, metres the target stays out of reach. */
export const limb = { hinge: 0, miss: 0 };

/**
 * World rotation of the upper bone so that the end of the lower bone lands on the target.
 *
 * a = rest offset upper -> middle joint, b = middle -> end joint, t = target seen from the upper joint (world axes),
 * z = world direction the back (+Z) of the limb should face: against the knee, along the elbow.
 * `sign`: +1 the hinge bends forward (elbow), -1 backward (knee).
 */
export function solveLimb(
  o: Floats, oi: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number,
  tx: number, ty: number, tz: number, zx: number, zy: number, zz: number, sign: 1 | -1,
): void {
  const p = ay * by + az * bz, s = az * by - ay * bz, pq = Math.hypot(p, s);
  const la = ax * ax + ay * ay + az * az, lb = bx * bx + by * by + bz * bz, want = Math.hypot(tx, ty, tz) || 1e-6;
  const far = Math.sqrt(la + lb + 2 * (ax * bx + pq)) * 0.99995, near = Math.sqrt(la + lb + 2 * (ax * bx + pq * (sign > 0 ? FOLD.arm : FOLD.leg)));
  const d = clamp(want, near, far);
  limb.miss = Math.abs(want - d);
  const angle = Math.atan2(s, p) + sign * Math.acos(clamp(((d * d - la - lb) / 2 - ax * bx) / pq, -1, 1));
  limb.hinge = angle;
  const c = Math.cos(angle), n = Math.sin(angle);
  // The limb as a stick in the frame of the upper bone, then the turn that lays it on the target.
  qFromYZ(q, 0, -(ax + bx), -(ay + c * by - n * bz), -(az + n * by + c * bz), 0, 0, 1);
  qFromYZ(q, 4, -tx, -ty, -tz, zx, zy, zz);
  q[0] = -q[0]!;
  q[1] = -q[1]!;
  q[2] = -q[2]!;
  qMul(o, oi, q, 4, q, 0);
}
