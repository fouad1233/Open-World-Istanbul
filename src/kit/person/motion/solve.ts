/** Controls -> pose. Runs when a clip is baked, not in the game loop. */
import { GRIP, B, carried, type Rig } from './rig.ts';
import { ROOT, type Pose } from './pose.ts';
import { DEG, limbAngles, qBetween, qFromMatrix, qFromYZ, qLimb, qLocal, qMul, qRotate, qSet, qSlerp, qTrunk } from './quat.ts';
import type { ArmControl, Controls, LegControl } from './controls.ts';

/** Bend of the toe joint after which the toe tip becomes the pivot of the push-off. */
export const TOE_LIMIT = 48;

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
    for (let i = 0; i < 3; i++) this.positions[i] = rig.rest[i]! + pose[ROOT + i]!;
    qTrunk(q, 0, c.hips.yaw * DEG, -c.hips.pitch * DEG, c.hips.roll * DEG);
    this.#put(B.hips);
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
      qLimb(q, 0, l.foot * DEG, s * l.tilt * DEG, 0);
      this.#put(foot);
      qLimb(q, 0, l.toes * DEG, 0, 0);
      this.#put(toes);
      this.miss[s < 0 ? 2 : 3] = 0;
      return;
    }
    fk();
    this.#put(thigh);
    const place = rollFoot(this.#foot, rig, l.x * k, l.y * k, l.z * k, l.yaw, l.pitch, l.contact, l.shoe);
    const j = thigh * 3;
    const a = -rig.rest[shin * 3 + 1]!, b = -rig.rest[foot * 3 + 1]!;
    // The knee points where the foot and the pelvis point together.
    const heading = (l.yaw * 0.65 * -s + c.hips.yaw * 0.35) * DEG;
    const kx = -Math.sin(heading) + s * l.kneeOut, ky = l.kneeUp, kz = -Math.cos(heading);
    this.miss[s < 0 ? 2 : 3] = bendLimb(v, P[j]!, P[j + 1]!, P[j + 2]!, place.x * s, place.y, place.z, a, b, kx, ky, kz);
    // v: [0..2] root to middle joint, [3..5] middle joint to end, both unit; v[6] = bend angle.
    qFromYZ(q, 4, -v[0]!, -v[1]!, -v[2]!, v[3]!, v[4]!, v[5]!);
    if (v[6]! < 1e-4) qFromYZ(q, 4, -v[0]!, -v[1]!, -v[2]!, -kx, -ky, -kz);
    qLocal(q, 8, W, B.hips * 4, q, 4);
    fk();
    qSlerp(q, 0, q, 0, q, 8, blend);
    this.#put(thigh);
    qLimb(q, 0, -(l.knee * DEG * (1 - blend) + v[6]! * blend), 0, 0);
    this.#put(shin);
    // World rotation of the foot, then what is left for the ankle.
    qTrunk(q, 4, -s * l.yaw * DEG, (l.pitch - l.shoe) * DEG, s * l.tilt * DEG);
    qLocal(q, 8, W, shin * 4, q, 4);
    qLimb(q, 0, l.foot * DEG, 0, 0);
    qSlerp(q, 0, q, 0, q, 8, blend);
    this.#put(foot);
    qLimb(q, 0, (place.toes * blend + l.toes) * DEG, 0, 0);
    this.#put(toes);
  }

  #arm(l: ArmControl, s: -1 | 1): void {
    const { rig, rotations: W, positions: P } = this, q = this.#q, v = this.#v, k = rig.scale;
    const shoulder = s < 0 ? B['shoulder.l'] : B['shoulder.r'], upper = shoulder + 1, fore = shoulder + 2, hand = shoulder + 3;
    const blend = clamp(l.ik, 0, 1);
    // Target of the grip point.
    let gx = 0, gy = 0, gz = 0;
    if (blend > 0) {
      this.#carry(v, 9, l, s);
      gx = v[9]!; gy = v[10]!; gz = v[11]!;
    }
    // Raised arms lift the shoulder blade: a third of the movement above 50 degrees.
    const fkLift = Math.acos(clamp(Math.cos(l.raise * DEG) * Math.cos(l.out * DEG), -1, 1)) / DEG;
    let lift = smooth(45, 165, fkLift) * 24 * (1 - blend), forward = 0;
    if (blend > 0) {
      const u = shoulder * 3, rest = upper * 3;
      qRotate(v, 0, W, B.chest * 4, rig.rest[rest]!, rig.rest[rest + 1]!, rig.rest[rest + 2]!);
      const dx = gx - P[u]! - v[0]!, dy = gy - P[u + 1]! - v[1]!, dz = gz - P[u + 2]! - v[2]!, d = Math.hypot(dx, dy, dz) || 1;
      qRotate(v, 3, W, B.chest * 4, 0, -1, 0);
      qRotate(v, 6, W, B.chest * 4, 0, 0, -1);
      const angle = Math.acos(clamp((dx * v[3]! + dy * v[4]! + dz * v[5]!) / d, -1, 1)) / DEG;
      lift += smooth(45, 165, angle) * 24 * blend * smooth(0.12, 0.4, d / k);
      forward = smooth(0.42, 0.66, d / k) * Math.max(0, (dx * v[6]! + dy * v[7]! + dz * v[8]!) / d) * 16 * blend;
    }
    qTrunk(q, 0, s * (l.reach + forward) * DEG, 0, s * (l.shrug + lift) * DEG);
    this.#put(shoulder);

    // Plain angles.
    const roll = s * l.roll * DEG;
    qLimb(q, 0, l.raise * DEG, s * l.out * DEG, s * l.twist * DEG);
    this.#put(upper);
    qLimb(q, 0, l.elbow * DEG, 0, roll * 0.5);
    this.#put(fore);
    this.#wrist(roll * 0.5, l, s);
    this.#put(hand);

    if (blend > 0) {
      const h = hand * 4, u = upper * 3;
      const along = GRIP.along * k, palm = -s * GRIP.palm * k, thumb = -GRIP.thumb * k;
      const a = -rig.rest[fore * 3 + 1]!, b = -rig.rest[hand * 3 + 1]!;
      qRotate(v, 12, W, B.chest * 4, s * l.ex, l.ey, l.ez);
      if (l.hold > 0) this.#holdRotation(q, 12, l, s);
      // Without a given direction the hand follows the forearm, which depends on where the hand is: three rounds are enough.
      for (let round = 0; round < (l.hold >= 1 ? 1 : 4); round++) {
        qSet(q, 8, W[h]!, W[h + 1]!, W[h + 2]!, W[h + 3]!);
        if (l.hold > 0) qSlerp(q, 8, q, 8, q, 12, l.hold);
        qRotate(v, 15, q, 8, palm, -along, thumb);
        this.miss[s < 0 ? 0 : 1] = bendLimb(v, P[u]!, P[u + 1]!, P[u + 2]!, gx - v[15]!, gy - v[16]!, gz - v[17]!, a, b, v[12]!, v[13]!, v[14]!);
        // The forearm folds towards the front of the upper arm: Z looks away from it.
        qFromYZ(q, 4, -v[0]!, -v[1]!, -v[2]!, -v[3]!, -v[4]!, -v[5]!);
        if (v[6]! < 1e-4) qFromYZ(q, 4, -v[0]!, -v[1]!, -v[2]!, v[12]!, v[13]!, v[14]!);
        qLocal(q, 16, W, shoulder * 4, q, 4);
        qLimb(q, 0, l.raise * DEG, s * l.out * DEG, s * l.twist * DEG);
        qSlerp(q, 0, q, 0, q, 16, blend);
        this.#put(upper);
        const elbow = l.elbow * DEG * (1 - blend) + v[6]! * blend;
        qLimb(q, 0, elbow, 0, 0);
        this.#put(fore);
        // Split the turn of the hand between forearm and wrist.
        let twist = roll;
        if (l.hold > 0) {
          qLocal(q, 20, W, fore * 4, q, 8);
          twist = 2 * Math.atan2(q[21]!, q[23]!);
          if (twist > Math.PI) twist -= 2 * Math.PI;
          if (twist < -Math.PI) twist += 2 * Math.PI;
          twist = twist * l.hold * blend + roll * (1 - l.hold * blend);
        }
        qLimb(q, 0, elbow, 0, twist * 0.5);
        this.#put(fore);
        if (l.hold > 0) {
          this.#wrist(twist * 0.5, l, s);
          qLocal(q, 20, W, fore * 4, q, 8);
          qSlerp(q, 0, q, 0, q, 20, l.hold * blend);
        } else this.#wrist(roll * 0.5, l, s);
        this.#put(hand);
      }
    } else this.miss[s < 0 ? 0 : 1] = 0;

    qLimb(q, 0, 0, -s * l.curl * 95 * DEG, 0);
    this.#put(hand + 1);
    qTrunk(q, 0, s * l.thumb * 35 * DEG, l.thumb * 12 * DEG, -s * l.thumb * 38 * DEG);
    this.#put(hand + 2, hand);
  }

  #wrist(twist: number, l: ArmControl, s: -1 | 1): void {
    const q = this.#q;
    qLimb(q, 24, 0, 0, twist);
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

