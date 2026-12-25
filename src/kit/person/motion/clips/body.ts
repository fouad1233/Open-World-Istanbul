/** Jumping, falling, water, ladders, picking up, getting into a car. */
import type { ClipDef } from '../clip.ts';
import { apply, free, gripOn, hand, plant, stand, swingLeg, type Patch } from '../controls.ts';
import { plateau, TAU, wave } from '../curves.ts';
import { keyed } from '../keyed.ts';
import { DRIVING } from './sit.ts';

/** Height of the water surface above the model origin when somebody swims or treads water. */
export const WATERLINE = 1.42;

/** In the air: one knee high, arms out for balance. The end of the jump and the middle of the fall. */
const AIRBORNE: Patch = {
  hips: { tall: 0, y: 0.02, pitch: 5 }, spine: { bend: 6 }, head: { nod: 8 },
  legL: swingLeg({ raise: 46, out: 5, knee: 68, foot: -22 }), legR: swingLeg({ raise: 4, out: 6, knee: 44, foot: -32 }),
  armL: free({ raise: 22, out: 48, elbow: 48, twist: 10, curl: 0.2 }), armR: free({ raise: 40, out: 42, elbow: 52, twist: 10, curl: 0.2 }),
};
const DIP: Patch = { hips: { tall: 0, y: -0.17, z: 0.05, pitch: 26 }, spine: { bend: 14 }, head: { nod: 2 }, arms: free({ raise: -38, out: 10, elbow: 24 }) };

const jump = keyed(0.5, [
  [0, {}],
  [0.09, DIP],
  [0.19, {
    hips: { tall: 0, y: 0.085, z: -0.03, pitch: 0 }, spine: { bend: -5 }, head: { nod: -8 }, arms: free({ raise: 98, out: 18, elbow: 46, curl: 0.4 }),
    legs: { pitch: -52, raise: 0, knee: 8, foot: -44 },
  }],
  [0.5, AIRBORNE],
]);

const land = keyed(0.75, [
  [0, { ...AIRBORNE, legL: plant(0.13, -0.09, { pitch: -14, yaw: 8 }), legR: plant(0.13, 0.05, { pitch: -18, yaw: 12 }), hips: { tall: 0, y: -0.03, pitch: 6 } }],
  [0.06, { legs: { pitch: 0 }, hips: { y: -0.1 } }],
  [0.17, { hips: { y: -0.27, z: 0.05, pitch: 36 }, spine: { bend: 22 }, head: { nod: 12 }, arms: free({ raise: 26, out: 34, elbow: 38 }) }],
  [0.4, { hips: { y: -0.13, z: 0.02, pitch: 20 }, spine: { bend: 12 }, arms: free({ raise: 8, out: 22, elbow: 28 }) }],
  [0.75, { hips: { tall: 1, y: 0, z: 0, pitch: 2 }, spine: { bend: 0 }, head: { nod: 2 }, arms: free(), legL: plant(0.115, -0.05), legR: plant(0.115, 0.04) }],
]);

/** One arm of the front crawl, canonical coordinates on the chest: up = ahead, front = down in the water. */
const stroke = keyed(1.5, [
  [0, { armR: hand(0.17, 1.95, -0.1, { on: 'chest', point: [0, 0.96, -0.25], palm: [-0.1, -0.25, -0.96], elbow: [0.75, 0.1, 0.65], curl: 0.05, thumb: 0 }) }],
  [0.3, { armR: { x: 0.19, y: 1.85, z: -0.3, px: 0, py: 0.6, pz: -0.8, ny: -0.8, nz: -0.6 } }],
  [0.6, { armR: { x: 0.09, y: 1.4, z: -0.42, px: -0.3, py: 0.1, pz: -0.95, nx: -0.1, ny: -1, nz: -0.1 } }],
  [0.86, { armR: { x: 0.2, y: 0.92, z: -0.16, px: 0, py: -0.7, pz: -0.7, nx: 0, ny: -0.7, nz: 0.7, curl: 0.1 } }],
  [1.0, { armR: { x: 0.31, y: 0.98, z: -0.02, px: 0, py: -0.96, pz: -0.2, nx: -0.6, ny: 0, nz: 0.8, ex: 0.75, ey: 0.1, ez: 0.65 } }],
  [1.22, { armR: { x: 0.44, y: 1.42, z: -0.05, px: -0.1, py: 0.25, pz: -0.95, nx: -0.4, ny: -0.8, nz: 0.1, curl: 0.25 } }],
  [1.38, { armR: { x: 0.29, y: 1.78, z: -0.05, px: 0, py: 0.75, pz: -0.65, ny: -0.6, nz: -0.7, ex: 0.75, ey: 0.1, ez: 0.65, curl: 0.12 } }],
], { loop: true });
const other = stand();

