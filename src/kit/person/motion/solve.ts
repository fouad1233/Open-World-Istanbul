/** Controls -> pose. Runs when a clip is baked, not in the game loop. */
import { GRIP, B, carried, type Rig } from './rig.ts';
import { ROOT, type Pose } from './pose.ts';
import { limb, solveLimb } from './limb.ts';
import { LIMITS } from './limits.ts';
import { DEG, limbAngles, qAxis, qFromMatrix, qLimb, qLocal, qMul, qRotate, qSet, qSlerp, qTrunk, trunkAngles } from './quat.ts';
import type { ArmControl, Controls, LegControl } from './controls.ts';

/** Bend of the toe joint after which the toe tip becomes the pivot of the push-off. */
export const TOE_LIMIT = 48;
/** Turn of the palm that forearm and wrist reach together, bend of the wrist; a degree inside the range, as frames are interpolated. */
const TURN = (LIMITS.forearm.twist[1] + LIMITS.hand.twist[1] - 2) * DEG;
const COCK = [(LIMITS.hand.cock[0] + 1) * DEG, (LIMITS.hand.cock[1] - 1) * DEG] as const;
const BEND = [(LIMITS.hand.bend[0] + 1) * DEG, (LIMITS.hand.bend[1] - 1) * DEG] as const;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export interface FootPlace {
  /** Ankle joint, model space with x outwards. */
  x: number; y: number; z: number;
  /** Bend of the toe joint in degrees. */
  toes: number;
}

/**
 * Ankle position of a foot that rolls on the ground around fixed points: the heel (pitch > 0), the ball and at last the
 * toe tip (pitch < 0). `x, y, z` = the ground under the ankle when the foot is flat. `shoe` = slope of the sole in high
 * heels, degrees: the pitch then counts from the standing shoe and the heel tip is the first pivot. Metres of this rig.
 */
export function rollFoot(out: FootPlace, rig: Rig, x: number, y: number, z: number, yaw: number, pitch: number, contact = 1, shoe = 0): FootPlace {
  const { heel, ankle, ball, tip } = rig.sole;
  const forward = -rig.rest[B['toes.r'] * 3 + 2]!;
  let along = 0, up = ankle;
  out.toes = 0;
  if (pitch < 0 || shoe > 0) {
    const down = Math.max(0, -pitch) + shoe, p = down * DEG, bend = Math.min(down, TOE_LIMIT) * contact, lift = p - bend * DEG;
    // The toe joint after the toes have rolled over their tip by `lift`, then the foot on top of it.
    along = forward + tip - tip * Math.cos(lift) + ball * Math.sin(lift) - forward * Math.cos(p) + (ankle - ball) * Math.sin(p);
    up = ball * Math.cos(lift) + tip * Math.sin(lift) + forward * Math.sin(p) + (ankle - ball) * Math.cos(p);
    out.toes = bend;
  }
  if (pitch > 0) {
    const p = pitch * DEG, c = Math.cos(p), s = Math.sin(p), hx = along - heel * Math.cos(shoe * DEG), ax = along - hx, ay = up;
    along = hx + ax * c - ay * s;
    up = ay * c + ax * s;
  }
  out.x = x + Math.sin(yaw * DEG) * along;
  out.z = z - Math.cos(yaw * DEG) * along;
  out.y = y + up;
  return out;
}

/** Turns controls into a pose for one rig. One instance per bake; it only holds scratch memory. */
export class Solver {
  readonly rig: Rig;
  readonly positions = new Float64Array(26 * 3);
  readonly rotations = new Float64Array(26 * 4);
  /** How far the last pose missed its hand and foot targets, metres: left arm, right arm, left leg, right leg. */
  readonly miss = new Float64Array(4);
  readonly #q = new Float64Array(4 * 8);
  readonly #v = new Float64Array(3 * 8);
  readonly #foot: FootPlace = { x: 0, y: 0, z: 0, toes: 0 };
  #pose: Pose = new Float32Array(0);

  constructor(rig: Rig) {
    this.rig = rig;
  }

