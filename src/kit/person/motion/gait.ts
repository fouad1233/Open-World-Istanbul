/**
 * Walking and running from numbers of gait analysis instead of recordings.
 *
 * On the ground a leg is solved from the foot: heel, ball and toe tip are fixed points that travel backwards with exactly
 * the speed of the clip, so a foot cannot slide. In the air the joint angles run through the peaks known from normal gait
 * and join the stance with equal value and slope. Phase 0 = left foot strikes, 0.5 = right foot strikes.
 */
import type { ClipDef, Step } from './clip.ts';
import type { ArmControl, Controls, LegControl } from './controls.ts';
import { stand } from './controls.ts';
import { hermite, ramp, wave } from './curves.ts';
import { moveFoot, readPose } from './ik.ts';
import { createPose } from './pose.ts';
import { B, soleHeights, type Rig } from './rig.ts';
import { readLeg, rollFoot, Solver, type LegAngles } from './solve.ts';

export interface GaitSpec {
  /** Metres per second and seconds for two steps on the reference body. */
  speed: number;
  cycle: number;
  /** Share of the cycle a foot stays on the ground: above 0.5 = walking, below = running. */
  stance: number;
  /** Where the foot strikes, metres in front of the hips. */
  ahead: number;
  /** Feet: metres from the midline, degrees turned out. */
  width: number;
  toeOut: number;
  /** Sole at the strike (degrees, + = heel first), share of the stance until it is flat, until the heel lifts, heel-up angle at the end. */
  strike: number;
  flat: number;
  heelOff: number;
  pushOff: number;
  /** Highest knee bend and thigh raise in the air, degrees, and when they come (share of the swing). */
  knee: number;
  kneeAt: number;
  thigh: number;
  thighAt: number;
  /** Metres below the tallest hips the stance allows: bent knees. */
  sink: number;
  /** Least height of the sole when it passes the ground, metres; the leg bends more where the peaks alone are lower. */
  clear: number;
  /** Hips: up and down, side to side, forth and back (metres, half of the full range); phase of the highest point. */
  bounce: number;
  top: number;
  sway: number;
  surge?: number;
  /** Hips: turn with the stride, drop to the free side, constant forward tilt (degrees). */
  twist: number;
  drop: number;
  tilt: number;
  /** Trunk: lean forward, counter-turn of the shoulders, look down. */
  bend: number;
  shoulders: number;
  nod: number;
  arms: { mean: number; swing: number; elbow: number; elbowSwing: number; out?: number; twist?: number; roll?: number; curl?: number };
  /** Slope of the sole in high heels, degrees. */
  shoe?: number;
  /** Double steps in one clip, for things that happen less often than every step. */
  cycles?: number;
  /** Changes on top: what the arms carry, a limp, a glance. `u` = phase of the double step, `whole` = phase of the clip. */
  finish?: (c: Controls, u: number, whole: number) => void;
}

const noAngles = (): LegAngles => ({ raise: 0, out: 0, turn: 0, knee: 0, foot: 0, tilt: 0, spin: 0, toes: 0 });

interface Swing {
  /** Height of the hips that lets the stance leg reach the ground. */
  lift: number;
  /** Angles at toe-off and strike, and their change over the swing. */
  off: LegAngles; offSlope: LegAngles; on: LegAngles; onSlope: LegAngles;
  /** Angles through the air at equal steps, corrected for the ground. */
  air: LegAngles[];
}

/** A clip that walks by this spec. */
export function gaitClip(spec: GaitSpec, more: Partial<ClipDef> = {}): ClipDef {
  const n = spec.cycles ?? 1;
  const steps = Array.from({ length: n * 2 }, (_, i): Step => ({ foot: i % 2 ? 'r' : 'l', at: i / (n * 2) }));
  return { seconds: spec.cycle * n, loop: true, speed: spec.speed, cycles: n, steps, author: gait(spec), ...more };
}

function gait(spec: GaitSpec): (c: Controls, u: number, rig: Rig) => void {
  const known = new WeakMap<Rig, Swing>();
  return (c, whole, rig) => {
    const u = (whole * (spec.cycles ?? 1)) % 1;
    let swing = known.get(rig);
    if (!swing) known.set(rig, (swing = prepareSwing(spec, rig)));
    body(c, u, spec, swing.lift);
    leg(c.legL, u % 1, spec, swing);
    leg(c.legR, (u + 0.5) % 1, spec, swing);
    spec.finish?.(c, u, whole);
  };
}

