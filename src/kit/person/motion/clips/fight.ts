/** Fists, sticks, guns, and what they do to people. Weapons are held at the grip point of the right hand. */
import type { ClipDef } from '../clip.ts';
import { apply, free, gripOn, hand, plant, stand, swingLeg, type Controls, type Patch, type V3 } from '../controls.ts';
import { drift, plateau, ramp, wave } from '../curves.ts';
import { keyed } from '../keyed.ts';
import { breathe } from './stand.ts';

const FIST = { curl: 1, thumb: 1 } as const;
const STANCE: Patch = {
  hips: { tall: 0.55, y: -0.03, pitch: 4, yaw: -24 }, spine: { bend: 11, turn: -4 }, head: { nod: 8, turn: 0 },
  legL: plant(0.12, -0.2, { yaw: -4 }), legR: plant(0.15, 0.2, { yaw: 38, pitch: -12 }),
};
const LEFT_UP = hand(0.1, 1.42, -0.42, { point: [-0.35, 0.85, -0.35], palm: [-0.7, -0.05, 0.6], elbow: [0.45, -0.9, 0.1], ...FIST });
const RIGHT_UP = hand(0.09, 1.4, -0.24, { point: [-0.35, 0.88, -0.25], palm: [-0.7, -0.05, 0.6], elbow: [0.4, -0.9, 0.2], ...FIST });
const GUARD: Patch = { ...STANCE, armL: LEFT_UP, armR: RIGHT_UP };

const straight = (x: number, z: number): Patch['armR'] => hand(x, 1.48, z, { point: [-0.05, 0, -1], palm: [0, -1, 0], elbow: [0.8, -0.5, 0.2], ...FIST });

const cross = keyed(0.6, [
  [0, GUARD],
  [0.1, { hips: { yaw: -32 }, spine: { turn: -12 }, armR: { z: -0.19, y: 1.38 } }],
  [0.22, { hips: { yaw: 16, z: -0.07, pitch: 8 }, spine: { turn: 26, bend: 13 }, head: { nod: 6 }, armR: straight(-0.02, -0.76), armL: { x: 0.11, z: -0.24 }, legR: { yaw: 6, pitch: -36 } }],
  [0.28, { armR: { z: -0.74 } }],
  [0.44, { hips: { yaw: -16, z: -0.02, pitch: 5 }, spine: { turn: 2, bend: 11 }, armR: RIGHT_UP, armL: LEFT_UP, legR: { yaw: 30, pitch: -18 } }],
  [0.6, GUARD],
], { base: GUARD });

const jab = keyed(0.4, [
  [0, GUARD],
  [0.13, { hips: { yaw: -36, z: -0.06 }, spine: { turn: -14 }, armL: straight(0.0, -0.8), armR: { z: -0.22 }, legL: { z: -0.24 } }],
  [0.18, { armL: { z: -0.78 } }],
  [0.4, GUARD],
], { base: GUARD });

const hook = keyed(0.65, [
  [0, GUARD],
  [0.14, { hips: { yaw: -4, pitch: 6 }, spine: { turn: 14, side: 5 }, armL: hand(0.38, 1.32, -0.26, { point: [-0.1, 0.45, -0.9], palm: [-0.9, 0, 0.1], elbow: [0.9, -0.4, 0.2], ...FIST }) }],
  [0.27, { hips: { yaw: -46, z: -0.03 }, spine: { turn: -26, side: 0 }, armL: hand(-0.07, 1.5, -0.5, { point: [-0.95, 0.05, -0.2], palm: [-0.1, -0.4, 0.9], elbow: [0.95, 0.15, 0.1], ...FIST }), legL: { yaw: -26, pitch: -18 } }],
  [0.35, { armL: { x: -0.16, z: -0.42 } }],
  [0.65, GUARD],
], { base: GUARD });