const LADDER = { z: -0.4, rung: 0.3, hands: 0.19, feet: 0.13 } as const;

/** Phase of a hand or foot on the ladder: holds a rung for 62 % of the time, then reaches two rungs up. */
function rung(p: number, low: number): { y: number; away: number } {
  p -= Math.floor(p);
  const travel = 2 * LADDER.rung, hold = 0.62;
  if (p < hold) return { y: low + travel * (1 - p), away: 0 };
  const k = (p - hold) / (1 - hold), s = k * k * (3 - 2 * k);
  return { y: low + travel * (1 - hold) * (1 - s) + travel * s, away: Math.sin(Math.PI * k) };
}

const pick = keyed(1.7, [
  [0, {}],
  [0.62, {
    hips: { tall: 0, y: -0.37, z: 0.14, pitch: 58 }, spine: { bend: 26, turn: 10 }, head: { nod: 40, level: 1 },
    legL: plant(0.13, -0.14, { yaw: 10 }), legR: plant(0.13, 0.12, { yaw: 14, pitch: -26 }),
    armR: hand(0.05, 0.07, -0.42, { point: [-0.2, -0.9, -0.4], palm: [-0.6, -0.3, 0.6], elbow: [0.7, 0, 0.6], curl: 0.15, thumb: 0 }),
    armL: hand(0.05, 0.6, -0.1, { on: 'thigh', point: [-0.6, -0.8, 0], palm: [0, 0, 1], elbow: [0.8, 0, 0.5], curl: 0.3 }),
  }],
  [0.8, { armR: { curl: 0.75, thumb: 0.7, y: 0.065 } }],
  [1.3, {
    hips: { tall: 0.6, y: -0.02, z: 0.03, pitch: 14 }, spine: { bend: 14, turn: 0 }, head: { nod: 26 }, legL: { x: 0.12, z: -0.06 }, legR: { x: 0.12, z: 0.06, pitch: -8 },
    armR: hand(0.12, 1.08, -0.32, { point: [-0.4, 0.2, -0.9], palm: [-0.7, 0.6, 0.2], elbow: [0.6, -0.8, 0.2], curl: 0.75, thumb: 0.7 }), armL: free(),
  }],
  [1.7, { hips: { tall: 1, y: 0, z: 0, pitch: 2 }, spine: { bend: 0 }, head: { nod: 2 }, legL: { z: -0.03 }, legR: { z: 0.03, pitch: 0 }, armR: free({ curl: 0.75, thumb: 0.7, elbow: 26 }) }],
], { lag: { head: -0.05, hands: 0.03 }, base: { legL: plant(0.115, -0.03), legR: plant(0.115, 0.03) } });

/**
 * Where a driver stands before getting in, seen from the origin of the seat: metres to the left, height of the road.
 * The clip carries the body over; the model origin sits in the car from the first frame on.
 */
export const CAR_DOOR = { side: 0.78, ground: -0.2 } as const;

