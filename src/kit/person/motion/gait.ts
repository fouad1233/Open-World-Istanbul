/**
 * Walking and running from numbers of gait analysis instead of recordings.
 *
 * On the ground a leg is solved from the foot: heel, ball and toe tip are fixed points that travel backwards with exactly
 * the speed of the clip, so a foot cannot slide. In the air the joint angles run through the peaks known from normal gait
 * and join the stance with equal value and slope. Phase 0 = left foot strikes, 0.5 = right foot strikes.
 */
import type { ArmControl, Controls, LegControl } from './controls.ts';
import { stand } from './controls.ts';
import { bump, hermite, ramp, wave } from './curves.ts';
import { createPose } from './pose.ts';
import { B, soleHeights, type Rig } from './rig.ts';
import { readLeg, rollFoot, Solver } from './solve.ts';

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
  /** Least height of the sole when it passes the ground, metres; the swing bends more until it is reached. */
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
  /** Changes on top: what the arms carry, a limp, a glance. */
  finish?: (c: Controls, u: number) => void;
}

interface LegAngles { raise: number; out: number; turn: number; knee: number; foot: number; toes: number; tilt: number }
const noAngles = (): LegAngles => ({ raise: 0, out: 0, turn: 0, knee: 0, foot: 0, toes: 0, tilt: 0 });

interface Swing {
  /** Height of the hips that lets the stance leg reach the ground. */
  lift: number;
  /** Angles at toe-off and strike, and their change over the swing. */
  off: LegAngles; offSlope: LegAngles; on: LegAngles; onSlope: LegAngles;
  /** Extra degrees of thigh that keep the toes off the ground; the knee gets twice as much. */
  extra: number;
}

export function gait(spec: GaitSpec): (c: Controls, u: number, rig: Rig) => void {
  const known = new WeakMap<Rig, Swing>();
  return (c, u, rig) => {
    let swing = known.get(rig);
    if (!swing) known.set(rig, (swing = prepareSwing(spec, rig)));
    body(c, u, spec, swing.lift);
    leg(c.legL, u % 1, spec, swing);
    leg(c.legR, (u + 0.5) % 1, spec, swing);
    spec.finish?.(c, u);
  };
}

/** Everything but the legs. */
function body(c: Controls, u: number, g: GaitSpec, lift: number): void {
  const mid = g.stance / 2, { hips, spine, head } = c;
  hips.x = -g.sway * wave(u, 1, mid);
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

function leg(l: LegControl, u: number, g: GaitSpec, swing: Swing): void {
  if (u < g.stance) return stanceLeg(l, u, g);
  const t = (u - g.stance) / (1 - g.stance), { off, offSlope, on, onSlope } = swing;
  const through = (k: keyof LegAngles, peak: number, at: number): number =>
    t < at ? hermite(t / at, off[k], offSlope[k] * at, peak, 0) : hermite((t - at) / (1 - at), peak, 0, on[k], onSlope[k] * (1 - at));
  const straight = (k: keyof LegAngles): number => hermite(t, off[k], offSlope[k] * 0.3, on[k], onSlope[k] * 0.3);
  const extra = swing.extra * bump(t, 0.02, 0.86);
  l.ik = 0;
  l.shoe = g.shoe ?? 0;
  l.raise = through('raise', g.thigh, g.thighAt) + extra;
  l.knee = Math.max(1, through('knee', g.knee, g.kneeAt) + 2 * extra);
  l.foot = through('foot', 4 - l.shoe, 0.33);
  l.out = straight('out');
  l.turn = straight('turn');
  l.tilt = straight('tilt');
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
    const out = noAngles();
    body(c, u, g, lift);
    stanceLeg(c.legL, u, g);
    solver.solve(c, pose);
    readLeg(pose, 'l', out);
    return out;
  };
  const step = 0.002, off = at(g.stance), before = at(g.stance - step), on = at(0), after = at(step);
  const slope = (a: LegAngles, b: LegAngles, scale: number): LegAngles => {
    const out = noAngles();
    for (const key of Object.keys(out) as Array<keyof LegAngles>) out[key] = ((b[key] - a[key]) / step) * (1 - g.stance) * scale;
    return out;
  };
  // At the strike the ground stops the leg: the slope really breaks there.
  const swing: Swing = { lift, off, on, offSlope: slope(before, off, 1), onSlope: slope(on, after, 0.25), extra: 0 };
  // The calf lets go after the push: the foot does not keep pointing further down.
  swing.offSlope.foot *= 0.35;
  swing.onSlope.foot = 0;
  const heights = { l: 0, r: 0 };
  const clearance = (): number => {
    let low = Infinity;
    for (let t = 0.12; t <= 0.9; t += 0.03) {
      const u = g.stance + t * (1 - g.stance);
      body(c, u, g, lift);
      leg(c.legL, u, g, swing);
      solver.solve(c, pose);
      soleHeights(heights, pose, rig);
      // Close to the strike the foot has to come down.
      low = Math.min(low, heights.l / k + g.clear * ramp(t, 0.75, 0.95));
    }
    return low;
  };
  for (let round = 0; round < 24 && clearance() < g.clear; round++) swing.extra += 1;
  return swing;
}