const FLYING_FISTS: Patch = { armL: hand(0.16, 1.36, -0.34, { point: [-0.3, 0.85, -0.4], palm: [-0.7, 0, 0.6], elbow: [0.6, -0.8, 0.1], ...FIST }), armR: hand(0.18, 1.28, -0.2, { point: [-0.2, 0.75, -0.6], palm: [-0.8, 0, 0.5], elbow: [0.6, -0.8, 0.3], ...FIST }) };
/** Straight kick with the rear leg. */
const kick = keyed(0.95, [
  [0, GUARD],
  [0.2, { hips: { tall: 0.8, yaw: -6, z: -0.13, x: -0.06, pitch: -4 }, spine: { bend: 16, turn: 2 }, legR: { ...swingLeg({ raise: 92, out: 4, turn: 4, knee: 112, foot: 8, toes: 20 }) }, legL: { yaw: 14 }, ...FLYING_FISTS }],
  [0.33, { hips: { yaw: 12, z: -0.17, pitch: -21 }, spine: { bend: 17 }, head: { nod: 2 }, legR: { raise: 101, knee: 6, foot: 2, toes: 30 }, legL: { yaw: 24 } }],
  [0.39, { legR: { raise: 100, knee: 8 } }],
  [0.55, { hips: { yaw: -2, z: -0.13, pitch: -4 }, legR: { raise: 84, knee: 98, foot: -6, toes: 0 } }],
  [0.8, { ...GUARD, legR: plant(0.15, 0.17, { yaw: 30, pitch: -22 }) }],
  [0.95, GUARD],
], { base: GUARD });

/** Two hands on a stick: direction `a` degrees from straight ahead (positive = to the right), rise in degrees. */
function holdBat(c: Controls, a: number, rise: number, reach: number, height: number, weight = 1): void {
  const t = (a * Math.PI) / 180, e = (rise * Math.PI) / 180, b = t * 0.42;
  const d: V3 = [Math.sin(t) * Math.cos(e), Math.sin(e), -Math.cos(t) * Math.cos(e)], m: V3 = [-Math.cos(t), 0.55, -Math.sin(t)];
  const h: V3 = [Math.sin(b) * reach, height, -Math.cos(b) * reach];
  apply(c, {
    armR: gripOn(h[0] + d[0] * 0.05, h[1] + d[1] * 0.05, h[2] + d[2] * 0.05, d, m, { elbow: [0.7, -0.6, 0.35] }),
    armL: gripOn(-(h[0] - d[0] * 0.05), h[1] - d[1] * 0.05, h[2] - d[2] * 0.05, [-d[0], d[1], d[2]], [m[0], -m[1], -m[2]], { elbow: [0.6, -0.75, 0.2] }),
  });
  c.armL.ik = c.armR.ik = weight;
}

/** Eyes and front sight on one line, 1.62 m up. */
const PISTOL: V3 = [0.02, 1.52, -0.56];
export type Grip = 'two' | 'one' | 'long';

