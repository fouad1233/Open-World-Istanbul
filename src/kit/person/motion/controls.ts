/**
 * The puppet strings. Clips are written with these numbers and never with quaternions; `solve.ts` turns them into a pose.
 *
 * Angles in degrees with anatomical signs, distances in metres on the 1.75 m reference body (the solver scales them).
 * Everything of an arm or a leg is seen from the body: `x` and `out` point away from the midline on both sides,
 * so the same numbers on both sides make a symmetric pose. `y` up, `z` back (front is negative).
 */
export type V3 = readonly [number, number, number];

export interface HipsControl {
  /** Offset from standing straight, model axes: x right, y up, z back. */
  x: number; y: number; z: number;
  /** 1 = y counts from the greatest height at which the planted feet stay on the ground, so standing legs are straight. */
  tall: number;
  /** Forward tilt, turn to the left, lean to the left. */
  pitch: number; yaw: number; roll: number;
}

export interface SpineControl {
  /** Forward, to the left, turned to the left: shared by both spine bones. */
  bend: number; side: number; turn: number;
}

export interface HeadControl {
  /** Down, to the left shoulder, turned to the left; shared by neck and head. */
  nod: number; tilt: number; turn: number;
  /** 1 = the angles hold in model space (a walker keeps the horizon level), 0 = relative to the chest. */
  level: number;
  jaw: number;
}

export interface ArmControl {
  /** Upper arm forward (180 = straight up), sideways, turned inwards; elbow bend; palm turned to the back. */
  raise: number; out: number; twist: number; elbow: number; roll: number;
  /** Wrist towards the palm, wrist towards the thumb. */
  bend: number; cock: number;
  /** Shoulder up, shoulder forward. Raised arms lift the shoulder by themselves. */
  shrug: number; reach: number;
  /** 0 = flat hand, 1 = fist. */
  curl: number; thumb: number;
  /** 0 = angles above, 1 = the grip point of the hand sits at x, y, z. */
  ik: number;
  x: number; y: number; z: number;
  /** Share of the target that is carried by a body part instead of the model: canonical coordinates on that part. */
  onHips: number; onChest: number; onHead: number; onThigh: number;
  /** 1 = the fingers point to p and the palm faces n; 0 = roll, bend and cock. */
  hold: number;
  px: number; py: number; pz: number;
  nx: number; ny: number; nz: number;
  /** Where the elbow points, chest axes. */
  ex: number; ey: number; ez: number;
}

export interface LegControl {
  /** Thigh forward, sideways, toes turned out; knee bend; toes pulled up; foot turned out in the ankle; toe joint bent up. */
  raise: number; out: number; turn: number; knee: number; foot: number; spin: number; toes: number;
  /** 0 = angles above, 1 = the sole under the ankle stands at x, y, z. */
  ik: number;
  x: number; y: number; z: number;
  /** Sole: toes up (negative = heel up, rolling over the ball and the toe tip), toes out, outer edge up. */
  pitch: number; yaw: number; tilt: number;
  /** Where the knee points besides the direction of the foot: outwards, up. */
  kneeOut: number; kneeUp: number;
  /** 1 = the toes stay flat on the ground when the heel lifts. */
  contact: number;
  /** Slope of the sole in high heels, degrees. */
  shoe: number;
}

export interface Controls {
  hips: HipsControl;
  spine: SpineControl;
  head: HeadControl;
  armL: ArmControl;
  armR: ArmControl;
  legL: LegControl;
  legR: LegControl;
}

/** Changes on top of another set; `arms` and `legs` mean both sides. */
export interface Patch {
  hips?: Partial<HipsControl>;
  spine?: Partial<SpineControl>;
  head?: Partial<HeadControl>;
  arms?: Partial<ArmControl>;
  armL?: Partial<ArmControl>;
  armR?: Partial<ArmControl>;
  legs?: Partial<LegControl>;
  legL?: Partial<LegControl>;
  legR?: Partial<LegControl>;
}

const relaxedArm = (): ArmControl => ({
  raise: 2, out: 7, twist: 12, elbow: 14, roll: 12, bend: 4, cock: 0, shrug: 0, reach: 0, curl: 0.32, thumb: 0.25,
  ik: 0, x: 0.22, y: 0.8, z: -0.05, onHips: 0, onChest: 0, onHead: 0, onThigh: 0,
  hold: 0, px: 0, py: -1, pz: 0, nx: -1, ny: 0, nz: 0, ex: 0.45, ey: -0.7, ez: 0.55,
});

const plantedLeg = (): LegControl => ({
  raise: 0, out: 0, turn: 6, knee: 4, foot: 0, spin: 0, toes: 0,
  ik: 1, x: 0.105, y: 0, z: 0, pitch: 0, yaw: 8, tilt: 0, kneeOut: 0, kneeUp: 0, contact: 1, shoe: 0,
});

/** Standing at ease: the start of every clip. */
export function stand(): Controls {
  return {
    hips: { x: 0, y: 0, z: 0, tall: 1, pitch: 2, yaw: 0, roll: 0 },
    spine: { bend: 0, side: 0, turn: 0 },
    head: { nod: 2, tilt: 0, turn: 0, level: 1, jaw: 0 },
    armL: relaxedArm(), armR: relaxedArm(), legL: plantedLeg(), legR: plantedLeg(),
  };
}

