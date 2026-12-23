/**
 * Sitting. The origin is on the floor under the hips; `seat` is the height of the seat above it, so a taller or lower chair
 * only moves the origin and the feet are brought to the floor with `plantFeet`.
 */
import type { ClipDef } from '../clip.ts';
import { apply, hand, plant, swingLeg, type Controls, type Patch } from '../controls.ts';
import { drift, plateau, TAU, wave } from '../curves.ts';
import { breathe } from './stand.ts';

/** From the seat to the hip joints of somebody sitting, minus the standing height of the hip joints. */
const onSeat = (seat: number): number => seat + 0.095 - 0.935;

export const CHAIR = 0.45;
const CAR = 0.3;

/** Palms on the thighs. */
const ON_THIGHS: Patch = { arms: hand(0.085, 0.63, -0.1, { on: 'thigh', point: [-0.25, -0.96, -0.05], palm: [-0.05, 0.05, 1], elbow: [0.6, -0.5, 0.6], curl: 0.22, thumb: 0.1 }) };

/** Hands lie in the lap, one in the other. */
const IN_LAP: Patch = {
  armR: hand(-0.005, 0.745, -0.2, { point: [-0.9, -0.1, -0.4], palm: [0.05, 0.9, 0.35], elbow: [0.6, -0.6, 0.5], curl: 0.35 }),
  armL: hand(0.0, 0.715, -0.2, { point: [-0.9, 0, -0.4], palm: [0.05, 0.9, 0.35], elbow: [0.6, -0.6, 0.5], curl: 0.35 }),
};

export const onChair = (seat = CHAIR): Patch => ({
  hips: { tall: 0, y: onSeat(seat), pitch: -9 }, spine: { bend: 11 }, head: { nod: 4 },
  legL: plant(0.125, -0.41, { yaw: 9 }), legR: plant(0.135, -0.37, { yaw: 12 }),
});

/** Small life of a sitting person: breath, a shift of the weight, eyes. */
export function settle(c: Controls, u: number, breaths: number, looks = 1): void {
  breathe(c, u, breaths);
  c.hips.roll += 1.5 * drift(u, 1, 0.3);
  c.spine.side -= 2.5 * drift(u, 1, 0.3);
  c.spine.turn += 2 * drift(u, 1, 0.8);
  c.head.turn += looks * (3 * drift(u, 2) + 30 * plateau(u, 0.12, 0.2, 0.36, 0.45) - 26 * plateau(u, 0.6, 0.68, 0.84, 0.92));
  c.head.nod += looks * 2 * drift(u, 2, 0.4);
}

/** Steering wheel the driving clip is written for; `reachHand` moves the hands to the real one. Tilt = degrees the wheel leans back. */
export const DRIVE_WHEEL = { center: [0, CAR + 0.385, -0.44] as const, radius: 0.185, tilt: 24 };

/** A hand on the rim; `clock` in degrees from 3 o'clock upwards on its own side. */
function onWheel(clock: number): Patch['armL'] {
  const { center, radius, tilt } = DRIVE_WHEEL, a = (clock * Math.PI) / 180, t = (tilt * Math.PI) / 180;
  const along = Math.sin(a) * radius;
  return hand(Math.cos(a) * radius, center[1] + along * Math.cos(t), center[2] - along * Math.sin(t), {
    point: [-0.12 - 0.5 * Math.sin(a), 0.42 - 0.2 * Math.sin(a), -0.85], palm: [-0.95 * Math.cos(a), -0.8 * Math.sin(a), -0.2], elbow: [0.55, -0.8, 0.1], curl: 0.78, thumb: 0.6,
  });
}

/** Driver at rest: also the end of getting in. */
const CAR_SEAT: Patch = { hips: { tall: 0, y: onSeat(CAR), pitch: -21 }, spine: { bend: 11 }, head: { nod: 1 } };

export const DRIVING = { body: CAR_SEAT, legL: plant(0.15, -0.71, { pitch: 22, yaw: 9 }), legR: plant(0.1, -0.74, { pitch: 24, yaw: 5 }), armL: onWheel(24), armR: onWheel(24) } as const;

export const BICYCLE = { seat: 0.95, crank: [0.29, -0.2] as const, arm: 0.17, pedal: 0.115, bars: [0.25, 1.05, -0.62] as const };

