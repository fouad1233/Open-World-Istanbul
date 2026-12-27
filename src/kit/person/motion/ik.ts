/** Live corrections on a finished pose: feet on stairs and slopes, hands on wheels and railings. No allocations. */
import type { Foot } from './clip.ts';
import { wristAngles } from './limits.ts';
import { limb, solveLimb } from './limb.ts';
import { ROOT, type Pose } from './pose.ts';
import { qAxis, qBetween, qFromMatrix, qLocal, qMul, qRotate, qSet, qSlerp, qTrunk, type Floats } from './quat.ts';
import { B, GRIP, solveSkeleton, type Rig } from './rig.ts';

const P = new Float64Array(26 * 3), W = new Float64Array(26 * 4), q = new Float64Array(4 * 5), v = new Float64Array(3 * 3);
const SIDES = ['l', 'r'] as const;
const tilt = new Float64Array(4);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

/** Skeleton of the last `readPose`; the corrections below work on it. */
export function readPose(pose: Pose, rig: Rig): void {
  solveSkeleton(pose, rig, P, W);
}

/** Two bones and the end bone after them: the end joint moves by (dx, dy, dz) and gets the world rotation in q[0..3]. False = a wrist could not turn that far. */
function moveLimb(pose: Pose, rig: Rig, upper: number, dx: number, dy: number, dz: number, sign: 1 | -1): boolean {
  const lower = upper + 1, end = upper + 2, R = rig.rest, s = lower * 3, f = end * 3, t = upper * 3, parent = sign < 0 ? 0 : upper - 1;
  // The back of the thigh stays the back; the elbow keeps its side.
  qRotate(v, 0, W, upper * 4, 0, 0, 1);
  solveLimb(
    W, upper * 4, R[s]!, R[s + 1]!, R[s + 2]!, R[f]!, R[f + 1]!, R[f + 2]!,
    P[f]! + dx - P[t]!, P[f + 1]! + dy - P[t + 1]!, P[f + 2]! + dz - P[t + 2]!, v[0]!, v[1]!, v[2]!, sign,
  );
  qLocal(pose, upper * 4, W, parent * 4, W, upper * 4);
  qSet(q, 4, Math.sin(limb.hinge / 2), 0, 0, Math.cos(limb.hinge / 2));
  qMul(W, lower * 4, W, upper * 4, q, 4);
  let free = true;
  if (sign > 0) {
    // The forearm does half of the turn about itself; the wrist stays inside its range.
    const n = -1 / Math.hypot(R[f]!, R[f + 1]!, R[f + 2]!);
    qLocal(q, 8, W, lower * 4, q, 0);
    free = wristAngles(v, q, 8, upper === B['upperarm.r'] ? 1 : -1);
    qAxis(q, 8, R[f]! * n, R[f + 1]! * n, R[f + 2]! * n, v[0]! / 2);
    qTrunk(q, 12, v[0]! / 2, v[1]!, v[2]!);
    qMul(q, 16, q, 4, q, 8);
    qSet(q, 4, q[16]!, q[17]!, q[18]!, q[19]!);
    qMul(W, lower * 4, W, upper * 4, q, 4);
    qMul(q, 0, W, lower * 4, q, 12);
  }
  for (let i = 0; i < 4; i++) {
    pose[lower * 4 + i] = q[4 + i]!;
    W[end * 4 + i] = q[i]!;
  }
  qLocal(pose, end * 4, W, lower * 4, q, 0);
  qRotate(v, 0, W, upper * 4, R[s]!, R[s + 1]!, R[s + 2]!);
  qRotate(v, 3, W, lower * 4, R[f]!, R[f + 1]!, R[f + 2]!);
  for (let i = 0; i < 3; i++) {
    P[s + i] = P[t + i]! + v[i]!;
    P[f + i] = P[s + i]! + v[3 + i]!;
  }
  return free;
}

