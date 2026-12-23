/** Measures of one body: where the joints are. Clips are written for any rig; the reference is a 1.75 m adult in shoes. */
import { BONES, BONE_COUNT, boneIndex, type BoneName } from '../skeleton.ts';
import { qMul, qRotate, type Floats } from './quat.ts';
import { ROOT, type Pose } from './pose.ts';

export const B = boneIndex;
const PARENTS = Int8Array.from(BONES, ([, parent]) => parent);

export interface Rig {
  /** 26 x 3: joint position relative to the parent joint in the canonical pose; the hips relative to the ground. */
  readonly rest: Float32Array;
  /** 26 x 3: joint position in the canonical pose, model space. */
  readonly joints: Float32Array;
  /** Length of the legs relative to the reference; distances of the clips and walking speeds scale with it. */
  readonly scale: number;
  /** The sole seen from the ankle joint (heel, ankle height) and from the toe joint (its height, tip), all positive. */
  readonly sole: { readonly heel: number; readonly ankle: number; readonly ball: number; readonly tip: number };
}

export type JointTable = Readonly<Record<BoneName, readonly [x: number, y: number, z: number]>>;

const right = (joints: Record<string, readonly [number, number, number]>): JointTable => {
  const all: Record<string, readonly [number, number, number]> = {};
  for (const [name, p] of Object.entries(joints)) {
    all[name] = p;
    if (name.endsWith('.r')) all[`${name.slice(0, -1)}l`] = [-p[0], p[1], p[2]];
  }
  return all as JointTable;
};

/** Drillis and Contini segment lengths for 1.75 m, plus 1.5 cm of shoe. */
export const REFERENCE_JOINTS = right({
  hips: [0, 0.975, 0], spine: [0, 1.075, 0.012], chest: [0, 1.235, 0.022], neck: [0, 1.475, 0.026], head: [0, 1.565, 0.004], jaw: [0, 1.58, -0.012],
  'shoulder.r': [0.03, 1.435, -0.005], 'upperarm.r': [0.183, 1.43, 0.018], 'forearm.r': [0.183, 1.13, 0.018], 'hand.r': [0.183, 0.875, 0.018],
  'fingers.r': [0.183, 0.785, 0.014], 'thumb.r': [0.175, 0.845, -0.014],
  'thigh.r': [0.092, 0.935, 0], 'shin.r': [0.092, 0.507, 0], 'foot.r': [0.092, 0.087, 0], 'toes.r': [0.092, 0.03, -0.128],
});

const REFERENCE_LEG = REFERENCE_JOINTS['thigh.r'][1];

/**
 * Rig of a body. `joints` = 26 x 3 joint positions in the canonical pose (`PersonShape.joints`) or a table by name, soles on
 * y = 0. Heel and toe tip follow from the length of the foot when they are not given.
 */
export function makeRig(joints: ArrayLike<number> | JointTable, sole?: { heel?: number; tip?: number }): Rig {
  const at = new Float32Array(BONE_COUNT * 3), rest = new Float32Array(BONE_COUNT * 3);
  if ('length' in joints) at.set(joints as ArrayLike<number>);
  else for (const [name, p] of Object.entries(joints)) at.set(p, boneIndex[name as BoneName] * 3);
  for (let i = 0; i < at.length; i++) {
    const parent = PARENTS[(i / 3) | 0]!;
    rest[i] = at[i]! - (parent < 0 ? 0 : at[parent * 3 + (i % 3)]!);
  }
  const scale = at[B['thigh.r'] * 3 + 1]! / REFERENCE_LEG, toes = B['toes.r'] * 3, foot = -rest[toes + 2]!;
  return { rest, joints: at, scale, sole: { heel: sole?.heel ?? foot * 0.41, ankle: at[B['foot.r'] * 3 + 1]!, ball: at[toes + 1]!, tip: sole?.tip ?? foot * 0.64 } };
}

export const REFERENCE_RIG = makeRig(REFERENCE_JOINTS);

/** The hand closes around a point this far from the wrist: along the fingers, towards the palm, towards the thumb. Metres at scale 1. */
export const GRIP = { along: 0.082, palm: 0.026, thumb: 0.006 } as const;

/**
 * Forward kinematics: joint positions (26 x 3) and rotations (26 x 4) in model space.
 * `count` stops early: bones are ordered parents first, 6 = trunk and head.
 */
export function solveSkeleton(pose: Pose, rig: Rig, positions: Floats, rotations: Floats, count: number = BONE_COUNT): void {
  const { rest } = rig;
  for (let i = 0; i < 4; i++) rotations[i] = pose[i]!;
  for (let i = 0; i < 3; i++) positions[i] = rest[i]! + pose[ROOT + i]!;
  for (let bone = 1; bone < count; bone++) {
    const parent = PARENTS[bone]!, p = bone * 3, up = parent * 3;
    qMul(rotations, bone * 4, rotations, parent * 4, pose, bone * 4);
    qRotate(positions, p, rotations, parent * 4, rest[p]!, rest[p + 1]!, rest[p + 2]!);
    positions[p] = positions[p]! + positions[up]!;
    positions[p + 1] = positions[p + 1]! + positions[up + 1]!;
    positions[p + 2] = positions[p + 2]! + positions[up + 2]!;
  }
}

/** Model-space position of a point given in the canonical pose and carried by `bone`. */
export function carried(out: Floats, oi: number, rig: Rig, positions: Floats, rotations: Floats, bone: number, x: number, y: number, z: number): void {
  const j = bone * 3, at = rig.joints;
  qRotate(out, oi, rotations, bone * 4, x - at[j]!, y - at[j + 1]!, z - at[j + 2]!);
  out[oi] = out[oi]! + positions[j]!;
  out[oi + 1] = out[oi + 1]! + positions[j + 1]!;
  out[oi + 2] = out[oi + 2]! + positions[j + 2]!;
}

const positions = new Float64Array(26 * 3), rotations = new Float64Array(26 * 4);

/** Height of the lowest point of each sole above the ground: [left, right]. */
export function soleHeights(out: { l: number; r: number }, pose: Pose, rig: Rig): void {
  solveSkeleton(pose, rig, positions, rotations);
  for (const side of ['l', 'r'] as const) {
    const foot = B[`foot.${side}`], toes = foot + 1;
    const { heel, ankle, ball, tip } = rig.sole;
    const dirY = (bone: number, y: number, z: number): number => {
      // Second row of the rotation matrix.
      const q = bone * 4, x0 = rotations[q]!, y0 = rotations[q + 1]!, z0 = rotations[q + 2]!, w0 = rotations[q + 3]!;
      return positions[bone * 3 + 1]! + (1 - 2 * (x0 * x0 + z0 * z0)) * y + 2 * (y0 * z0 - x0 * w0) * z;
    };
    out[side] = Math.min(dirY(foot, -ankle, heel), dirY(toes, -ball, 0), dirY(toes, -ball, -tip));
  }
}