/** Everything but the legs. */
function body(c: Controls, u: number, g: GaitSpec, lift: number): void {
  const mid = g.stance / 2, { hips, spine, head } = c;
  hips.x = -g.sway * wave(u, 1, mid);
  hips.tall = 0;
  hips.y = lift + g.bounce * wave(u, 2, g.top);
  hips.z = (g.surge ?? 0.008) * wave(u, 2, g.top - 0.125);
  hips.yaw = -g.twist * wave(u, 1, 0.02);
  hips.roll = -g.drop * wave(u, 1, 0.16);
  hips.pitch = g.tilt + 1.2 * wave(u, 2, 0.1);
  spine.turn = g.shoulders * wave(u, 1, 0.045) - hips.yaw;
  spine.side = -hips.roll * 1.2;
  spine.bend = g.bend - g.tilt + 1.3 * wave(u, 2, 0.13);
  head.nod = g.nod + 0.9 * wave(u, 2, 0.2);
  head.turn = 0.12 * g.shoulders * wave(u, 1, 0.1);
  head.tilt = 0.6 * wave(u, 1, 0.3);
  armSwing(c.armL, u, g);
  armSwing(c.armR, u + 0.5, g);
}

/** An arm swings against the leg of its own side: farthest back when that foot strikes. */
function armSwing(a: ArmControl, u: number, g: GaitSpec): void {
  const s = g.arms, forward = -wave(u, 1, 0.035), late = -wave(u, 1, 0.085);
  a.raise = s.mean + s.swing * forward;
  a.elbow = s.elbow + (s.elbowSwing * (late + 1)) / 2;
  a.out = s.out ?? 6;
  a.twist = (s.twist ?? 14) + 0.25 * s.swing * (forward + 1);
  a.roll = s.roll ?? 16;
  a.bend = 5 - 0.12 * s.swing * wave(u, 1, 0.3);
  a.cock = 0.1 * s.swing * late;
  a.curl = s.curl ?? 0.34;
}

const AIR_STEPS = 40;
const ANGLES = Object.keys(noAngles()) as Array<keyof LegAngles>;

function leg(l: LegControl, u: number, g: GaitSpec, { air }: Swing): void {
  if (u < g.stance) return stanceLeg(l, u, g);
  const f = ((u - g.stance) / (1 - g.stance)) * AIR_STEPS, i = Math.min(AIR_STEPS - 1, Math.floor(f)), t = f - i;
  const before = air[Math.max(0, i - 1)]!, a = air[i]!, b = air[i + 1]!, after = air[Math.min(AIR_STEPS, i + 2)]!;
  l.ik = 0;
  l.shoe = g.shoe ?? 0;
  for (const k of ANGLES) l[k] = hermite(t, a[k], (b[k] - (i ? before[k] : a[k])) * (i ? 0.5 : 1), b[k], ((i + 2 <= AIR_STEPS ? after[k] : b[k]) - a[k]) * (i + 2 <= AIR_STEPS ? 0.5 : 1));
}

/** The swing as joint angles alone, t = 0..1. */
function airLeg(l: LegControl, t: number, g: GaitSpec, { off, offSlope, on, onSlope }: Omit<Swing, 'air'>): void {
  const through = (k: keyof LegAngles, peak: number, at: number): number =>
    t < at ? hermite(t / at, off[k], offSlope[k] * at, peak, 0) : hermite((t - at) / (1 - at), peak, 0, on[k], onSlope[k] * (1 - at));
  const straight = (k: keyof LegAngles): number => hermite(t, off[k], offSlope[k] * 0.3, on[k], onSlope[k] * 0.3);
  l.ik = 0;
  l.shoe = g.shoe ?? 0;
  l.raise = through('raise', g.thigh, g.thighAt);
  l.knee = Math.max(1, through('knee', Math.max(g.knee, on.knee), g.kneeAt));
  l.foot = through('foot', 4 - l.shoe, 0.33);
  l.out = straight('out');
  l.turn = straight('turn');
  l.tilt = straight('tilt');
  l.spin = straight('spin');
  l.toes = off.toes + (l.shoe - off.toes) * ramp(t, 0, 0.32) + (on.toes - l.shoe) * ramp(t, 0.5, 1);
}