/**
 * Moves one ankle by (dx, dy, dz) metres in model space; foot and knee keep their directions. Call `readPose` first.
 * `tilt` = extra world rotation of the foot, for slopes.
 */
export function moveFoot(pose: Pose, rig: Rig, side: Foot, dx: number, dy: number, dz: number, tilt?: Float64Array): void {
  const thigh = side === 'l' ? B['thigh.l'] : B['thigh.r'], foot = thigh + 2;
  if (tilt) qMul(q, 0, tilt, 0, W, foot * 4);
  else for (let i = 0; i < 4; i++) q[i] = W[foot * 4 + i]!;
  moveLimb(pose, rig, thigh, dx, dy, dz, -1);
}

function raise(pose: Pose, height: number): void {
  pose[ROOT + 1] = pose[ROOT + 1]! + height;
  for (let i = 1; i < P.length; i += 3) P[i] = P[i]! + height;
}

/** Moves one wrist; the hand keeps its direction. Call `readPose` first. */
export function moveHand(pose: Pose, rig: Rig, side: Foot, dx: number, dy: number, dz: number): void {
  const upper = side === 'l' ? B['upperarm.l'] : B['upperarm.r'];
  for (let i = 0; i < 4; i++) q[i] = W[(upper + 2) * 4 + i]!;
  moveLimb(pose, rig, upper, dx, dy, dz, 1);
}

/** Ground under one foot, model space: height over the origin and the normal. */
export interface Ground { y: number; nx: number; ny: number; nz: number }

/** Where the ankles are, model space: the points to ask the ground for. Call `readPose` first. */
export function ankles(out: Floats): void {
  for (let i = 0; i < 3; i++) {
    out[i] = P[B['foot.l'] * 3 + i]!;
    out[3 + i] = P[B['foot.r'] * 3 + i]!;
  }
}

/** Steepest ground a foot follows, as the sine: 32 degrees. */
const STEEP = 0.53;

/**
 * Stairs, kerbs and slopes: a pose made for flat ground at y = 0 stands on the real ground. The pelvis sinks until the
 * lower foot reaches its ground, each foot rises to its own and lies flat on it. Feet in the air keep their height over
 * the ground. `drop` = how far the pelvis already sank, smoothed by the caller. Call `readPose` first.
 */
export function plantFeet(pose: Pose, rig: Rig, left: Ground, right: Ground, drop: number, weight = 1): void {
  if (weight <= 0) return;
  raise(pose, drop * weight);
  for (const side of SIDES) {
    const g = side === 'l' ? left : right, foot = B[`foot.${side}`], ankle = rig.sole.ankle;
    const flat = Math.hypot(g.nx, g.nz), cut = flat > STEEP ? STEEP / flat : 1, nx = g.nx * cut * weight, nz = g.nz * cut * weight;
    qBetween(tilt, 0, 0, 1, 0, nx, Math.sqrt(1 - nx * nx - nz * nz), nz);
    // The sole stays at its place under the ankle while the foot tilts around it.
    moveFoot(pose, rig, side, nx * ankle, (g.y - drop) * weight, nz * ankle, tilt);
    solveBelow(pose, rig, foot);
  }
}
/** Places a bone's children again after it turned. */
function solveBelow(pose: Pose, rig: Rig, bone: number): void {
  const child = bone + 1, c = child * 3, R = rig.rest;
  qMul(W, child * 4, W, bone * 4, pose, child * 4);
  qRotate(v, 0, W, bone * 4, R[c]!, R[c + 1]!, R[c + 2]!);
  for (let i = 0; i < 3; i++) P[c + i] = P[bone * 3 + i]! + v[i]!;
}

/** Height the pelvis has to change so that both legs reach: the lower ground, at most 30 cm, or a walker squats. */
export const pelvisDrop = (left: number, right: number): number => clamp(Math.min(left, right), -0.3, 0.3);

/**
 * Brings the grip point of a hand to a place in model space: steering wheels, handlebars, railings, door handles.
 * `axis` = direction of the stick on the thumb side, `palm` = where the palm faces; without them the hand keeps its
 * direction. Call `readPose` first. Returns how far the arm is too short, metres.
 */