export const SIT = {
  sit: {
    seconds: 11, loop: true, fps: 12, seat: CHAIR,
    author: (c, u) => {
      apply(c, { ...onChair(), ...ON_THIGHS });
      settle(c, u, 3);
    },
  },
  'sit.crossed': {
    // Leaning back, one knee over the other, the free foot swings.
    seconds: 10, loop: true, fps: 15, seat: CHAIR,
    author: (c, u) => {
      apply(c, {
        ...onChair(), ...IN_LAP, hips: { tall: 0, y: onSeat(CHAIR), z: -0.05, pitch: -20, roll: 3 }, spine: { bend: 13, side: -3 },
        legL: plant(0.06, -0.45, { yaw: 4 }), legR: swingLeg({ raise: 82, out: -19, turn: -6, knee: 74 + 6 * wave(u, 6), foot: -14 + 8 * wave(u, 6, 0.03) }),
      });
      settle(c, u, 3);
    },
  },
  'sit.forward': {
    // Elbows on the knees, hands together: waiting, watching a game, thinking.
    seconds: 10, loop: true, fps: 12, seat: CHAIR,
    author: (c, u) => {
      apply(c, {
        ...onChair(), hips: { tall: 0, y: onSeat(CHAIR), pitch: 18 }, spine: { bend: 32 }, head: { nod: 8 },
        legL: plant(0.2, -0.4, { yaw: 14 }), legR: plant(0.2, -0.36, { yaw: 14 }),
        armR: hand(0.01, 0.55, -0.6, { point: [-0.6, -0.35, -0.72], palm: [-0.6, 0.3, 0.45], elbow: [0.8, -0.6, 0.2], curl: 0.55 }),
        armL: hand(0.01, 0.535, -0.585, { point: [-0.6, -0.4, -0.7], palm: [-0.6, 0.2, 0.55], elbow: [0.8, -0.6, 0.2], curl: 0.55 }),
      });
      settle(c, u, 3, 0.8);
      c.head.nod += 12 * plateau(u, 0.45, 0.52, 0.58, 0.64);
    },
  },
  'sit-ground': {
    // Cross-legged.
    seconds: 11, loop: true, fps: 12, seat: 0,
    author: (c, u) => {
      apply(c, {
        hips: { tall: 0, y: -0.835, pitch: -14 }, spine: { bend: 22 }, head: { nod: 5 },
        legL: plant(-0.05, -0.33, { y: -0.032, tilt: -70, yaw: 24, kneeOut: 2.4, kneeUp: 0.2 }), legR: plant(-0.03, -0.215, { y: -0.032, tilt: -70, yaw: 24, kneeOut: 2.4, kneeUp: 0.2 }),
        arms: hand(0.12, 0.56, -0.09, { on: 'thigh', point: [-0.1, -0.95, 0.1], palm: [-0.1, 0.1, 1], elbow: [0.7, -0.5, 0.4], curl: 0.3 }),
      });
      settle(c, u, 3);
    },
  },
  'sit-ground.knees': {
    // Knees up, arms around them.
    seconds: 11, loop: true, fps: 12, seat: 0,
    author: (c, u) => {
      apply(c, {
        hips: { tall: 0, y: -0.835, pitch: -16 }, spine: { bend: 36 }, head: { nod: 2 },
        legL: plant(0.1, -0.43, { yaw: 8 }), legR: plant(0.11, -0.4, { yaw: 8 }),
        armR: hand(-0.03, 0.34, -0.45, { point: [-0.95, -0.1, -0.1], palm: [0, 0, 1], elbow: [0.8, 0.1, 0.3], curl: 0.4 }),
        armL: hand(-0.03, 0.31, -0.44, { point: [-0.95, -0.15, 0], palm: [0, 0, 1], elbow: [0.8, 0.1, 0.3], curl: 0.4 }),
      });
      settle(c, u, 3);
    },
  },
  'sit-ground.edge': {
    // On the quay wall, legs over the water, hands behind.
    seconds: 8, loop: true, fps: 15, seat: 0,
    author: (c, u) => {
      const dangle = 9 * wave(u, 3);
      apply(c, {
        hips: { tall: 0, y: -0.835, pitch: -17 }, spine: { bend: 13 }, head: { nod: 3 },
        legL: swingLeg({ raise: 66, knee: 76 + dangle, foot: -20, out: 5 }), legR: swingLeg({ raise: 65, knee: 72 - dangle, foot: -22, out: 6 }),
        arms: hand(0.27, 0.035, 0.24, { point: [0.55, -0.12, 0.8], palm: [0, -1, -0.1], elbow: [0.3, 0.2, 0.9], curl: 0.05, thumb: 0, shrug: 9 }),
      });
      settle(c, u, 2);
    },
  },
  'sit-drive': {
    seconds: 8, loop: true, fps: 15, seat: CAR,
    author: (c, u) => {
      const turn = 7 * drift(u, 1) + 3 * wave(u, 5);
      apply(c, {
        ...CAR_SEAT, legL: DRIVING.legL, legR: { ...DRIVING.legR, pitch: 24 + 4 * drift(u, 2) },
        armL: onWheel(24 - turn), armR: onWheel(24 + turn),
      });
      breathe(c, u, 2);
      c.head.turn += 2 * drift(u, 2) + 22 * plateau(u, 0.3, 0.34, 0.4, 0.45) - 26 * plateau(u, 0.7, 0.74, 0.79, 0.84);
      c.head.nod += 3 * plateau(u, 0.7, 0.74, 0.79, 0.84);
    },
  },
  'sit-ride': {
    // Passenger in a car, a minibus or a boat.
    seconds: 11, loop: true, fps: 12, seat: CAR,
    author: (c, u) => {
      apply(c, { ...CAR_SEAT, ...ON_THIGHS, legL: plant(0.13, -0.64, { pitch: 10, yaw: 8 }), legR: plant(0.14, -0.6, { pitch: 8, yaw: 10 }) });
      settle(c, u, 3, 1.3);
      c.spine.side += 1.5 * wave(u, 5);
      c.head.tilt -= 1.2 * wave(u, 5, 0.03);
    },
  },
  'sit-ride.motorcycle': {
    seconds: 6, loop: true, fps: 15, seat: 0.8,
    author: (c, u) => {
      apply(c, {
        hips: { tall: 0, y: onSeat(0.8), pitch: 12 }, spine: { bend: 20 }, head: { nod: 2 },
        legs: plant(0.185, -0.02, { y: 0.33, yaw: 5, kneeOut: 0.12, pitch: -10, contact: 0 }),
        arms: hand(0.36, 1.05, -0.56, { point: [-0.12, 0.08, -1], palm: [0.05, -1, -0.15], elbow: [0.85, -0.45, 0.1], curl: 0.85, thumb: 0.7 }),
      });
      breathe(c, u, 2);
      c.spine.side += 1.5 * drift(u);
      c.head.turn += 2 * drift(u, 2) + 20 * plateau(u, 0.4, 0.46, 0.52, 0.6);
    },
  },
  'sit-ride.bicycle': {
    // One turn of the cranks; set the rate from the speed of the bicycle.
    seconds: 0.85, loop: true, fps: 40, seat: BICYCLE.seat,
    author: (c, u) => {
      const foot = (at: number): Patch['legL'] => {
        const a = TAU * (u - at), y = BICYCLE.crank[0] + BICYCLE.arm * Math.cos(a), z = BICYCLE.crank[1] - BICYCLE.arm * Math.sin(a);
        return plant(BICYCLE.pedal, z + 0.128, { y: y + 0.01, yaw: 2, pitch: -17 - 9 * Math.sin(a + 0.5), contact: 0.35 });
      };
      apply(c, {
        hips: { tall: 0, y: onSeat(BICYCLE.seat), pitch: 20, roll: 2.5 * wave(u, 1, 0.75), x: 0.008 * wave(u, 1, 0.25) }, spine: { bend: 24, side: -2.5 * wave(u, 1, 0.75) }, head: { nod: 2 },
        legL: foot(0), legR: foot(0.5),
        arms: hand(BICYCLE.bars[0], BICYCLE.bars[1], BICYCLE.bars[2], { point: [-0.1, 0.05, -1], palm: [0, -1, -0.12], elbow: [0.7, -0.6, 0.1], curl: 0.85, thumb: 0.7 }),
      });
    },
  },
} satisfies Record<string, ClipDef>;

/** Bends towards the table. */
export const leanTo = (c: Controls, amount: number): void => {
  c.hips.pitch += 7 * amount;
  c.spine.bend += 9 * amount;
};