function stanceLeg(l: LegControl, u: number, g: GaitSpec): void {
  const s = u / g.stance;
  l.ik = 1;
  l.contact = 1;
  l.shoe = g.shoe ?? 0;
  l.x = g.width;
  l.y = 0;
  l.z = -g.ahead + g.speed * g.cycle * u;
  l.yaw = g.toeOut;
  l.tilt = 0;
  l.kneeOut = 0;
  l.pitch = s < g.flat ? g.strike * (1 - ramp(s, 0, g.flat)) : s > g.heelOff ? -g.pushOff * ((s - g.heelOff) / (1 - g.heelOff)) ** 1.9 : 0;
  l.toes = Math.max(0, l.pitch) * 0.7;
}

function prepareSwing(g: GaitSpec, rig: Rig): Swing {
  const c = stand(), solver = new Solver(rig), pose = createPose(), k = rig.scale;
  const place = { x: 0, y: 0, z: 0, toes: 0 };
  const thigh = B['thigh.l'] * 3, P = solver.positions;
  const reach = -(rig.rest[thigh + 4]! + rig.rest[thigh + 7]!) * 0.9992;
  let lift = Infinity;
  for (let i = 0; i <= 60; i++) {
    const u = (i / 60) * g.stance;
    body(c, u, g, 0);
    stanceLeg(c.legL, u, g);
    solver.solve(c, pose);
    const l = c.legL;
    rollFoot(place, rig, l.x * k, l.y * k, l.z * k, l.yaw, l.pitch, 1, l.shoe);
    const flat = Math.hypot(place.x + P[thigh]!, place.z - P[thigh + 2]!);
    lift = Math.min(lift, (place.y + Math.sqrt(Math.max(0, reach * reach - flat * flat)) - P[thigh + 1]!) / k);
  }
  lift -= g.sink;
  const at = (u: number): LegAngles => {
    body(c, u, g, lift);
    stanceLeg(c.legL, u, g);
    solver.solve(c, pose);
    return readLeg(pose, 'l', noAngles());
  };
  const step = 0.002, off = at(g.stance), before = at(g.stance - step), on = at(0), after = at(step);
  const slope = (a: LegAngles, b: LegAngles, scale: number): LegAngles => {
    const out = noAngles();
    for (const key of Object.keys(out) as Array<keyof LegAngles>) out[key] = ((b[key] - a[key]) / step) * (1 - g.stance) * scale;
    return out;
  };
  // At the strike the ground stops the leg: the slope really breaks there.
  const swing = { lift, off, on, offSlope: slope(before, off, 1), onSlope: slope(on, after, 0.25) };
  // The calf lets go after the push: the foot does not keep pointing further down.
  swing.offSlope.foot *= 0.35;
  swing.onSlope.foot = 0;
  // How much is missing to the wanted height, spread to a smooth hump, then lifted by inverse kinematics.
  const inAir = (i: number): void => {
    const t = i / AIR_STEPS;
    body(c, g.stance + t * (1 - g.stance), g, lift);
    airLeg(c.legL, t, g, swing);
    solver.solve(c, pose);
  };
  const missing = new Float64Array(AIR_STEPS + 1), heights = { l: 0, r: 0 };
  for (let i = 1; i < AIR_STEPS; i++) {
    inAir(i);
    soleHeights(heights, pose, rig);
    const t = i / AIR_STEPS;
    missing[i] = Math.max(0, g.clear * k * ramp(t, 0, 0.2) * (1 - ramp(t, 0.8, 1)) - heights.l);
  }
  spread(missing);
  const air = Array.from({ length: AIR_STEPS + 1 }, (_, i) => {
    inAir(i);
    if (missing[i]! > 1e-5) {
      readPose(pose, rig);
      moveFoot(pose, rig, 'l', 0, missing[i]!, 0);
    }
    return readLeg(pose, 'l', noAngles());
  });
  return { ...swing, air };
}

/** Widens and softens a curve without lowering its peaks; the ends stay zero. */
function spread(values: Float64Array): void {
  const n = values.length, copy = new Float64Array(n);
  for (let round = 0; round < 3; round++) {
    copy.set(values);
    for (let i = 1; i < n - 1; i++) values[i] = Math.max(copy[i - 1]!, copy[i]!, copy[i + 1]!);
  }
  for (let round = 0; round < 8; round++) {
    copy.set(values);
    for (let i = 1; i < n - 1; i++) values[i] = (copy[i - 1]! + 2 * copy[i]! + copy[i + 1]!) / 4;
  }
}
