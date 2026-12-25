/** How somebody of a certain height sits in a certain seat: as upright as the roof allows, feet on the floor, hands on the wheel. */
import type { SeatDef } from '@contracts';
import type { SeatRoom } from '@contracts/ext/vehicles.ts';
import { bendBack, type Seating } from '@kit/person/motion/clips/seated.ts';
import { B, createPose, REFERENCE_RIG, sampleClip, bakeClip, CLIPS, solveSkeleton, type Pose } from '@kit/person/motion/index.ts';
import { FRONT_FROM, ROOF_FROM, STEP } from './seat-room.ts';

/** Metres from the origin of a sitting figure up to the seat. */
export const LAP = 0.3;
/** Height of the body the clips are written for. */
const REFERENCE = 1.75;
const RAD = Math.PI / 180;

export interface Posture extends Seating {
  /** Metres somebody far away, who only has the clip, has to be moved down until the head is inside. */
  readonly drop: number;
}

/** Outline of a head with a cap seen from the head joint: up, back. */
const HEAD: ReadonlyArray<readonly [number, number]> = [[0.215, -0.02], [0.2, -0.1], [0.165, -0.2], [0.205, 0.05], [0.18, 0.1], [0.1, 0.135]];
/** Air over the cap. */
const AIR = 0.026;
const RECLINE = [0, 5, 10, 15, 20, 25], BEND = [0, 9, 18], NOD = [0, 9, 18, 27];
const SINK = [0, 0.02, 0.04, 0.06, 0.08, 0.1, 0.13, 0.16, 0.2, 0.24], SLIDE = [0, 0.03, 0.06, 0.1, 0.14, 0.18, -0.04];

const table = (list: readonly number[], from: number, at: number): number => {
  const i = Math.max(0, Math.min(list.length - 1, (at - from) / STEP)), a = Math.floor(i), b = Math.ceil(i);
  // Next to an opening counts the frame of it.
  return list[a]! > 8 || list[b]! > 8 ? Math.min(list[a]!, list[b]!) : list[a]! + (list[b]! - list[a]!) * (i - a);
};

const poses = new Map<string, Pose>();
function basePose(clip: 'sit-drive' | 'sit-ride' | 'idle'): Pose {
  let pose = poses.get(clip);
  if (!pose) {
    poses.set(clip, (pose = createPose()));
    sampleClip(pose, bakeClip(clip, { ...CLIPS[clip], fps: 1 }, REFERENCE_RIG), 0);
  }
  return pose;
}

const P = new Float64Array(26 * 3), W = new Float64Array(26 * 4), bent = createPose();

/** Metres the head goes through the roof when the body stands `y` higher and `z` further back. */
function through(room: SeatRoom, head: ReadonlyArray<readonly [number, number]>, y: number, z: number): number {
  let deep = -Infinity;
  for (const [hy, hz] of head) deep = Math.max(deep, hy + y + AIR - table(room.roof, ROOF_FROM, hz + z));
  return deep;
}

/** Metres the face or the peak of the cap is in the head restraint in front. */
function bump(room: SeatRoom, head: ReadonlyArray<readonly [number, number]>, y: number, z: number): number {
  const [hy, hz] = head[2]!;
  return room.front.length ? Math.max(0, table(room.front, FRONT_FROM, hy + y) - hz - z, table(room.front, FRONT_FROM, hy + y - 0.12) - hz - z - 0.05) : 0;
}

/** Height and depth of the head outline over the seat, metres of the world. */
function headAt(clip: 'sit-drive' | 'sit-ride' | 'idle', size: number, bend: Pick<Seating, 'recline' | 'bend' | 'nod'>): Array<readonly [number, number]> {
  bent.set(basePose(clip));
  bendBack(bent, bend);
  solveSkeleton(bent, REFERENCE_RIG, P, W, 6);
  const i = B.head * 3, q = B.head * 4, lap = clip === 'idle' ? 0 : LAP;
  // Turn of the head about x; its turn to the side changes nothing here.
  const a = 2 * Math.atan2(W[q]!, W[q + 3]!), c = Math.cos(a), s = Math.sin(a);
  return HEAD.map(([y, z]) => [(P[i + 1]! + y * c - z * s - lap) * size, (P[i + 2]! + y * s + z * c) * size]);
}

interface Bent { angles: Pick<Seating, 'recline' | 'bend' | 'nod'>; at: ReadonlyArray<readonly [number, number]>; cost: number; back: number }
const bents = new Map<string, Bent[]>();
function headsOf(clip: string, height: number, make: () => Bent[]): Bent[] {
  const key = `${clip}/${height}`, list = bents.get(key) ?? make();
  bents.set(key, list);
  return list;
}