  solve(c: Controls, pose: Pose): void {
    this.#pose = pose;
    const { rig } = this, k = rig.scale, q = this.#q;
    pose[ROOT] = c.hips.x * k;
    pose[ROOT + 1] = c.hips.y * k;
    pose[ROOT + 2] = c.hips.z * k;
    qTrunk(q, 0, c.hips.yaw * DEG, -c.hips.pitch * DEG, c.hips.roll * DEG);
    this.#put(B.hips);
    if (c.hips.tall > 0) pose[ROOT + 1] = pose[ROOT + 1]! + this.#tallest(c) * c.hips.tall;
    for (let i = 0; i < 3; i++) this.positions[i] = rig.rest[i]! + pose[ROOT + i]!;
    const { bend, side, turn } = c.spine;
    qTrunk(q, 0, turn * 0.42 * DEG, -bend * 0.5 * DEG, side * 0.5 * DEG);
    this.#put(B.spine);
    qTrunk(q, 0, turn * 0.58 * DEG, -bend * 0.5 * DEG, side * 0.5 * DEG);
    this.#put(B.chest);
    this.#head(c);
    this.#leg(c.legL, c, -1);
    this.#leg(c.legR, c, 1);
    this.#arm(c.armL, -1);
    this.#arm(c.armR, 1);
  }

