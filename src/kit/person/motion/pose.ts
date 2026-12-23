/**
 * A pose = one flat Float32Array: 26 local rotations (x, y, z, w) followed by the offset of the hips from their
 * canonical place, in metres of the rig the clip was baked for. Everything here writes into arrays you own.
 */
import { BONE_COUNT, boneIndex, type BoneName } from '../skeleton.ts';

export type Pose = Float32Array;

/** Index of the hips offset inside a pose. */
export const ROOT = BONE_COUNT * 4;
export const POSE_SIZE = ROOT + 3;

export function createPose(): Pose {
  const pose = new Float32Array(POSE_SIZE);
  for (let i = 3; i < ROOT; i += 4) pose[i] = 1;
  return pose;
}

/** Interpolates two poses that lie at offsets `ai` and `bi` of larger tables. The inner loop of everything. */
export function lerpPose(out: Pose, a: Float32Array, ai: number, b: Float32Array, bi: number, t: number): void {
  const u = 1 - t;
  for (let i = 0; i < ROOT; i += 4) {
    const p = ai + i, q = bi + i;
    const ax = a[p]!, ay = a[p + 1]!, az = a[p + 2]!, aw = a[p + 3]!, bx = b[q]!, by = b[q + 1]!, bz = b[q + 2]!, bw = b[q + 3]!;
    const v = ax * bx + ay * by + az * bz + aw * bw < 0 ? -t : t;
    const x = ax * u + bx * v, y = ay * u + by * v, z = az * u + bz * v, w = aw * u + bw * v;
    const n = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
    out[i] = x * n;
    out[i + 1] = y * n;
    out[i + 2] = z * n;
    out[i + 3] = w * n;
  }
  for (let i = ROOT; i < POSE_SIZE; i++) out[i] = a[ai + i]! * u + b[bi + i]! * t;
}

/** out moves towards `b` by `t`. */
export function blendPose(out: Pose, b: Pose, t: number): void {
  if (t >= 1) out.set(b);
  else if (t > 0) lerpPose(out, out, 0, b, 0, t);
}

/** One weight per bone, 0..1; the hips weight also moves the root offset. */
export type BoneMask = Float32Array;

export function createMask(weights: Partial<Record<BoneName, number>>): BoneMask {
  const mask = new Float32Array(BONE_COUNT);
  for (const [name, w] of Object.entries(weights)) mask[boneIndex[name as BoneName]] = w;
  return mask;
}

const HAND_L = { 'hand.l': 1, 'fingers.l': 1, 'thumb.l': 1 } as const;
const HAND_R = { 'hand.r': 1, 'fingers.r': 1, 'thumb.r': 1 } as const;
const ARM_L = { 'shoulder.l': 1, 'upperarm.l': 1, 'forearm.l': 1, ...HAND_L } as const;
const ARM_R = { 'shoulder.r': 1, 'upperarm.r': 1, 'forearm.r': 1, ...HAND_R } as const;
const HEAD = { neck: 1, head: 1, jaw: 1 } as const;

export const MASKS = {
  /** Talk, phone, wave, aim on top of any locomotion. The lower spine follows by a third so that nothing breaks at the waist. */
  upperBody: createMask({ spine: 0.35, chest: 1, ...HEAD, ...ARM_L, ...ARM_R }),
  arms: createMask({ ...ARM_L, ...ARM_R }),
  leftArm: createMask(ARM_L),
  rightArm: createMask(ARM_R),
  head: createMask(HEAD),
} as const satisfies Record<string, BoneMask>;

/** Like `blendPose`, each bone by `t * mask[bone]`. */
export function blendMasked(out: Pose, b: Pose, t: number, mask: BoneMask): void {
  for (let bone = 0, i = 0; bone < BONE_COUNT; bone++, i += 4) {
    let k = t * mask[bone]!;
    if (k <= 0) continue;
    const ax = out[i]!, ay = out[i + 1]!, az = out[i + 2]!, aw = out[i + 3]!, bx = b[i]!, by = b[i + 1]!, bz = b[i + 2]!, bw = b[i + 3]!;
    const u = 1 - k;
    if (ax * bx + ay * by + az * bz + aw * bw < 0) k = -k;
    const x = ax * u + bx * k, y = ay * u + by * k, z = az * u + bz * k, w = aw * u + bw * k;
    const n = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
    out[i] = x * n;
    out[i + 1] = y * n;
    out[i + 2] = z * n;
    out[i + 3] = w * n;
  }
  const root = t * mask[0]!;
  if (root > 0) for (let i = ROOT; i < POSE_SIZE; i++) out[i] = out[i]! + (b[i]! - out[i]!) * root;
}

/**
 * Adds the movement of `clip` away from `reference` on top of `out` (hit reactions, a shrug, recoil):
 * out = out * slerp(identity, inverse(reference) * clip, t).
 */
export function addPose(out: Pose, clip: Pose, reference: Pose, t: number, mask?: BoneMask): void {
  for (let bone = 0, i = 0; bone < BONE_COUNT; bone++, i += 4) {
    const k = mask ? t * mask[bone]! : t;
    if (k <= 0) continue;
    const ax = -reference[i]!, ay = -reference[i + 1]!, az = -reference[i + 2]!, aw = reference[i + 3]!;
    const bx = clip[i]!, by = clip[i + 1]!, bz = clip[i + 2]!, bw = clip[i + 3]!;
    let dx = aw * bx + ax * bw + ay * bz - az * by, dy = aw * by - ax * bz + ay * bw + az * bx;
    let dz = aw * bz + ax * by - ay * bx + az * bw, dw = aw * bw - ax * bx - ay * by - az * bz;
    const s = dw < 0 ? -k : k;
    dx *= s; dy *= s; dz *= s;
    dw = 1 - k + dw * s;
    const ox = out[i]!, oy = out[i + 1]!, oz = out[i + 2]!, ow = out[i + 3]!;
    const x = ow * dx + ox * dw + oy * dz - oz * dy, y = ow * dy - ox * dz + oy * dw + oz * dx;
    const z = ow * dz + ox * dy - oy * dx + oz * dw, w = ow * dw - ox * dx - oy * dy - oz * dz;
    const n = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
    out[i] = x * n;
    out[i + 1] = y * n;
    out[i + 2] = z * n;
    out[i + 3] = w * n;
  }
  const root = mask ? t * mask[0]! : t;
  for (let i = ROOT; i < POSE_SIZE; i++) out[i] = out[i]! + (clip[i]! - reference[i]!) * root;
}

const SWAP = swapTable();

function swapTable(): Uint8Array {
  const table = new Uint8Array(BONE_COUNT);
  for (const [name, i] of Object.entries(boneIndex)) {
    const other = name.endsWith('.l') ? `${name.slice(0, -1)}r` : name.endsWith('.r') ? `${name.slice(0, -1)}l` : name;
    table[i] = boneIndex[other as BoneName];
  }
  return table;
}

/** Left becomes right. `out` must not be `pose`. */
export function mirrorPose(out: Pose, pose: Pose): void {
  for (let bone = 0; bone < BONE_COUNT; bone++) {
    const o = bone * 4, i = SWAP[bone]! * 4;
    out[o] = pose[i]!;
    out[o + 1] = -pose[i + 1]!;
    out[o + 2] = -pose[i + 2]!;
    out[o + 3] = pose[i + 3]!;
  }
  out[ROOT] = -pose[ROOT]!;
  out[ROOT + 1] = pose[ROOT + 1]!;
  out[ROOT + 2] = pose[ROOT + 2]!;
}