export function reachHand(pose: Pose, rig: Rig, side: Foot, x: number, y: number, z: number, weight = 1, axis?: Readonly<ArrayLike<number>>, palm?: Readonly<ArrayLike<number>>): number {
  if (weight <= 0) return 0;
  const s = side === 'l' ? -1 : 1, upper = side === 'l' ? B['upperarm.l'] : B['upperarm.r'], hand = upper + 2, h = hand * 3, k = rig.scale;
  for (let i = 0; i < 4; i++) q[i] = W[hand * 4 + i]!;
  if (axis && palm) {
    const al = 1 / Math.hypot(axis[0]!, axis[1]!, axis[2]!), ax = axis[0]! * al, ay = axis[1]! * al, az = axis[2]! * al;
    const d = palm[0]! * ax + palm[1]! * ay + palm[2]! * az;
    let nx = palm[0]! - ax * d, ny = palm[1]! - ay * d, nz = palm[2]! - az * d;
    const n = 1 / Math.hypot(nx, ny, nz);
    nx *= n; ny *= n; nz *= n;
    // Canonical hand: thumb to the front (-Z), palm inwards.
    const Xx = -s * nx, Xy = -s * ny, Xz = -s * nz;
    qFromMatrix(q, 0, Xx, -ay * Xz + az * Xy, -ax, Xy, -az * Xx + ax * Xz, -ay, Xz, -ax * Xy + ay * Xx, -az);
  }
  if (weight < 1) qSlerp(q, 0, W, hand * 4, q, 0, weight);
  qRotate(v, 6, W, hand * 4, -s * GRIP.palm * k, -GRIP.along * k, -GRIP.thumb * k);
  const fromX = P[h]! + v[6]!, fromY = P[h + 1]! + v[7]!, fromZ = P[h + 2]! + v[8]!;
  const gx = fromX + (x - fromX) * weight, gy = fromY + (y - fromY) * weight, gz = fromZ + (z - fromZ) * weight;
  // A wrist that cannot turn far enough shifts the palm: a second round brings the grip point back.
  for (let round = 0, free = false; round < 3 && !free; round++) {
    qRotate(v, 6, q, 0, -s * GRIP.palm * k, -GRIP.along * k, -GRIP.thumb * k);
    free = moveLimb(pose, rig, upper, gx - v[6]! - P[h]!, gy - v[7]! - P[h + 1]!, gz - v[8]! - P[h + 2]!, 1);
  }
  return limb.miss;
}

/** Lifts knees, feet and hands that would sink into the ground at y = 0, for bodies that fall and lie. */
export function keepAbove(pose: Pose, rig: Rig): void {
  readPose(pose, rig);
  const { heel, ankle, ball, tip } = rig.sole;
  const sunk = 0.045 * rig.scale - Math.min(P[B['shin.l'] * 3 + 1]!, P[B['shin.r'] * 3 + 1]!);
  if (sunk > 0) raise(pose, sunk);
  for (const side of SIDES) {
    const foot = B[`foot.${side}`], hand = B[`hand.${side}`], toes = foot + 1;
    qRotate(v, 0, W, foot * 4, 0, -ankle, heel);
    qRotate(v, 3, W, toes * 4, 0, -ball, 0);
    qRotate(v, 6, W, toes * 4, 0, -ball, -tip);
    const sole = Math.min(P[foot * 3 + 1]! + v[1]!, P[toes * 3 + 1]! + Math.min(v[4]!, v[7]!));
    if (sole < 0) moveFoot(pose, rig, side, 0, -sole, 0);
    qRotate(v, 0, W, hand * 4, 0, -0.15 * rig.scale, 0);
    const low = P[hand * 3 + 1]! + Math.min(0, v[1]!) - 0.02 * rig.scale;
    if (low < 0) moveHand(pose, rig, side, 0, -low, 0);
  }
}