/** Aiming straight ahead; `kick` 0..1 = recoil. */
function aim(c: Controls, grip: Grip, kick = 0): void {
  const [x, y, z] = PISTOL, up = 0.035 * kick, back = 0.06 * kick;
  if (grip === 'two') {
    apply(c, {
      hips: { tall: 0.6, y: -0.015, pitch: 7 - 2 * kick, yaw: -8 }, spine: { bend: 7 - 5 * kick, turn: 6 }, head: { nod: 5 },
      legL: plant(0.15, -0.15, { yaw: 4 }), legR: plant(0.16, 0.13, { yaw: 28 }),
      armR: gripOn(x, y + up, z + back, [0, 1, 0.12 + 0.35 * kick], [-1, 0, 0], { elbow: [0.75, -0.65, 0], shrug: 3, reach: 6 }),
      armL: hand(-x + 0.03, y - 0.03 + up, z - 0.02 + back, { point: [-0.62, -0.25, -0.75], palm: [-0.7, 0.1, 0.65], elbow: [0.7, -0.75, 0], curl: 0.65, thumb: 0.3, shrug: 3, reach: 10 }),
    });
  } else if (grip === 'one') {
    apply(c, {
      hips: { tall: 0.8, y: -0.005, pitch: 2, yaw: 34 }, spine: { bend: 1 - 3 * kick, turn: 14 }, head: { nod: 3, turn: 0, tilt: -4 },
      legL: plant(0.13, 0.15, { yaw: 50 }), legR: plant(0.1, -0.15, { yaw: 4 }),
      armR: gripOn(x + 0.05, y + up * 1.4, z - 0.19 + back, [0, 1, 0.1 + 0.45 * kick], [-1, 0.1, 0], { elbow: [0.6, -0.8, 0], shrug: 2, reach: 8 }),
      armL: free({ raise: -6, out: 14, elbow: 26, curl: 0.5 }),
    });
  } else {
    apply(c, {
      hips: { tall: 0.6, y: -0.015, pitch: 8 - 3 * kick, yaw: -26 }, spine: { bend: 8 - 5 * kick, turn: -8 }, head: { nod: 9, tilt: -13, turn: 4 },
      legL: plant(0.14, -0.18, { yaw: 2 }), legR: plant(0.16, 0.18, { yaw: 38 }),
      armR: gripOn(0.1, 1.42 + up * 0.5, -0.27 + back * 0.7, [0, 0.94, -0.34], [-0.96, 0, 0.1], { elbow: [0.85, -0.45, 0.2], shrug: 5 }),
      armL: hand(-0.075, 1.4 + up, -0.6 + back * 0.7, { point: [-0.35, 0.35, -0.85], palm: [-0.35, 0.92, 0.2], elbow: [0.35, -0.95, 0], curl: 0.55, thumb: 0.2, reach: 8 }),
    });
  }
}
const aiming = (grip: Grip): ClipDef => ({
  seconds: 5, loop: true, fps: 12,
  author: (c, u) => {
    aim(c, grip);
    breathe(c, u, 2, 0.6);
    const sway = 0.004 * drift(u, 2), rise = 0.004 * wave(u, 2, 0.1);
    for (const arm of [c.armL, c.armR]) if (arm.ik) arm.y += rise;
    c.armR.x += sway;
    c.armL.x -= sway;
  },
});
const shooting = (grip: Grip, seconds: number, next: string): ClipDef => ({
  seconds, loop: false, fps: 60, marks: { fire: 0 }, next,
  author: (c, u) => {
    const t = u * seconds;
    aim(c, grip, t < 0.045 ? ramp(t, 0, 0.045) : (1 - ramp(t, 0.045, seconds)) ** 1.5);
  },
});

const AIMED = stand();
aim(AIMED, 'two');

/** Pistol: magazine out, a new one from the left side of the belt, slide back. */
const LOW_GUN = gripOn(0.09, 1.3, -0.33, [0.42, 0.85, 0.3], [-0.9, 0.38, 0.1], { elbow: [0.7, -0.75, 0.1] });
const reload = keyed(2.0, [
  [0, {}],
  [0.3, { armR: LOW_GUN, head: { nod: 22 }, spine: { bend: 9, turn: 0 }, armL: hand(0.03, 1.16, -0.32, { point: [-0.75, 0.55, -0.3], palm: [0, 0.75, 0.6], elbow: [0.6, -0.8, 0.2], curl: 0.4 }) }],
  [0.72, { armL: hand(0.185, 1.0, -0.03, { on: 'hips', point: [-0.15, -0.9, -0.35], palm: [-0.95, 0.1, 0], elbow: [0.6, 0.1, 0.9], curl: 0.5, thumb: 0.5 }) }],
  [0.86, { armL: { curl: 0.7, thumb: 0.8 } }],
  [1.18, { armL: hand(0.0, 1.13, -0.31, { point: [-0.7, 0.6, -0.35], palm: [-0.1, 0.65, 0.7], elbow: [0.6, -0.8, 0.2], curl: 0.6, thumb: 0.8 }) }],
  [1.27, { armL: { y: 1.19 }, armR: { y: 1.29 } }],
  [1.5, { armL: hand(-0.09, 1.4, -0.4, { point: [-0.95, 0.05, -0.3], palm: [0, -0.9, 0.3], elbow: [0.85, -0.3, 0.1], curl: 0.6, thumb: 0.6 }), armR: { y: 1.31 } }],
  [1.63, { armL: { z: -0.27 }, armR: { z: -0.35 } }],
  [2.0, AIMED],
], { base: AIMED, lag: { hands: -0.03 } });

