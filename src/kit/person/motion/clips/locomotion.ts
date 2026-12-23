/** Moving on foot. Numbers after Perry (walking) and Novacheck (running); one table line per manner of going. */
import type { ClipDef } from '../clip.ts';
import { gait, type GaitSpec } from '../gait.ts';

const WALK: GaitSpec = {
  speed: 1.35, cycle: 1.07, stance: 0.62, ahead: 0.35, width: 0.055, toeOut: 7,
  strike: 21, flat: 0.17, heelOff: 0.5, pushOff: 66, knee: 62, kneeAt: 0.27, thigh: 29, thighAt: 0.64,
  sink: 0.001, clear: 0.012, bounce: 0.021, top: 0.33, sway: 0.021, surge: 0.01, twist: 5, drop: 4.5, tilt: 3,
  bend: 3, shoulders: 5, nod: 3, arms: { mean: -3, swing: 19, elbow: 13, elbowSwing: 17 },
};

const RUN: GaitSpec = {
  speed: 3.4, cycle: 0.72, stance: 0.34, ahead: 0.225, width: 0.04, toeOut: 5,
  strike: 6, flat: 0.18, heelOff: 0.4, pushOff: 72, knee: 96, kneeAt: 0.47, thigh: 47, thighAt: 0.66,
  sink: 0.007, clear: 0.02, bounce: 0.034, top: 0.415, sway: 0.01, twist: 6, drop: 5, tilt: 7,
  bend: 10, shoulders: 10, nod: 3, arms: { mean: -14, swing: 30, elbow: 84, elbowSwing: 16, out: 12, twist: 4, roll: 8, curl: 0.6 },
};

const go = (spec: GaitSpec): ClipDef => ({ seconds: spec.cycle, loop: true, speed: spec.speed, author: gait(spec) });

export const LOCOMOTION = {
  walk: go(WALK),
  run: go(RUN),
} satisfies Record<string, ClipDef>;
