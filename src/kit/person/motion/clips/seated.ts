/**
 * Fits the clips `sit-drive` and `sit-ride` (or somebody standing) into a real cabin: a layer on the finished pose.
 * The clip brings life, breath and glances; this brings the backrest, the pedals, the wheel and the lean of the vehicle.
 */
import { moveFoot, reachHand, readPose } from '../ik.ts';
import { ROOT, type Pose } from '../pose.ts';
import { qBetween, qLocal, qMul, qRotate, qSet } from '../quat.ts';
import { B, solveSkeleton, type Rig } from '../rig.ts';
import type { V3 } from '../controls.ts';

/** Angles in radians, distances in metres of the world. Positions are seen from the origin of the figure, before it leans with the vehicle. */
export interface Seating {
  /** Backrest further back than in the clip, back bent forward again, face down. */
  recline: number; bend: number; nod: number;
  /** Deeper in the seat, further to the front. */
  sink: number; slide: number;
  /** Place of both ankles (height, z); null = where the clip has them. */
  feet: readonly [y: number, z: number] | null;
  /** Rim of the steering wheel; null = the hands stay where the clip has them (`grip`) or lie on the thighs. */
  wheel: { readonly at: V3; readonly up: V3; readonly radius: number } | null;
  grip: boolean;
  /** 0..1 how close to the body the left and the right elbow stay. */
  tuck: readonly [left: number, right: number];
  /** Metres to the right, and both feet further apart. */
  aside: number; splay: number;
  /** Helicopter: right hand on the stick between the knees, left hand on the lever beside the seat. */
  stick: boolean;
}

/** Hands of a helicopter pilot over the floor of the figure, metres: left, right. */
const LEVERS = { l: [-0.25, 0.34, -0.28], r: [0, 0.47, -0.41] } as const;

const q = new Float64Array(12), P = new Float64Array(26 * 3), W = new Float64Array(26 * 4), v = new Float64Array(3), back = new Float64Array(4), axis = new Float64Array(3), palm = new Float64Array(3);
/** Hands at ten to two, a little lower. */
const CLOCK = 0.35;
const SIDES = ['l', 'r'] as const;

/** Turn about the own x axis of a bone, or about that of its parent. Positive = backwards. */
function bow(pose: Pose, bone: number, angle: number, parent = false): void {
  qSet(q, 0, Math.sin(angle / 2), 0, 0, Math.cos(angle / 2));
  if (parent) qMul(q, 4, q, 0, pose, bone * 4);
  else qMul(q, 4, pose, bone * 4, q, 0);
  for (let i = 0; i < 4; i++) pose[bone * 4 + i] = q[4 + i]!;
}

/** Trunk and head only: what decides about the free height. */
export function bendBack(pose: Pose, s: Pick<Seating, 'recline' | 'bend' | 'nod'>, weight = 1): void {
  bow(pose, B.hips, s.recline * weight, true);
  bow(pose, B.spine, (-s.bend / 2) * weight);
  bow(pose, B.chest, (-s.bend / 2) * weight);
  // The eyes stay on the road.
  const face = (-(s.recline - s.bend) * 0.85 - s.nod) * weight;
  bow(pose, B.neck, face * 0.45);
  bow(pose, B.head, face * 0.55);
}