/** Overhand, right. */
const throwing = keyed(1.15, [
  [0, {}],
  [0.38, {
    hips: { tall: 0.7, y: -0.03, yaw: -48, z: 0.09, pitch: -7 }, spine: { turn: -26, bend: -6, side: -6 }, head: { nod: 0 }, legL: plant(0.12, -0.2, { yaw: 0, pitch: 12 }), legR: plant(0.14, 0.2, { yaw: 52 }),
    armR: hand(0.43, 1.6, 0.05, { on: 'chest', point: [0.1, 0.95, 0.3], palm: [-0.2, 0.2, -0.95], elbow: [0.9, -0.35, 0.25], curl: 0.6, thumb: 0.6 }),
    armL: hand(0.12, 1.5, -0.52, { on: 'chest', point: [0, 0.15, -1], palm: [-0.3, -0.95, 0], elbow: [0.7, -0.6, 0.1], curl: 0.2 }),
  }],
  [0.56, {
    hips: { yaw: 10, z: -0.1, pitch: 9 }, spine: { turn: 20, bend: 9, side: 6 }, head: { nod: 4 }, legL: { pitch: 0, z: -0.24 }, legR: { yaw: 20, pitch: -34 },
    armR: hand(0.16, 1.78, -0.4, { on: 'chest', point: [-0.05, 0.75, -0.65], palm: [-0.1, -0.6, -0.8], elbow: [0.9, 0, 0.1], curl: 0.35, thumb: 0.3 }), armL: free({ raise: 10, out: 26, elbow: 80 }),
  }],
  [0.74, {
    hips: { yaw: 30, z: -0.15, pitch: 20 }, spine: { turn: 26, bend: 26 }, legR: { yaw: 4, pitch: -56, z: 0.16 },
    armR: hand(-0.06, 1.05, -0.4, { on: 'chest', point: [-0.35, -0.8, -0.5], palm: [-0.4, -0.3, 0.85], elbow: [0.8, 0.1, 0.4], curl: 0.2 }), armL: free({ raise: -30, out: 18, elbow: 40 }),
  }],
  [1.15, { hips: { tall: 1, y: 0, yaw: 0, z: 0, pitch: 2 }, spine: { turn: 0, bend: 0, side: 0 }, head: { nod: 2 }, legL: plant(0.115, -0.05), legR: plant(0.115, 0.05, { pitch: 0 }), arms: free() }],
]);

const WINCE: Patch = {
  armL: hand(0.05, 1.18, -0.27, { on: 'chest', point: [-0.75, 0.35, -0.3], palm: [-0.2, 0.1, 0.95], elbow: [0.7, -0.7, 0.1], curl: 0.45 }),
  armR: hand(0.07, 1.1, -0.27, { on: 'chest', point: [-0.8, 0.25, -0.3], palm: [-0.2, 0.1, 0.95], elbow: [0.7, -0.7, 0.1], curl: 0.45 }),
};
const HURT_FEET: Patch = { legL: plant(0.13, -0.08, { yaw: 8 }), legR: plant(0.14, 0.12, { yaw: 20 }) };
const REST: Patch = { hips: { tall: 1, y: 0, z: 0, x: 0, pitch: 2, yaw: 0, roll: 0 }, spine: { bend: 0, turn: 0, side: 0 }, head: { nod: 2, turn: 0, tilt: 0 }, arms: free(), legL: plant(0.12, -0.05), legR: plant(0.12, 0.05) };

const inTheChest = keyed(0.7, [
  [0, HURT_FEET],
  [0.09, { hips: { tall: 0.5, y: -0.04, z: 0.1, pitch: 6, yaw: -10 }, spine: { bend: 26, turn: -8 }, head: { nod: 26 }, ...WINCE }],
  [0.22, { hips: { y: -0.05, z: 0.09, pitch: 12 }, spine: { bend: 24 }, head: { nod: 14 } }],
  [0.7, REST],
], { base: HURT_FEET, lag: { head: 0.02 } });
const inTheBack = keyed(0.7, [
  [0, HURT_FEET],
  [0.09, { hips: { tall: 0.5, y: -0.04, z: -0.1, pitch: -4, yaw: 8 }, spine: { bend: -18, turn: 8 }, head: { nod: -22 }, arms: free({ raise: -22, out: 36, elbow: 58, curl: 0.15 }) }],
  [0.26, { hips: { z: -0.08, pitch: 14 }, spine: { bend: 10, turn: 2 }, head: { nod: 8 }, arms: free({ raise: 22, out: 24, elbow: 44 }) }],
  [0.7, REST],
], { base: HURT_FEET, lag: { head: 0.02 } });
const inTheFace = keyed(0.8, [
  [0, HURT_FEET],
  [0.08, { hips: { tall: 0.5, y: -0.03, z: 0.05, pitch: -6, yaw: 8 }, spine: { bend: -9, turn: 12, side: 5 }, head: { nod: -16, turn: 38, tilt: 10 }, arms: free({ raise: 14, out: 24, elbow: 46 }) }],
  [0.3, { hips: { z: 0.04, pitch: 8 }, spine: { bend: 12, turn: 6 }, head: { nod: 12, turn: 12, tilt: 4 }, armR: hand(0.01, 1.55, -0.14, { on: 'head', point: [-0.75, 0.6, 0.1], palm: [0, 0.1, 1], elbow: [0.6, -0.8, 0], curl: 0.3 }) }],
  [0.45, {}],
  [0.8, REST],
], { base: HURT_FEET });