/** Angles of a solved leg, for the gait that joins stance and swing. Degrees. */
export function readLeg(pose: Pose, side: 'l' | 'r', out: { raise: number; out: number; turn: number; knee: number; foot: number; toes: number; tilt: number }): void {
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
  limbAngles(angles, pose, (thigh + 3) * 4);
  out.toes = angles[0]! / DEG;
}
const angles = new Float64Array(3);

const parentOf = [-1, 0, 1, 2, 3, 4, 2, 6, 7, 8, 9, 9, 2, 12, 13, 14, 15, 15, 0, 18, 19, 20, 0, 22, 23, 24];

/**
 * Two bones from A towards T with the middle joint on the side of the pole. v[0..2] and v[3..5] = unit directions of both
 * bones, v[6] = bend angle. Returns how far T stays out of reach.
 */
export function bendLimb(v: Float64Array, ax: number, ay: number, az: number, tx: number, ty: number, tz: number, a: number, b: number, px: number, py: number, pz: number): number {
  let dx = tx - ax, dy = ty - ay, dz = tz - az;
  const want = Math.hypot(dx, dy, dz) || 1e-6, d = clamp(want, Math.abs(a - b) + 0.02, (a + b) * 0.9998);
  dx /= want; dy /= want; dz /= want;
  const dot = px * dx + py * dy + pz * dz;
  px -= dx * dot; py -= dy * dot; pz -= dz * dot;
  let l = Math.hypot(px, py, pz);
  if (l < 1e-6) {
    // The pole lies on the line: any side is as good.
    px = -dy; py = dx; pz = 0;
    l = Math.hypot(px, py, pz);
    if (l < 1e-6) { px = 1; l = 1; }
  }
  px /= l; py /= l; pz /= l;
  const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
  v[0] = dx * ca + px * sa; v[1] = dy * ca + py * sa; v[2] = dz * ca + pz * sa;
  v[3] = (dx * d - v[0]! * a) / b; v[4] = (dy * d - v[1]! * a) / b; v[5] = (dz * d - v[2]! * a) / b;
  v[6] = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  return Math.max(0, want - d);
}
