/** Moving on foot. Numbers after Perry (walking) and Novacheck (running); one block per manner of going. */
import type { ClipDef } from '../clip.ts';
import { apply, hand, plant } from '../controls.ts';
import { drift, plateau, wave } from '../curves.ts';
import { gaitClip, type GaitSpec } from '../gait.ts';

export const WALK: GaitSpec = {
  speed: 1.35, cycle: 1.07, stance: 0.62, ahead: 0.35, width: 0.055, toeOut: 7,
  strike: 21, flat: 0.17, heelOff: 0.5, pushOff: 66, knee: 62, kneeAt: 0.27, thigh: 29, thighAt: 0.64,
  sink: 0.001, clear: 0.012, bounce: 0.021, top: 0.33, sway: 0.021, surge: 0.01, twist: 5, drop: 4.5, tilt: 3,
  bend: 3, shoulders: 5, nod: 3, arms: { mean: -3, swing: 19, elbow: 13, elbowSwing: 17 },
};

const TIRED: GaitSpec = {
  ...WALK, speed: 0.95, cycle: 1.26, stance: 0.65, ahead: 0.285, width: 0.07, toeOut: 11,
  strike: 11, pushOff: 52, knee: 54, thigh: 25, sink: 0.009, clear: 0.008, bounce: 0.014, sway: 0.032, twist: 4, drop: 5.5, tilt: 1,
  bend: 13, shoulders: 3, nod: 17, arms: { mean: 7, swing: 8, elbow: 11, elbowSwing: 5, twist: 24, roll: 30, curl: 0.4 },
  finish: (c, u) => {
    // Shoulders hang forward, the head rolls with every step.
    apply(c, { arms: { reach: 9, shrug: -4 } });
    c.head.tilt += 2.5 * wave(u, 1, 0.42);
  },
};

const BRISK: GaitSpec = {
  ...WALK, speed: 1.85, cycle: 0.94, stance: 0.59, ahead: 0.42, width: 0.045,
  strike: 24, pushOff: 69, knee: 64, thigh: 35, sink: 0.004, bounce: 0.024, twist: 8, drop: 5, tilt: 4,
  bend: 6, shoulders: 8, nod: 2, arms: { mean: -3, swing: 30, elbow: 30, elbowSwing: 32, curl: 0.5 },
};

const ELDER: GaitSpec = {
  ...WALK, speed: 0.74, cycle: 1.2, stance: 0.68, ahead: 0.215, width: 0.08, toeOut: 15,
  strike: 7, flat: 0.12, heelOff: 0.62, pushOff: 40, knee: 48, thigh: 25, sink: 0.03, clear: 0.008, bounce: 0.008, sway: 0.03, surge: 0.004, twist: 2.5, drop: 2, tilt: -3,
  bend: 24, shoulders: 3, nod: 9, arms: { mean: 6, swing: 8, elbow: 30, elbowSwing: 6, out: 10, twist: 20, roll: 25, curl: 0.45 },
  finish: (c) => {
    apply(c, { arms: { reach: 8 } });
  },
};

/** The evening walk of retired men: slow, belly first, one hand holding the other behind the back. */
const STROLL: GaitSpec = {
  ...WALK, speed: 0.92, cycle: 1.24, stance: 0.65, ahead: 0.275, width: 0.07, toeOut: 14, cycles: 4,
  strike: 13, pushOff: 52, knee: 55, thigh: 25, sink: 0.003, bounce: 0.015, sway: 0.03, twist: 4, drop: 4, tilt: 1, bend: -1, shoulders: 3, nod: 4,
  finish: (c, _u, whole) => {
    apply(c, {
      armR: hand(0.0, 0.955, 0.175, { on: 'hips', point: [-0.9, -0.35, 0.1], palm: [0, 0.25, 1], elbow: [0.75, -0.3, 0.6], curl: 0.12 }),
      armL: hand(-0.01, 0.925, 0.2, { on: 'hips', point: [-0.8, -0.6, 0.12], palm: [0, 0.1, 1], elbow: [0.75, -0.3, 0.6], curl: 0.5, thumb: 0.6 }),
    });
    c.head.turn += 26 * plateau(whole, 0.05, 0.13, 0.27, 0.35) - 30 * plateau(whole, 0.52, 0.62, 0.78, 0.88);
    c.head.nod += 2 * drift(whole);
  },
};

const HEELS: GaitSpec = {
  ...WALK, speed: 1.2, cycle: 0.98, stance: 0.63, ahead: 0.325, width: 0.018, toeOut: 4, shoe: 24,
  strike: 9, flat: 0.12, heelOff: 0.52, pushOff: 40, knee: 60, thigh: 30, sink: 0.006, bounce: 0.018, sway: 0.03, twist: 9, drop: 8, tilt: 5,
  bend: -1, shoulders: 7, nod: -1, arms: { mean: -4, swing: 18, elbow: 16, elbowSwing: 12, out: 10, twist: 2, roll: 4, curl: 0.22 },
};