/** Flat on the back, one knee up. The hips lie 45 cm behind the origin, so the body lies around it. */
const ON_BACK: Patch = {
  hips: { tall: 0, x: 0, y: -0.84, z: 0.45, pitch: -89, yaw: 0, roll: 0 }, spine: { bend: 3, turn: 0, side: 3 }, head: { level: 0, nod: 6, turn: 14, tilt: 0 },
  legL: swingLeg({ raise: 47, out: 9, knee: 84, foot: -30 }), legR: swingLeg({ raise: 3, out: 9, knee: 9, foot: -26 }),
  armL: free({ raise: -5, out: 52, elbow: 28, twist: -30, roll: -20 }), armR: free({ raise: -5, out: 38, elbow: 46, twist: 40, roll: 0 }),
};
/** Thrown over backwards: seat first, then the back, the legs swing up and drop. */
const overBackwards = (end: Patch): readonly [number, Patch][] => [
  [0, { ...HURT_FEET, head: { level: 0 } }],
  [0.1, { hips: { tall: 0, y: -0.03, z: 0.1, pitch: -8, yaw: -6 }, spine: { bend: 12 }, head: { nod: 20 }, arms: free({ raise: 46, out: 16, elbow: 24, curl: 0.15 }) }],
  [0.32, { hips: { y: -0.32, z: 0.3, pitch: -24 }, spine: { bend: 14 }, head: { nod: 22 }, arms: free({ raise: 30, out: 40, elbow: 22 }), legL: { z: -0.17, pitch: 14 }, legR: { z: -0.02, pitch: 10 } }],
  [0.52, { hips: { y: -0.8, z: 0.42, pitch: -40 }, spine: { bend: 26 }, head: { nod: 26 }, arms: free({ raise: -24, out: 42, elbow: 30 }), legL: swingLeg({ raise: 78, out: 8, knee: 48, foot: -10 }), legR: swingLeg({ raise: 70, out: 10, knee: 32, foot: -14 }) }],
  [0.68, { hips: { y: -0.835, z: 0.45, pitch: -70 }, spine: { bend: 22 }, head: { nod: 24 }, legL: { raise: 84, knee: 60 }, legR: { raise: 66, knee: 38 }, arms: free({ raise: -8, out: 60, elbow: 34 }) }],
  [0.84, { ...end, legL: { raise: 66, knee: 70 }, legR: { raise: 40, knee: 34 }, head: { nod: 14 } }],
  [1.05, end],
];
const fallen = keyed(1.3, [...overBackwards(ON_BACK), [1.3, {}]]);