  /** Writes q[0..3] as the local rotation of a bone and moves on to its world place. */
  #put(bone: number, parent = parentOf[bone]!): void {
    const { rotations: W, positions: P, rig } = this, q = this.#q, pose = this.#pose, i = bone * 4, p = bone * 3;
    const n = 1 / Math.hypot(q[0]!, q[1]!, q[2]!, q[3]!);
    for (let c = 0; c < 4; c++) pose[i + c] = q[c]! * n;
    if (parent < 0) {
      for (let c = 0; c < 4; c++) W[i + c] = q[c]! * n;
      return;
    }
    qMul(W, i, W, parent * 4, pose, i);
    qRotate(P, p, W, parent * 4, rig.rest[p]!, rig.rest[p + 1]!, rig.rest[p + 2]!);
    for (let c = 0; c < 3; c++) P[p + c] = P[p + c]! + P[parent * 3 + c]!;
  }

  /** Hips offset at which the more stretched of the planted legs is almost straight. */
  #tallest(c: Controls): number {
    const { rig, rotations: W } = this, v = this.#v, k = rig.scale, R = rig.rest;
    let low = Infinity;
    for (const s of [-1, 1] as const) {
      const l = s < 0 ? c.legL : c.legR, j = (s < 0 ? B['thigh.l'] : B['thigh.r']) * 3;
      if (l.ik <= 0) continue;
      const place = rollFoot(this.#foot, rig, l.x * k, l.y * k, l.z * k, l.yaw, l.pitch, l.contact, l.shoe);
      qRotate(v, 0, W, B.hips * 4, R[j]!, R[j + 1]!, R[j + 2]!);
      const dx = place.x * s - v[0]! - c.hips.x * k - R[0]!, dz = place.z - v[2]! - c.hips.z * k - R[2]!;
      const reach = (Math.hypot(R[j + 3]!, R[j + 4]!, R[j + 5]!) + Math.hypot(R[j + 6]!, R[j + 7]!, R[j + 8]!)) * 0.9995;
      // A leg on its way into the air pulls less and less.
      const y = place.y + Math.sqrt(Math.max(0.01, reach * reach - dx * dx - dz * dz)) - v[1]! - R[1]! + (1 - Math.min(1, l.ik)) * 0.5;
      const near = clamp(0.5 + (y - low) / 0.012, 0, 1);
      // Smooth minimum: no jerk when the other leg takes over.
      low = low === Infinity ? y : y + (low - y) * near - 0.006 * near * (1 - near);
    }
    return low === Infinity ? 0 : low;
  }

  #head(c: Controls): void {
    const q = this.#q, { nod, tilt, turn, level, jaw } = c.head;
    qTrunk(q, 4, turn * DEG, -nod * DEG, tilt * DEG);
    // Local rotation that would hold these angles in model space.
    qLocal(q, 8, this.rotations, B.chest * 4, q, 4);
    qSlerp(q, 4, q, 4, q, 8, level);
    qSet(q, 8, 0, 0, 0, 1);
    qSlerp(q, 0, q, 8, q, 4, 0.42);
    qSet(q, 12, q[0]!, q[1]!, q[2]!, q[3]!);
    this.#put(B.neck);
    qLocal(q, 0, q, 12, q, 4);
    this.#put(B.head);
    qTrunk(q, 0, 0, -jaw * DEG, 0);
    this.#put(B.jaw);
  }

  #leg(l: LegControl, c: Controls, s: -1 | 1): void {
    const { rig, rotations: W, positions: P } = this, q = this.#q, v = this.#v, k = rig.scale;
    const thigh = s < 0 ? B['thigh.l'] : B['thigh.r'], shin = thigh + 1, foot = thigh + 2, toes = thigh + 3;
    const fk = (): void => {
      qLimb(q, 0, l.raise * DEG, s * l.out * DEG, -s * l.turn * DEG);
    };
    const blend = clamp(l.ik, 0, 1);
    if (blend === 0) {
      fk();
      this.#put(thigh);
      qLimb(q, 0, -l.knee * DEG, 0, 0);
      this.#put(shin);
      qLimb(q, 0, l.foot * DEG, s * l.tilt * DEG, -s * l.spin * DEG);
      this.#put(foot);
      qLimb(q, 0, l.toes * DEG, 0, 0);
      this.#put(toes);
      this.miss[s < 0 ? 2 : 3] = 0;
      return;
    }
    fk();
    this.#put(thigh);
    const place = rollFoot(this.#foot, rig, l.x * k, l.y * k, l.z * k, l.yaw, l.pitch, l.contact, l.shoe);
    const j = thigh * 3, n = shin * 3, R = rig.rest;
    // The knee points where the foot and the pelvis point together: forward under a standing body, up in front of a sitting one.
    const heading = (l.yaw * 0.65 * -s + c.hips.yaw * 0.35) * DEG, rx = Math.cos(heading), rz = -Math.sin(heading);
    const tx = place.x * s - P[j]!, ty = place.y - P[j + 1]!, tz = place.z - P[j + 2]!, far = 1 / Math.hypot(tx, ty, tz);
    solveLimb(
      q, 4, R[n]!, R[n + 1]!, R[n + 2]!, R[n + 3]!, R[n + 4]!, R[n + 5]!, tx, ty, tz,
      rz * ty * far - s * l.kneeOut, (rx * tz - rz * tx) * far - l.kneeUp, -rx * ty * far, -1,
    );
    const hinge = limb.hinge;
    this.miss[s < 0 ? 2 : 3] = limb.miss;
    qLocal(q, 8, W, B.hips * 4, q, 4);
    fk();
    qSlerp(q, 0, q, 0, q, 8, blend);
    this.#put(thigh);
    qLimb(q, 0, -l.knee * DEG * (1 - blend) + hinge * blend, 0, 0);
    this.#put(shin);
    // World rotation of the foot, then what is left for the ankle.
    qTrunk(q, 4, -s * l.yaw * DEG, (l.pitch - l.shoe) * DEG, s * l.tilt * DEG);
    qLocal(q, 8, W, shin * 4, q, 4);
    qLimb(q, 0, l.foot * DEG, s * l.tilt * DEG, -s * l.spin * DEG);
    qSlerp(q, 0, q, 0, q, 8, blend);
    this.#put(foot);
    qLimb(q, 0, (place.toes * blend + l.toes) * DEG, 0, 0);
    this.#put(toes);
  }

  #arm(l: ArmControl, s: -1 | 1): void {
    const { rig, rotations: W, positions: P } = this, q = this.#q, v = this.#v, k = rig.scale;
    const shoulder = s < 0 ? B['shoulder.l'] : B['shoulder.r'], upper = shoulder + 1, fore = shoulder + 2, hand = shoulder + 3;
    const blend = clamp(l.ik, 0, 1);
    // Raised arms lift the shoulder blade: a third of the movement above 50 degrees.
    const fkLift = Math.acos(clamp(Math.cos(l.raise * DEG) * Math.cos(l.out * DEG), -1, 1)) / DEG;
    let lift = smooth(45, 165, fkLift) * 24 * (1 - blend), forward = 0;
    if (blend > 0) {
      this.#carry(v, 9, l, s);
      qSet(q, 0, 0, 0, 0, 1);
      this.#put(shoulder);
      const u = shoulder * 3, rest = upper * 3;
      qRotate(v, 0, W, B.chest * 4, rig.rest[rest]!, rig.rest[rest + 1]!, rig.rest[rest + 2]!);
      const dx = v[9]! - P[u]! - v[0]!, dy = v[10]! - P[u + 1]! - v[1]!, dz = v[11]! - P[u + 2]! - v[2]!, d = Math.hypot(dx, dy, dz) || 1;
      qRotate(v, 3, W, B.chest * 4, 0, -1, 0);
      qRotate(v, 6, W, B.chest * 4, 0, 0, -1);
      const angle = Math.acos(clamp((dx * v[3]! + dy * v[4]! + dz * v[5]!) / d, -1, 1)) / DEG;
      lift += smooth(45, 165, angle) * 24 * blend * smooth(0.12, 0.4, d / k);
      forward = smooth(0.42, 0.66, d / k) * Math.max(0, (dx * v[6]! + dy * v[7]! + dz * v[8]!) / d) * 16 * blend;
    }
    qTrunk(q, 0, s * (l.reach + forward) * DEG, 0, s * (l.shrug + lift) * DEG);
    this.#put(shoulder);

    const roll = s * l.roll * DEG;
    qLimb(q, 0, l.raise * DEG, s * l.out * DEG, s * l.twist * DEG);
    this.#put(upper);
    this.#forearm(fore, l.elbow * DEG, roll);
    this.#wrist(hand, roll, l, s);
    this.miss[s < 0 ? 0 : 1] = 0;
    if (blend > 0) this.#reach(l, s, shoulder, v[9]!, v[10]!, v[11]!, roll, blend);

    qLimb(q, 0, 0, -s * l.curl * 95 * DEG, 0);
    this.#put(hand + 1);
    qTrunk(q, 0, s * l.thumb * 35 * DEG, l.thumb * 12 * DEG, -s * l.thumb * 38 * DEG);
    this.#put(hand + 2, hand);
  }

  /**
   * Brings the grip point of a hand to g. Half way (blend < 1) the hand is half way between the place the plain angles
   * gave it and the target; blending the joint angles themselves would send the elbow on detours.
   */
  #reach(l: ArmControl, s: -1 | 1, shoulder: number, gx: number, gy: number, gz: number, roll: number, blend: number): void {
    const { rig, rotations: W, positions: P } = this, q = this.#q, v = this.#v, k = rig.scale, R = rig.rest;
    const upper = shoulder + 1, fore = shoulder + 2, hand = shoulder + 3, h = hand * 4, u = upper * 3, f = fore * 3, w = hand * 3;
    const palm = -s * GRIP.palm * k, along = -GRIP.along * k, thumb = -GRIP.thumb * k, far = 1 - blend, share = l.hold * blend;
    // Plain angles: place and rotation of the hand, back of the arm.
    qSet(q, 8, W[h]!, W[h + 1]!, W[h + 2]!, W[h + 3]!);
    qRotate(v, 15, q, 8, palm, along, thumb);
    const fx = P[w]! + v[15]!, fy = P[w + 1]! + v[16]!, fz = P[w + 2]! + v[17]!, bow = Math.hypot(gx - fx, gy - fy, gz - fz) * blend * far;
    // Hands travel in a bow in front of the body, not through it.
    qRotate(v, 18, W, B.chest * 4, s * 0.25 * bow, 0, -bow);
    gx = gx * blend + fx * far + v[18]!;
    gy = gy * blend + fy * far + v[19]!;
    gz = gz * blend + fz * far + v[20]!;
    qRotate(v, 15, W, upper * 4, 0, 0, 1);
    qRotate(v, 12, W, B.chest * 4, s * l.ex, l.ey, l.ez);
    for (let i = 12; i < 15; i++) v[i] = v[i]! * blend + v[i + 3]! * far;
    const holds = share > 0;
    if (holds) this.#holdRotation(q, 12, l, s);
    // The hand hangs on the forearm, which depends on where the hand is: a few rounds settle it. A hand with a direction of
    // its own is known at once, unless the wrist cannot bend that far.
    for (let round = 0, settled = false; round < 5 && !settled; round++) {
      if (share >= 1 && round === 0) qSet(q, 8, q[12]!, q[13]!, q[14]!, q[15]!);
      else qSet(q, 8, W[h]!, W[h + 1]!, W[h + 2]!, W[h + 3]!);
      qRotate(v, 15, q, 8, palm, along, thumb);
      solveLimb(
        q, 4, R[f]!, R[f + 1]!, R[f + 2]!, R[f + 3]!, R[f + 4]!, R[f + 5]!,
        gx - v[15]! - P[u]!, gy - v[16]! - P[u + 1]!, gz - v[17]! - P[u + 2]!, v[12]!, v[13]!, v[14]!, 1,
      );
      this.miss[s < 0 ? 0 : 1] = limb.miss;
      const elbow = limb.hinge;
      qLocal(q, 0, W, shoulder * 4, q, 4);
      this.#put(upper);
      if (!holds) {
        this.#forearm(fore, elbow, roll);
        this.#wrist(hand, roll, l, s);
        continue;
      }
      // Wanted rotation seen from the forearm, mixed there with the plain wrist: in world space the short way from a hanging
      // to a raised hand would lead through the back of the wrist.
      this.#forearm(fore, elbow, 0);
      qLocal(q, 20, W, fore * 4, q, 12);
      if (share < 1) {
        qLimb(q, 24, 0, 0, roll);
        qLimb(q, 28, l.cock * DEG, -s * l.bend * DEG, 0);
        qMul(q, 16, q, 24, q, 28);
        qSlerp(q, 20, q, 16, q, 20, share);
      }
      // The turn of the hand about the forearm is shared by both bones; no wrist goes beyond its range.
      trunkAngles(v, q, 20);
      const turn = clamp(v[0]!, -TURN, TURN), cock = clamp(v[1]!, COCK[0], COCK[1]);
      const bend = -s * clamp(-s * v[2]!, BEND[0], BEND[1]);
      settled = share >= 1 && turn === v[0] && cock === v[1] && Math.abs(bend - v[2]!) < 1e-9;
      this.#forearm(fore, elbow, turn);
      qTrunk(q, 0, turn / 2, cock, bend);
      this.#put(hand);
    }
  }

  /** Elbow bend, then half of the turn about the forearm itself. */
  #forearm(fore: number, elbow: number, twist: number): void {
    const q = this.#q, R = this.rig.rest, w = fore * 3 + 3, n = -1 / Math.hypot(R[w]!, R[w + 1]!, R[w + 2]!);
    qLimb(q, 24, elbow, 0, 0);
    qAxis(q, 28, R[w]! * n, R[w + 1]! * n, R[w + 2]! * n, twist / 2);
    qMul(q, 0, q, 24, q, 28);
    this.#put(fore);
  }

  #wrist(hand: number, twist: number, l: ArmControl, s: -1 | 1): void {
    this.#wristRotation(twist, l, s);
    this.#put(hand);
  }

  #wristRotation(twist: number, l: ArmControl, s: -1 | 1): void {
    const q = this.#q;
    qLimb(q, 24, 0, 0, twist / 2);
    qLimb(q, 28, l.cock * DEG, -s * l.bend * DEG, 0);
    qMul(q, 0, q, 24, q, 28);
  }

  /** World rotation of a hand whose fingers point to p and whose palm faces n. */
  #holdRotation(q: Float64Array, qi: number, l: ArmControl, s: -1 | 1): void {
    const v = this.#v;
    this.#direction(v, 18, l, s, l.px, l.py, l.pz);
    this.#direction(v, 21, l, s, l.nx, l.ny, l.nz);
    const pl = 1 / Math.hypot(v[18]!, v[19]!, v[20]!), px = v[18]! * pl, py = v[19]! * pl, pz = v[20]! * pl;
    const d = px * v[21]! + py * v[22]! + pz * v[23]!;
    let nx = v[21]! - px * d, ny = v[22]! - py * d, nz = v[23]! - pz * d;
    const nl = 1 / (Math.hypot(nx, ny, nz) || 1);
    nx *= nl; ny *= nl; nz *= nl;
    // Canonical hand: fingers -Y, palm -X on the right and +X on the left.
    const xx = -s * nx, xy = -s * ny, xz = -s * nz, yx = -px, yy = -py, yz = -pz;
    qFromMatrix(q, qi, xx, yx, xy * yz - xz * yy, xy, yy, xz * yx - xx * yz, xz, yz, xx * yy - xy * yx);
  }

  #anchors(l: ArmControl, s: -1 | 1): ReadonlyArray<readonly [number, number]> {
    return [[l.onHips, B.hips], [l.onChest, B.chest], [l.onHead, B.head], [l.onThigh, s < 0 ? B['thigh.l'] : B['thigh.r']]];
  }

  #carry(out: Float64Array, oi: number, l: ArmControl, s: -1 | 1): void {
    const { rig, positions: P, rotations: W } = this, v = this.#v, k = rig.scale;
    const x = l.x * s * k, y = l.y * k, z = l.z * k;
    let rest = 1, ax = 0, ay = 0, az = 0;
    for (const [w, bone] of this.#anchors(l, s)) {
      if (w <= 0) continue;
      carried(v, 0, rig, P, W, bone, x, y, z);
      ax += v[0]! * w; ay += v[1]! * w; az += v[2]! * w;
      rest -= w;
    }
    out[oi] = ax + x * rest;
    out[oi + 1] = ay + y * rest;
    out[oi + 2] = az + z * rest;
  }

  #direction(out: Float64Array, oi: number, l: ArmControl, s: -1 | 1, x: number, y: number, z: number): void {
    const v = this.#v;
    let rest = 1, ax = 0, ay = 0, az = 0;
    for (const [w, bone] of this.#anchors(l, s)) {
      if (w <= 0) continue;
      qRotate(v, 0, this.rotations, bone * 4, x * s, y, z);
      ax += v[0]! * w; ay += v[1]! * w; az += v[2]! * w;
      rest -= w;
    }
    out[oi] = ax + x * s * rest;
    out[oi + 1] = ay + y * rest;
    out[oi + 2] = az + z * rest;
  }
}