/** Legs in the plane of the knees. Cost of toes, knees and shins in walls, and the best place of the ankles. */
function legs(room: SeatRoom, size: number, hipY: number, hipZ: number, usual: number, best: { cost: number; z: number; y: number; tight: number }): void {
  const thigh = 0.428 * size, shin = 0.42 * size, floor = Math.max(-0.62, room.floor ?? -0.45);
  best.cost = Infinity;
  // With room for the feet nobody drives with the knees at the chin.
  const closest = table(room.front, FRONT_FROM, floor + 0.08) < -0.8 ? -0.57 : -0.32;
  for (let i = 0; i <= 17; i++) {
    const z = closest - i * 0.05, y = floor + 0.095 * size, dy = y - hipY, dz = z - hipZ, d = Math.hypot(dy, dz);
    if (d > thigh + shin - 0.004) break;
    const bend = Math.acos(Math.min(1, (thigh * thigh + d * d - shin * shin) / (2 * thigh * d))), a = Math.atan2(dy, -dz) + bend, ky = hipY + thigh * Math.sin(a), kz = hipZ - thigh * Math.cos(a);
    const wall = (h: number, reach: number): number => Math.max(0, table(room.front, FRONT_FROM, h) - reach);
    const toes = Math.max(wall(y - 0.03, z - 0.2 * size), wall(y + 0.04, z - 0.17 * size)), knee = Math.max(wall(ky + 0.04, kz - 0.05 * size), wall(ky, kz - 0.075 * size), wall((ky + y) / 2, (kz + z) / 2 - 0.06 * size));
    const w = room.wheel, rim = w ? Math.max(0, hipY + (ky - hipY) * Math.min(1, (hipZ - w.at[2]) / (hipZ - kz)) + 0.08 * size - (w.at[1] - w.up[1] * Math.sqrt(Math.max(0, w.radius ** 2 - 0.0121)))) : 0;
    const cost = toes * 20 + knee * 90 + rim * 60 + Math.abs(z - usual) * 3;
    if (cost < best.cost) Object.assign(best, { cost, z, y, tight: rim + knee });
  }
}

const known = new WeakMap<SeatRoom, Map<number, Posture>>();

/** Without a measured `room` people sit as the clip has them. Every copy of a vehicle shares the answer, to two centimetres of height. */
export function postureOf(room: SeatRoom | undefined, pose: SeatDef['pose'], height: number): Posture | null {
  if (!room) return null;
  let heights = known.get(room);
  if (!heights) known.set(room, (heights = new Map()));
  const tall = Math.ceil(height * 50) / 50, posture = heights.get(tall) ?? fit(room, pose, tall);
  heights.set(tall, posture);
  return posture;
}

function fit(room: SeatRoom, pose: SeatDef['pose'], height: number): Posture {
  const size = height / REFERENCE, stands = pose === 'stand', clip = stands ? 'idle' : pose, usual = (pose === 'sit-drive' ? -0.72 : -0.62) * size;
  const tuck = (free: number): number => Math.min(1, Math.max(0, (0.46 * size - free) / (0.12 * size)));
  // Away from a window that is too close to the shoulder.
  const wide = 0.32 * size, press = (free: number): number => Math.min(0.12, Math.max(0, wide - free)), aside = press(room.shoulders[0]) - press(room.shoulders[1]);
  const drop = Math.min(0.45, Math.max(0, through(room, headAt(clip, size, { recline: 0, bend: 0, nod: 0 }), 0, 0)));
  let least = Infinity, out: Posture = { recline: 0, bend: 0, nod: 0, sink: 0, slide: 0, feet: null, wheel: null, grip: false, tuck: [0, 0], aside: 0, splay: 0, stick: room.stick === true, drop };
  // Standing people bend their knees and bow the head.
  const heads = headsOf(clip, height, () => (stands ? [0] : RECLINE).flatMap((r) => (stands ? [0, 10, 20] : BEND).flatMap((b) => NOD.map((n) => {
    const angles = { recline: r * RAD, bend: b * RAD, nod: n * RAD };
    // Metres the shoulders press into the backrest.
    const back = 0.45 * size * Math.sin(angles.recline - angles.bend / 2);
    return { angles, back, at: headAt(clip, size, angles), cost: r * 0.03 + b * 0.03 + n * 0.045 };
  }))));
  const foot = { cost: 0, z: usual, y: 0, tight: 0 };
  for (const sink of SINK) for (const slide of stands ? [0] : SLIDE) {
    if (!stands) legs(room, size, 0.095 * size - sink, -slide, usual, foot);
    const own = foot.cost + sink * 9 + Math.max(0, sink - 0.1) * 30 + Math.abs(slide) * 7;
    if (own >= least) continue;
    for (const h of heads) {
      const cost = own + h.cost + Math.max(0, h.back - slide - 0.09) * 30 + bump(room, h.at, -sink, -slide) * 100 + Math.max(0, through(room, h.at, -sink, -slide)) * 5000;
      if (cost < least) {
        least = cost;
        out = { ...h.angles, sink, slide, drop, feet: stands ? null : [foot.y + LAP, foot.z], wheel: null, grip: pose === 'sit-drive', tuck: [tuck(room.sides[0]), tuck(room.sides[1])], aside, splay: Math.min(0.09, foot.tight * 2.2), stick: room.stick === true };
      }
    }
  }
  const w = stands ? null : room.wheel;
  return w && pose === 'sit-drive' ? { ...out, wheel: { ...w, at: [w.at[0], w.at[1] + LAP, w.at[2]] } } : out;
}