export const RUN: GaitSpec = {
  speed: 3.4, cycle: 0.72, stance: 0.34, ahead: 0.225, width: 0.04, toeOut: 5,
  strike: 6, flat: 0.18, heelOff: 0.4, pushOff: 72, knee: 96, kneeAt: 0.47, thigh: 47, thighAt: 0.66,
  sink: 0.007, clear: 0.02, bounce: 0.034, top: 0.415, sway: 0.01, twist: 6, drop: 5, tilt: 7,
  bend: 10, shoulders: 10, nod: 3, arms: { mean: -14, swing: 30, elbow: 84, elbowSwing: 16, out: 12, twist: 4, roll: 8, curl: 0.6 },
};

const JOG: GaitSpec = {
  ...RUN, speed: 2.5, cycle: 0.76, stance: 0.4, ahead: 0.235, knee: 78, thigh: 38, sink: 0.01, bounce: 0.03, bend: 6, tilt: 5, shoulders: 7,
  arms: { ...RUN.arms, mean: -10, swing: 20, elbow: 80, elbowSwing: 10 },
};

const SPRINT: GaitSpec = {
  ...RUN, speed: 7, cycle: 0.5, stance: 0.25, ahead: 0.27, width: 0.03, strike: -7, flat: 0.25, heelOff: 0.42, pushOff: 74,
  knee: 122, kneeAt: 0.43, thigh: 74, thighAt: 0.67, sink: 0.012, clear: 0.05, bounce: 0.026, top: 0.37, twist: 9, drop: 4, tilt: 11, bend: 17, shoulders: 13, nod: 6,
  arms: { mean: -8, swing: 50, elbow: 82, elbowSwing: 22, out: 12, twist: -2, roll: 0, curl: 0.45 },
};

/** Panic: a sprint with wild arms and a look over the shoulder. */
const FLEE: GaitSpec = {
  ...SPRINT, speed: 5.4, cycle: 0.55, stance: 0.29, ahead: 0.28, knee: 112, thigh: 62, cycles: 4, bend: 20, bounce: 0.034, sway: 0.02,
  arms: { mean: 14, swing: 38, elbow: 88, elbowSwing: 30, out: 26, twist: 8, roll: 20, curl: 0.1 },
  finish: (c, u, whole) => {
    const back = plateau(whole, 0.3, 0.42, 0.56, 0.68);
    c.head.turn += 62 * back;
    c.head.nod -= 6 * back;
    c.spine.turn += 16 * back;
    apply(c, { arms: { shrug: 9 } });
    c.armL.raise += 10 * wave(u, 1, 0.7) + 14 * wave(whole, 1, 0.2);
    c.armR.raise += 10 * wave(u, 1, 0.2) - 14 * wave(whole, 1, 0.2);
    c.head.jaw = 12;
  },
};

const CREEP: GaitSpec = {
  ...WALK, speed: 1.15, cycle: 1.08, stance: 0.62, ahead: 0.37, width: 0.085, toeOut: 9,
  strike: 6, flat: 0.12, heelOff: 0.12, pushOff: 60, knee: 104, kneeAt: 0.35, thigh: 78, thighAt: 0.6, sink: 0.27, clear: 0.03, bounce: 0.01, sway: 0.03, twist: 8, drop: 2, tilt: 18,
  bend: 44, shoulders: 6, nod: 6, arms: { mean: 16, swing: 15, elbow: 62, elbowSwing: 14, out: 14, twist: 10, roll: 20, curl: 0.5 },
};

export const LOCOMOTION = {
  walk: gaitClip(WALK),
  'walk.tired': gaitClip(TIRED),
  'walk.brisk': gaitClip(BRISK),
  'walk.elder': gaitClip(ELDER),
  'walk.stroll': gaitClip(STROLL),
  'walk.heels': gaitClip(HEELS),
  run: gaitClip(RUN),
  'run.jog': gaitClip(JOG),
  sprint: gaitClip(SPRINT),
  flee: gaitClip(FLEE),
  'crouch.walk': gaitClip(CREEP),
  crouch: {
    seconds: 5, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, {
        hips: { x: 0.012 * drift(u), y: -0.27 + 0.006 * wave(u, 2), z: 0.03, pitch: 20 },
        spine: { bend: 30 + 1.5 * wave(u, 2, 0.4), turn: -6 }, head: { nod: 2, turn: 24 * plateau(u, 0.1, 0.18, 0.34, 0.42) - 26 * plateau(u, 0.55, 0.65, 0.8, 0.9) },
        legL: plant(0.14, -0.2, { yaw: 10 }), legR: plant(0.13, 0.2, { yaw: 14, pitch: -34 }),
        arms: { raise: 24, out: 14, elbow: 66, twist: 14, roll: 20, curl: 0.5 },
      });
    },
  },
} satisfies Record<string, ClipDef>;