export type LegAngles = Pick<LegControl, 'raise' | 'out' | 'turn' | 'knee' | 'foot' | 'tilt' | 'spin' | 'toes'>;

/** Angles of a solved leg, for the gait that joins stance and swing. */
export function readLeg(pose: Pose, side: 'l' | 'r', out: LegAngles): LegAngles {
  const s = side === 'l' ? -1 : 1, thigh = side === 'l' ? B['thigh.l'] : B['thigh.r'];
  limbAngles(angles, pose, thigh * 4);
  out.raise = angles[0]! / DEG;
  out.out = (s * angles[1]!) / DEG;
  out.turn = (-s * angles[2]!) / DEG;
  limbAngles(angles, pose, (thigh + 1) * 4);
  out.knee = -angles[0]! / DEG;
  limbAngles(angles, pose, (thigh + 2) * 4);
  out.foot = angles[0]! / DEG;
  out.tilt = (s * angles[1]!) / DEG;
  out.spin = (-s * angles[2]!) / DEG;
  limbAngles(angles, pose, (thigh + 3) * 4);
  out.toes = angles[0]! / DEG;
  return out;
}
const angles = new Float64Array(3);

const parentOf = [-1, 0, 1, 2, 3, 4, 2, 6, 7, 8, 9, 9, 2, 12, 13, 14, 15, 15, 0, 18, 19, 20, 0, 22, 23, 24];