const rising = keyed(2.3, [
  [0, ON_BACK],
  [0.45, {
    hips: { y: -0.835, pitch: -52, spin: -12 }, spine: { bend: 30, turn: -10, side: -6 }, head: { nod: 26, turn: 0 }, legL: plant(0.15, -0.1, { yaw: 8, pitch: 6 }), legR: plant(0.13, -0.24, { yaw: 12, pitch: 14 }),
    armL: free({ raise: 56, out: 14, elbow: 50 }), armR: free({ raise: 30, out: 30, elbow: 44 }),
  }],
  [0.85, {
    hips: { y: -0.8, z: 0.42, pitch: -10, spin: -10 }, spine: { bend: 34, turn: -14, side: -8 }, head: { nod: 14 },
    legL: plant(0.19, -0.12, { yaw: 14, kneeOut: 0.3 }), legR: plant(0.16, 0.0, { yaw: 26, pitch: -8, kneeOut: 0.3 }),
    armR: hand(0.4, 0.05, 0.6, { point: [0.6, -0.2, 0.7], palm: [0, -1, 0], elbow: [0.6, 0.2, 0.8], curl: 0.1, thumb: 0 }),
  }],
  [1.1, { hips: { y: -0.66, z: 0.32, pitch: 6 }, spine: { bend: 46 }, armR: { x: 0.36, z: 0.36, y: 0.08 } }],
  [1.3, {
    hips: { y: -0.52, z: 0.2, pitch: 30, spin: 0 }, spine: { bend: 40, turn: -8, side: -4 }, head: { nod: 6 }, legL: { z: -0.12 }, legR: { z: 0.12, pitch: -36 },
    armR: hand(0.34, 0.14, 0.12, { point: [0.5, -0.8, 0.2], palm: [0, -0.5, 0.8], elbow: [0.8, 0.2, 0.5], curl: 0.15, thumb: 0 }), armL: hand(0.05, 0.58, -0.1, { on: 'thigh', point: [-0.5, -0.8, 0], palm: [0, 0, 1], elbow: [0.8, 0, 0.5], curl: 0.3 }),
  }],
  [1.75, { hips: { tall: 0.5, y: -0.1, z: 0.04, pitch: 28 }, spine: { bend: 20, turn: 0, side: 0 }, head: { nod: 6, level: 1 }, legR: { pitch: -12, z: 0.08 }, legL: { z: -0.06 }, armR: free({ raise: 22, out: 16, elbow: 22 }) }],
  [2.3, REST],
], { base: ON_BACK });

const LIMP: Patch = {
  ...ON_BACK, hips: { ...ON_BACK.hips, y: -0.85 }, spine: { bend: 0, turn: 4, side: -5 }, head: { level: 0, nod: -4, turn: -40, tilt: 0, jaw: 8 },
  legL: swingLeg({ raise: 2, out: 14, turn: 30, knee: 8, foot: -34 }), legR: swingLeg({ raise: 18, out: 30, turn: 50, knee: 46, foot: -34 }),
  armL: free({ raise: -5, out: 82, elbow: 34, twist: -60, roll: 0, curl: 0.4 }), armR: free({ raise: -5, out: 30, elbow: 20, twist: -20, roll: -30, curl: 0.4 }),
};
const dyingBack = keyed(1.5, [...overBackwards(LIMP), [1.5, {}]]);

/** The knees give way, then forward on the face. */
const dyingFront = keyed(1.8, [
  [0, { ...HURT_FEET, head: { level: 0 } }],
  [0.15, { hips: { tall: 0, y: -0.06, z: 0.03, pitch: 8 }, spine: { bend: 22 }, head: { nod: 20 }, ...WINCE }],
  [0.6, { hips: { y: -0.455, z: -0.2, pitch: 6 }, spine: { bend: 24, side: -4 }, head: { nod: 26 }, legL: plant(0.13, 0.1, { yaw: 4, pitch: -80, kneeUp: -0.6 }), legR: plant(0.14, 0.14, { yaw: 10, pitch: -80, kneeUp: -0.6 }) }],
  [0.85, { hips: { y: -0.46, z: -0.22, pitch: 22 }, spine: { bend: 26 }, arms: free({ raise: 26, out: 16, elbow: 44, curl: 0.4 }) }],
  [1.04, { hips: { y: -0.57, z: -0.44, pitch: 48 }, spine: { bend: 16 }, legL: { z: 0.34, pitch: -84, kneeUp: 0.8 }, legR: { z: 0.37, pitch: -84, kneeUp: 0.8 } }],
  [1.25, {
    hips: { y: -0.82, z: -0.54, pitch: 80 }, spine: { bend: 4, turn: 0, side: 3 }, head: { nod: -6, turn: 30 }, legL: { ...swingLeg({ raise: -2, out: 8, knee: 26, foot: -44 }) }, legR: { ...swingLeg({ raise: 2, out: 14, knee: 34, foot: -44 }) },
    armL: free({ raise: 44, out: 96, elbow: 88, twist: -10, roll: 0 }), armR: free({ raise: 8, out: 26, elbow: 24, twist: 20, roll: 30 }),
  }],
  [1.45, { hips: { y: -0.865, z: -0.57, pitch: 90 }, spine: { bend: -3 }, head: { nod: -8, turn: 44, jaw: 8 }, legL: { knee: 5, turn: 26 }, legR: { knee: 14, turn: 34, raise: 4 } }],
  [1.8, {}],
]);