export type Group = keyof Controls;
type Numbers = Record<string, number>;

export const FIELDS: ReadonlyArray<readonly [group: Group, field: string]> = Object.entries(stand()).flatMap(([group, set]) => Object.keys(set).map((field) => [group as Group, field] as const));

export function apply(c: Controls, patch: Patch): Controls {
  if (patch.arms) Object.assign(c.armL, patch.arms), Object.assign(c.armR, patch.arms);
  if (patch.legs) Object.assign(c.legL, patch.legs), Object.assign(c.legR, patch.legs);
  for (const group of ['hips', 'spine', 'head', 'armL', 'armR', 'legL', 'legR'] as const) if (patch[group]) Object.assign(c[group], patch[group]);
  return c;
}

export function copyControls(from: Controls, to: Controls = stand()): Controls {
  return apply(to, from);
}

export const readField = (c: Controls, [group, field]: readonly [Group, string]): number => (c[group] as unknown as Numbers)[field]!;
export const writeField = (c: Controls, [group, field]: readonly [Group, string], v: number): void => {
  (c[group] as unknown as Numbers)[field] = v;
};

/** Left becomes right. */
export function mirrorPatch(p: Patch): Patch {
  const { hips, spine, head, armL, armR, legL, legR, ...both } = p;
  const flip = <T extends object>(set: T | undefined, ...names: Array<keyof T>): T | undefined => {
    if (!set) return undefined;
    const copy = { ...set };
    for (const n of names) if (typeof copy[n] === 'number') (copy[n] as number) *= -1;
    return copy;
  };
  const out: Patch = { ...both };
  const put = <K extends keyof Patch>(k: K, v: Patch[K] | undefined): void => {
    if (v) out[k] = v;
  };
  put('hips', flip(hips, 'x', 'yaw', 'roll'));
  put('spine', flip(spine, 'side', 'turn'));
  put('head', flip(head, 'tilt', 'turn'));
  put('armL', armR);
  put('armR', armL);
  put('legL', legR);
  put('legR', legL);
  return out;
}

export interface HandOptions {
  /** Direction of the fingers and of the palm: outwards, up, back. */
  point?: V3;
  palm?: V3;
  elbow?: V3;
  /** The target is glued to this body part, given at its place on a person standing straight. `thigh` = the thigh of the same side. */
  on?: 'hips' | 'chest' | 'head' | 'thigh';
  curl?: number;
  thumb?: number;
  roll?: number;
  bend?: number;
  cock?: number;
  shrug?: number;
  reach?: number;
}

/** Puts the grip point of a hand somewhere: outwards, up, back. */
export function hand(x: number, y: number, z: number, o: HandOptions = {}): Partial<ArmControl> {
  const out: Partial<ArmControl> = {
    ik: 1, x, y, z, hold: o.point || o.palm ? 1 : 0,
    onHips: o.on === 'hips' ? 1 : 0, onChest: o.on === 'chest' ? 1 : 0, onHead: o.on === 'head' ? 1 : 0, onThigh: o.on === 'thigh' ? 1 : 0,
  };
  if (o.point || o.palm) {
    const p = o.point ?? [0, 0, -1], n = o.palm ?? [-1, 0, 0];
    Object.assign(out, { px: p[0], py: p[1], pz: p[2], nx: n[0], ny: n[1], nz: n[2] });
  }
  if (o.elbow) Object.assign(out, { ex: o.elbow[0], ey: o.elbow[1], ez: o.elbow[2] });
  for (const k of ['curl', 'thumb', 'roll', 'bend', 'cock', 'shrug', 'reach'] as const) if (o[k] !== undefined) out[k] = o[k];
  return out;
}

/**
 * A hand closed around a stick: `axis` = direction of the stick on the thumb side, `palm` = where the palm faces.
 * A pistol grip has its axis upwards, a railing or a handlebar sideways.
 */
export function gripOn(x: number, y: number, z: number, axis: V3, palm: V3, o: Omit<HandOptions, 'point' | 'palm'> = {}): Partial<ArmControl> {
  const [ax, ay, az] = axis, [nx, ny, nz] = palm;
  return hand(x, y, z, { curl: 0.85, thumb: 0.75, ...o, palm, point: [ny * az - nz * ay, nz * ax - nx * az, nx * ay - ny * ax] });
}

/** Back to plain angles for an arm that held something. */
export function free(angles: Partial<ArmControl> = {}): Partial<ArmControl> {
  const { raise, out, twist, elbow, roll, bend, cock, shrug, reach, curl, thumb } = relaxedArm();
  return { ik: 0, hold: 0, raise, out, twist, elbow, roll, bend, cock, shrug, reach, curl, thumb, ...angles };
}

/** A leg moved by angles (in the air, sitting, lying). */
export function swingLeg(angles: Partial<LegControl> = {}): Partial<LegControl> {
  return { ik: 0, raise: 0, out: 2, turn: 6, knee: 5, foot: 0, spin: 0, tilt: 0, toes: 0, ...angles };
}

/** A foot on the ground: outwards, back. */
export function plant(x: number, z: number, o: Partial<LegControl> = {}): Partial<LegControl> {
  return { ik: 1, x, y: 0, z, pitch: 0, yaw: 8, tilt: 0, kneeOut: 0, kneeUp: 0, contact: 1, toes: 0, ...o };
}