/** `scale` = size of the person / size of the body, `lift` = metres the figure is moved up; both as in `PoseFrame`. */
export function sitInto(pose: Pose, rig: Rig, s: Seating, scale: number, lift: number, weight = 1): void {
  solveSkeleton(pose, rig, P, W);
  bendBack(pose, s, weight);
  pose[ROOT + 1] = pose[ROOT + 1]! - (s.sink * weight) / scale;
  pose[ROOT + 2] = pose[ROOT + 2]! - (s.slide * weight) / scale;
  pose[ROOT] = pose[ROOT]! + (s.aside * weight) / scale;
  readPose(pose, rig);
  // The feet do not lean back with the trunk.
  const now = after(pose, rig), up = (y: number): number => (y - lift) / scale;
  qSet(back, 0, Math.sin((-s.recline * weight) / 2), 0, 0, Math.cos((s.recline * weight) / 2));
  for (const side of SIDES) {
    const i = B[`foot.${side}`] * 3, y = s.feet ? P[i + 1]! + (up(s.feet[0]) - P[i + 1]!) * weight : P[i + 1]!, z = s.feet ? P[i + 2]! + (s.feet[1] / scale - P[i + 2]!) * weight : P[i + 2]!;
    moveFoot(pose, rig, side, P[i]! - now[i]! + ((s.aside + (side === 'l' ? -s.splay : s.splay)) * weight) / scale, y - now[i + 1]!, z - now[i + 2]!, back);
  }
  if (s.tuck[0] || s.tuck[1]) {
    tuckIn(pose, rig, s.tuck, weight);
    readPose(pose, rig);
  }
  for (const side of SIDES) {
    const k = side === 'l' ? -1 : 1, { wheel } = s;
    if (wheel) {
      const c = Math.cos(CLOCK), n = Math.sin(CLOCK), r = wheel.radius, { at, up: u } = wheel;
      axis[0] = -k * n; axis[1] = u[1] * c; axis[2] = u[2] * c;
      palm[0] = -k * c; palm[1] = -u[1] * n - 0.1; palm[2] = -u[2] * n - 0.25;
      reachHand(pose, rig, side, (at[0] + k * c * r + u[0] * n * r) / scale, up(at[1] + u[1] * n * r), (at[2] + u[2] * n * r) / scale, weight, axis, palm);
    } else if (s.stick) {
      const [x, y, z] = LEVERS[side];
      reachHand(pose, rig, side, (x + s.aside) / scale, up(y), z / scale, weight);
    } else if (s.grip) {
      // Where the clip holds the wheel there is a stick or a yoke.
      const h = B[`hand.${side}`] * 3;
      hold(rig, h / 3, k);
      reachHand(pose, rig, side, P[h]! + v[0]!, P[h + 1]! + v[1]! - (s.sink * weight) / scale, P[h + 2]! + v[2]!, weight);
    } else if (s.feet) {
      const legs = after(pose, rig), t = B[`thigh.${side}`] * 3, n = B[`shin.${side}`] * 3, along = 0.62;
      reachHand(pose, rig, side, legs[t]! + (legs[n]! - legs[t]!) * along - k * 0.01, legs[t + 1]! + (legs[n + 1]! - legs[t + 1]!) * along + 0.085 * rig.scale, legs[t + 2]! + (legs[n + 2]! - legs[t + 2]!) * along, weight);
    }
  }
}

/** Turns the elbows down beside the ribs; the hands follow later. */
function tuckIn(pose: Pose, rig: Rig, tuck: Seating['tuck'], weight: number): void {
  after(pose, rig);
  for (const i of [0, 1] as const) {
    const arm = B[`upperarm.${SIDES[i]}`] * 4, t = 1 - tuck[i] * weight;
    qRotate(v, 0, R, arm, 0, 0, 1);
    const x = v[0]! * t, y = v[1]!, z = v[2]! + (1 - t) * 0.3, n = 1 / Math.hypot(x, y, z);
    qBetween(q, 0, v[0]!, v[1]!, v[2]!, x * n, y * n, z * n);
    qMul(q, 4, q, 0, R, arm);
    qLocal(pose, arm, R, arm - 4, q, 4);
  }
}

const Q = new Float64Array(26 * 3), R = new Float64Array(26 * 4);
function after(pose: Pose, rig: Rig): Float64Array {
  solveSkeleton(pose, rig, Q, R);
  return Q;
}

/** From the wrist to the middle of the fist, in the clip. */
function hold(rig: Rig, hand: number, side: number): void {
  qRotate(v, 0, W, hand * 4, -side * 0.026 * rig.scale, -0.082 * rig.scale, -0.006 * rig.scale);
}

/** The whole figure leans about its origin: `turn` = x, y, z, w, relative to its own heading. */
export function leanWith(pose: Pose, rig: Rig, turn: ArrayLike<number>, scale: number, lift: number): void {
  qSet(q, 0, turn[0]!, turn[1]!, turn[2]!, turn[3]!);
  qMul(q, 4, q, 0, pose, 0);
  for (let i = 0; i < 4; i++) pose[i] = q[4 + i]!;
  const high = lift / scale;
  qRotate(v, 0, q, 0, rig.rest[0]! + pose[ROOT]!, rig.rest[1]! + pose[ROOT + 1]! + high, rig.rest[2]! + pose[ROOT + 2]!);
  pose[ROOT] = v[0]! - rig.rest[0]!;
  pose[ROOT + 1] = v[1]! - high - rig.rest[1]!;
  pose[ROOT + 2] = v[2]! - rig.rest[2]!;
}