export const FIGHT = {
  guard: {
    seconds: 1.4, loop: true, fps: 24, steps: [],
    author: (c, u) => {
      apply(c, GUARD);
      const b = wave(u, 2), w = wave(u, 1);
      c.hips.y += 0.014 * b - 0.014; c.hips.z += 0.02 * w; c.hips.x += 0.012 * wave(u, 1, 0.25);
      c.armL.y += 0.014 * wave(u, 2, 0.08); c.armR.y += 0.014 * wave(u, 2, 0.12);
      c.armL.z += 0.02 * wave(u, 1, 0.3);
      c.spine.turn += 2.5 * w;
    },
  },
  punch: { seconds: 0.6, loop: false, fps: 60, marks: { strike: 0.37 }, steps: [], next: 'guard', author: cross },
  'punch.jab': { seconds: 0.4, loop: false, fps: 60, marks: { strike: 0.33 }, steps: [], next: 'guard', author: jab },
  'punch.hook': { seconds: 0.65, loop: false, fps: 60, marks: { strike: 0.42 }, steps: [], next: 'guard', author: hook },
  kick: { seconds: 0.95, loop: false, floor: true, fps: 60, marks: { strike: 0.35 }, steps: [{ foot: 'r', at: 0.84 }], next: 'guard', author: kick },
  swing: {
    // Bat or stick with both hands, from the right shoulder to the left.
    seconds: 0.9, loop: false, fps: 60, marks: { strike: 0.42 }, steps: [], next: 'guard',
    author: (c, u) => {
      const load = plateau(u, 0, 0.2, 0.28, 0.42), hit = ramp(u, 0.27, 0.56), back = ramp(u, 0.62, 1), through = hit * (1 - back);
      apply(c, STANCE);
      c.hips.yaw += -14 * load + 44 * through; c.hips.z += 0.05 * load - 0.07 * through;
      c.spine.turn += -26 * load + 34 * through; c.spine.bend += 4 * through;
      c.head.turn = 0;
      c.legR.yaw -= 30 * through; c.legR.pitch -= 26 * through;
      const a = 30 * (1 - ramp(u, 0, 0.2)) + 128 * ramp(u, 0, 0.2) - 236 * hit + 138 * back;
      holdBat(c, a, 58 * (1 - ramp(u, 0, 0.2)) + 48 * load + 58 * back, 0.42 - 0.12 * load + 0.1 * plateau(u, 0.3, 0.42, 0.44, 0.6), 1.16 + 0.16 * load + 0.1 * through);
    },
  },
  aim: aiming('two'), 'aim.one': aiming('one'), 'aim.long': aiming('long'),
  shoot: shooting('two', 0.35, 'aim'), 'shoot.one': shooting('one', 0.4, 'aim.one'), 'shoot.long': shooting('long', 0.3, 'aim.long'),
  reload: { seconds: 2, loop: false, marks: { out: 0.12, in: 0.62, rack: 0.8 }, steps: [], next: 'aim', author: reload },
  throw: { seconds: 1.15, loop: false, fps: 60, marks: { release: 0.5 }, steps: [], next: 'idle', author: throwing },
  hit: { seconds: 0.7, loop: false, fps: 60, steps: [], next: 'idle', author: inTheChest },
  'hit.back': { seconds: 0.7, loop: false, fps: 60, steps: [], next: 'idle', author: inTheBack },
  'hit.head': { seconds: 0.8, loop: false, fps: 60, steps: [], next: 'idle', author: inTheFace },
  knockdown: { seconds: 1.3, loop: false, fps: 60, floor: true, marks: { ground: 0.42 }, steps: [], next: 'get-up', author: fallen },
  'get-up': { seconds: 2.3, loop: false, floor: true, steps: [], next: 'idle', author: rising },
  die: { seconds: 1.5, loop: false, fps: 60, floor: true, marks: { ground: 0.37 }, steps: [], author: dyingBack },
  'die.front': { seconds: 1.8, loop: false, fps: 60, floor: true, marks: { ground: 0.7 }, steps: [], author: dyingFront },
} satisfies Record<string, ClipDef>;