/** Seconds since the driver stands at the open door; 1.9 s = both hands on the wheel. */
const enter = keyed(1.9, [
  [0, {
    hips: { tall: 0, x: -CAR_DOOR.side, y: CAR_DOOR.ground, z: 0, yaw: -12 }, spine: { bend: 4 }, head: { nod: 8 },
    legL: plant(CAR_DOOR.side + 0.1, 0.02, { y: CAR_DOOR.ground, yaw: 6 }), legR: plant(-CAR_DOOR.side + 0.1, -0.02, { y: CAR_DOOR.ground, yaw: 10 }),
    armL: hand(CAR_DOOR.side + 0.12, 0.86, -0.5, { point: [-0.2, 0.2, -1], palm: [-0.4, -0.9, 0], elbow: [0.6, -0.7, 0.4], curl: 0.6 }),
  }],
  [0.42, {
    hips: { x: -0.6, y: CAR_DOOR.ground - 0.05, z: -0.01, roll: 3, pitch: 14 }, spine: { bend: 18, side: 3 }, head: { nod: 14, tilt: 0 },
    legR: { x: -0.36, y: 0.1, z: -0.28, pitch: 4 }, armR: hand(-0.12, 0.66, -0.36, { point: [0.1, 0.4, -0.9], palm: [-0.4, -0.8, 0], elbow: [0.7, -0.5, 0.3], curl: 0.6 }),
  }],
  [0.72, {
    // The seat first: the head stays outside, left of the edge of the roof, and comes in last, bowed.
    hips: { x: -0.4, y: -0.5, z: 0.05, roll: 8, pitch: 16, yaw: -4 }, spine: { bend: 40, side: 10 }, head: { nod: 24, tilt: 0 },
    legL: { tilt: 12 }, legR: { x: 0.04, y: 0.02, z: -0.6, pitch: 12, yaw: 6 }, armR: hand(0.1, 0.7, -0.42, { point: [-0.1, 0.4, -0.9], palm: [-0.5, -0.8, 0], elbow: [0.7, -0.6, 0.2], curl: 0.7 }),
  }],
  [1.02, { hips: { x: -0.12, y: -0.57, z: 0, roll: 18, pitch: -14, yaw: 8 }, spine: { bend: 30, side: 20 }, head: { nod: 20, tilt: 15, turn: 12 }, legR: { x: 0.1, z: -0.7, pitch: 20 }, legL: { x: 0.56, z: -0.22, pitch: -16, tilt: 10 }, armL: { x: 0.62, y: 0.78, z: -0.4 } }],
  [1.28, { hips: { x: 0, y: -0.56, roll: 4, pitch: -20, yaw: 6 }, spine: { bend: 20, side: 6 }, head: { nod: 16, tilt: 8 }, legL: { x: 0.34, y: 0.1, z: -0.5, pitch: 0, tilt: 4 }, armL: { x: 0.6, y: 0.72, z: -0.32 } }],
  [1.52, { hips: { ...DRIVING.body.hips, x: 0, z: 0, roll: 0, yaw: 0 }, spine: { bend: 11, side: 0 }, head: { nod: 4, tilt: 0, turn: 10 }, legL: DRIVING.legL, legR: DRIVING.legR, armL: hand(0.36, 0.72, -0.34, { point: [0.2, 0.3, -0.9], palm: [-0.9, 0, 0.2], elbow: [0.5, -0.8, 0.3], curl: 0.6 }) }],
  [1.9, { ...DRIVING.body, head: { nod: 1, turn: 0 }, armL: DRIVING.armL, armR: DRIVING.armR }],
]);

export const BODY = {
  jump: { seconds: 0.5, loop: false, fps: 60, marks: { takeoff: 0.38 }, steps: [], next: 'fall', author: jump },
  fall: {
    seconds: 1.6, loop: true, steps: [],
    author: (c, u) => {
      apply(c, AIRBORNE);
      const w = wave(u, 1), q = wave(u, 1, 0.25);
      c.legL.raise -= 20 - 20 * w; c.legR.raise += 20 - 20 * w;
      c.legL.knee += 10 * q; c.legR.knee -= 10 * q;
      c.armL.raise += 22 * q; c.armR.raise -= 22 * q;
      c.armL.out += 12 + 10 * w; c.armR.out += 14 - 10 * w;
      c.spine.side += 3 * q;
    },
  },
  land: { seconds: 0.75, loop: false, fps: 60, steps: [{ foot: 'l', at: 0.02 }, { foot: 'r', at: 0.05 }], next: 'idle', author: land },
  swim: {
    // Front crawl, six kicks for two strokes; breathes to the right.
    seconds: 1.5, loop: true, speed: 1.35, steps: [],
    author: (c, u) => {
      const breath = plateau(u, 0.6, 0.7, 0.84, 0.96), roll = 34 * wave(u, 1, 0.5);
      stroke(other, u + 0.5);
      stroke(c, u);
      Object.assign(c.armL, other.armR);
      apply(c, {
        hips: { tall: 0, y: WATERLINE - 0.09 - 0.96, pitch: 84, spin: 0.6 * roll }, spine: { bend: -7, turn: 0.4 * roll },
        head: { level: 0, nod: -20 + 8 * breath, turn: -0.5 * roll * (1 - breath) - 46 * breath },
      });
      const kick = (at: number): Partial<Patch['legL']> => swingLeg({ raise: 4 + 13 * wave(u, 3, at), knee: 16 - 13 * wave(u, 3, at + 0.055), foot: -42 + 9 * wave(u, 3, at + 0.09), out: 3, turn: -4 });
      apply(c, { legL: kick(0)!, legR: kick(1 / 6)! });
      c.head.jaw = 12 * breath;
    },
  },
  tread: {
    // Upright in the water: legs stir, hands scull.
    seconds: 1.8, loop: true, steps: [],
    author: (c, u) => {
      const a = TAU * u, s = Math.sin(a * 2);
      apply(c, {
        hips: { tall: 0, y: 0.012 * wave(u, 2), pitch: 10 }, spine: { bend: 6 }, head: { nod: -4, level: 1, turn: 8 * wave(u, 1) },
        legL: swingLeg({ raise: 48 + 16 * Math.sin(a), out: 24 + 8 * Math.cos(a), turn: -6 - 16 * Math.cos(a), knee: 78 + 30 * Math.cos(a), foot: -14 + 14 * Math.sin(a) }),
        legR: swingLeg({ raise: 48 - 16 * Math.sin(a), out: 24 - 8 * Math.cos(a), turn: -6 + 16 * Math.cos(a), knee: 78 - 30 * Math.cos(a), foot: -14 - 14 * Math.sin(a) }),
        arms: hand(0.42 + 0.11 * s, 1.17 + 0.025 * Math.cos(a * 4), -0.3 + 0.05 * s, { point: [0.35, 0.05, -0.9], palm: [0.35 * Math.cos(a * 2), -0.95, 0], elbow: [0.7, -0.6, 0.35], curl: 0.08, thumb: 0 }),
      });
    },
  },
  climb: {
    // Ladder with rungs every 30 cm, 40 cm in front of the origin; one cycle climbs two of them.
    seconds: 1.25, loop: true, climb: (2 * LADDER.rung) / 1.25, steps: [{ foot: 'l', at: 0.5 }, { foot: 'r', at: 0 }],
    author: (c, u) => {
      const side = (at: number, handAt: number): { leg: Patch['legL']; arm: Patch['armL'] } => {
        const f = rung(u + at, -0.15), h = rung(u + handAt, 1.05);
        return {
          leg: plant(LADDER.feet, LADDER.z + 0.13 + 0.09 * f.away, { y: f.y + 0.02 * f.away, yaw: 3, pitch: -8 - 12 * f.away, contact: 0.2, kneeOut: 0.12 }),
          arm: gripOn(LADDER.hands, h.y + 0.03 * h.away, LADDER.z + 0.06 * h.away, [-1, 0, 0], [0, -0.35, -0.95], { elbow: [0.65, -0.8, 0.2], curl: 0.85 - 0.5 * h.away, thumb: 0.8 - 0.5 * h.away }),
        };
      };
      const l = side(0.5, 0), r = side(0, 0.5), w = wave(u, 1, 0.3);
      apply(c, {
        hips: { tall: 0, y: 0.012 * wave(u, 2), z: -0.04, pitch: 7, x: 0.022 * w, roll: 3 * w }, spine: { bend: 5, side: -3 * w, turn: 4 * wave(u, 1, 0.8) }, head: { nod: -14, level: 1 },
        legL: l.leg!, legR: r.leg!, armL: l.arm!, armR: r.arm!,
      });
    },
  },
  pickup: { seconds: 1.7, loop: false, marks: { grab: 0.45 }, steps: [], next: 'idle', author: pick },
  'enter-car': { seconds: 1.9, loop: false, fps: 40, marks: { sit: 0.54, close: 0.8 }, steps: [], seat: 0.3, next: 'sit-drive', author: (c, u) => enter(c, u) },
  'exit-car': { seconds: 1.9, loop: false, fps: 40, marks: { stand: 0.6 }, steps: [{ foot: 'l', at: 0.47 }, { foot: 'r', at: 0.98 }], seat: 0.3, next: 'idle', author: (c, u) => enter(c, 1 - u) },
} satisfies Record<string, ClipDef>;
