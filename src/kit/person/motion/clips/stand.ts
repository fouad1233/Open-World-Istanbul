/** Standing around: weight goes from one leg to the other, eyes wander, the chest breathes. */
import type { ClipDef } from '../clip.ts';
import { apply, hand, plant, swingLeg, type Controls, type Patch } from '../controls.ts';
import { bump, drift, plateau, wave } from '../curves.ts';
import { keyed } from '../keyed.ts';

/**
 * Weight on one leg: +1 = left, -1 = right. The hips move over that foot and drop on the free side, the free knee gives way,
 * the shoulders lean back over the middle.
 */
export function weight(c: Controls, w: number, amount = 1): void {
  const a = w * amount;
  c.hips.x -= 0.04 * a;
  c.hips.roll -= 4.5 * a;
  c.hips.yaw -= 3 * a;
  c.spine.side += 6.5 * a;
  c.spine.turn += 3 * a;
  c.head.tilt -= 1.5 * a;
}

/** Quiet breathing, `n` breaths per clip. */
export function breathe(c: Controls, u: number, n: number, depth = 1): void {
  const b = wave(u, n) * depth;
  c.spine.bend -= 0.9 * b;
  c.armL.shrug += 1.3 * b;
  c.armR.shrug += 1.3 * b;
  c.armL.out += 0.6 * b;
  c.armR.out += 0.6 * b;
}

/** Small aimless movement of a standing person. */
export function sway(c: Controls, u: number, amount = 1): void {
  c.hips.x += 0.006 * amount * drift(u, 1, 0.2);
  c.hips.z += 0.007 * amount * drift(u, 1, 0.55);
  c.spine.turn += 1.4 * amount * drift(u, 1, 0.8);
  c.head.turn += 3 * amount * drift(u, 2, 0.35);
  c.head.nod += 1.6 * amount * drift(u, 2, 0.7);
  c.armL.raise += 1.5 * amount * drift(u, 1, 0.1);
  c.armR.raise += 1.5 * amount * drift(u, 1, 0.6);
}

/** Weight on the left leg for the first half of the clip, on the right one for the second. */
export const shifting = (u: number): number => plateau(u, 0.02, 0.12, 0.44, 0.54) - plateau(u, 0.5, 0.62, 0.94, 1.04);

const EASY_FEET: Patch = { legL: plant(0.11, -0.015, { yaw: 9 }), legR: plant(0.115, 0.02, { yaw: 13 }) };

export const FOLDED: Patch = {
  armR: hand(-0.115, 1.225, -0.155, { on: 'chest', point: [-1, 0.22, 0.12], palm: [0, -0.1, 1], elbow: [0.62, -0.75, -0.05], curl: 0.22 }),
  armL: hand(-0.09, 1.175, -0.125, { on: 'chest', point: [-1, 0.12, 0.2], palm: [0.1, 0, 1], elbow: [0.62, -0.75, 0.05], curl: 0.3 }),
};

export const POCKETS: Patch = {
  arms: hand(0.172, 0.885, -0.035, { on: 'hips', point: [0.08, -0.96, -0.25], palm: [-1, -0.05, 0.1], elbow: [0.55, -0.1, 0.85], curl: 0.3 }),
};

export const BEHIND: Patch = {
  armR: hand(0.0, 0.955, 0.175, { on: 'hips', point: [-0.9, -0.35, 0.1], palm: [0, 0.25, 1], elbow: [0.75, -0.3, 0.6], curl: 0.12 }),
  armL: hand(-0.01, 0.925, 0.2, { on: 'hips', point: [-0.8, -0.6, 0.12], palm: [0, 0.1, 1], elbow: [0.75, -0.3, 0.6], curl: 0.5, thumb: 0.6 }),
};

/** Looks at the watch on the left wrist, then scratches behind the ear. */
const watch = keyed(12, [
  [0, {}],
  [2.6, {}],
  [3.4, { armL: hand(-0.03, 1.2, -0.27, { on: 'chest', point: [-0.95, 0.1, -0.05], palm: [0.1, -0.75, 0.6], elbow: [0.75, -0.65, 0.1], curl: 0.4 }), head: { nod: 27, turn: 5 }, spine: { bend: 4 } }],
  [4.9, { armL: { y: 1.205 } }],
  [5.9, { armL: { ik: 0, hold: 0 }, head: { nod: 0, turn: -20 }, spine: { bend: 0 } }],
  [7.6, { head: { nod: 2, turn: -24 } }],
  [8.5, { armR: hand(0.115, 1.605, -0.085, { on: 'head', point: [-0.12, 0.5, 0.86], palm: [-0.95, -0.2, 0.1], elbow: [0.6, -0.75, -0.35], curl: 0.45 }), head: { nod: 9, turn: 4, tilt: -8 } }],
  [9.0, { armR: { y: 1.63, z: -0.06 } }],
  [9.4, { armR: { y: 1.605, z: -0.09 } }],
  [9.8, { armR: { y: 1.63, z: -0.06 } }],
  [10.9, { armR: { ik: 0, hold: 0 }, head: { nod: 2, turn: 0, tilt: 0 } }],
], { loop: true, lag: { head: 0.12, hands: 0.05 } });

export const STAND = {
  idle: {
    seconds: 11, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, EASY_FEET);
      weight(c, shifting(u));
      breathe(c, u, 3);
      sway(c, u);
      c.head.turn += 30 * plateau(u, 0.1, 0.17, 0.3, 0.38) - 34 * plateau(u, 0.6, 0.68, 0.84, 0.92);
      c.spine.turn += 5 * plateau(u, 0.12, 0.2, 0.3, 0.4) - 6 * plateau(u, 0.62, 0.7, 0.84, 0.94);
    },
  },
  'idle.watch': {
    seconds: 12, loop: true, fps: 15,
    author: (c, u) => {
      watch(c, u);
      apply(c, EASY_FEET);
      weight(c, -shifting((u + 0.25) % 1), 0.8);
      breathe(c, u, 3);
      sway(c, u, 0.6);
    },
  },
  'idle.folded': {
    seconds: 10, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, { ...FOLDED, legL: plant(0.1, 0.01, { yaw: 8 }), legR: plant(0.17, -0.09, { yaw: 24 }), hips: { pitch: -2 }, spine: { bend: 1 } });
      weight(c, 0.85 + 0.15 * drift(u));
      breathe(c, u, 3, 1.3);
      sway(c, u, 0.7);
      // The free foot taps three times.
      c.legR.pitch = 9 * (bump(u, 0.62, 0.67) + bump(u, 0.67, 0.72) + bump(u, 0.72, 0.77));
      c.head.turn += 28 * plateau(u, 0.12, 0.2, 0.36, 0.45) - 22 * plateau(u, 0.8, 0.86, 0.94, 0.99);
      c.head.tilt -= 4 * plateau(u, 0.12, 0.2, 0.36, 0.45);
    },
  },
  'idle.pockets': {
    seconds: 10, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, { ...POCKETS, ...EASY_FEET, hips: { pitch: -1 }, spine: { bend: 5 }, head: { nod: 6 } });
      weight(c, -shifting(u), 0.9);
      breathe(c, u, 3);
      sway(c, u);
      apply(c, { arms: { shrug: 5 + 1.2 * wave(u, 3) } });
      c.head.nod += 14 * plateau(u, 0.3, 0.38, 0.5, 0.58);
      c.head.turn += 24 * plateau(u, 0.66, 0.74, 0.88, 0.96);
    },
  },
  'idle.behind': {
    seconds: 11, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, { ...BEHIND, ...EASY_FEET, hips: { pitch: 0 }, spine: { bend: -2 }, head: { nod: 1 } });
      weight(c, shifting(u), 0.7);
      breathe(c, u, 3);
      sway(c, u, 0.8);
      // Rocks on the heels and back.
      const rock = bump(u, 0.55, 0.7) + bump(u, 0.7, 0.85);
      c.hips.z -= 0.02 * rock;
      c.legL.pitch = c.legR.pitch = -11 * rock;
      c.head.turn += 28 * plateau(u, 0.08, 0.16, 0.34, 0.44);
    },
  },
  lean: {
    // Back and one foot against a wall whose face is 26 cm behind the origin.
    seconds: 10, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, {
        hips: { z: 0.135, pitch: -11 }, spine: { bend: 3 }, head: { nod: 7 },
        legL: plant(0.09, -0.16, { yaw: 9 }), legR: swingLeg({ raise: 40, knee: 112, foot: -23, out: 6, turn: 4 }),
        ...FOLDED,
      });
      breathe(c, u, 3, 1.2);
      c.head.turn = 3 * drift(u, 2) + 34 * plateau(u, 0.1, 0.18, 0.4, 0.5) - 30 * plateau(u, 0.6, 0.68, 0.82, 0.9);
      c.head.nod += 10 * plateau(u, 0.6, 0.68, 0.82, 0.9);
    },
  },
  'lean.rail': {
    // Forearms on a railing: top at 1.05 m, 42 cm in front of the origin.
    seconds: 12, loop: true, fps: 12,
    author: (c, u) => {
      const s = shifting(u);
      apply(c, {
        hips: { y: -0.004, z: 0.12, pitch: 24 }, spine: { bend: 27 }, head: { nod: 6 },
        legL: plant(0.1, 0.1, { yaw: 10 }), legR: plant(0.12, 0.19, { yaw: 14 }),
        armL: hand(-0.02, 1.135, -0.5, { point: [-0.75, 0.05, -0.6], palm: [-0.3, -0.5, 0.6], elbow: [0.75, -0.6, -0.1], curl: 0.35 }),
        armR: hand(0.0, 1.1, -0.5, { point: [-0.75, -0.1, -0.6], palm: [-0.1, -0.9, 0.2], elbow: [0.75, -0.6, -0.1], curl: 0.3 }),
      });
      weight(c, s, 0.7);
      breathe(c, u, 3, 0.8);
      c.head.turn = 4 * drift(u, 2) + 32 * plateau(u, 0.08, 0.2, 0.4, 0.52) - 36 * plateau(u, 0.56, 0.7, 0.86, 0.98);
      c.head.nod += 9 * plateau(u, 0.2, 0.3, 0.4, 0.5);
    },
  },
  'hands-up': {
    seconds: 3, loop: true, fps: 20,
    author: (c, u) => {
      const shake = 0.5 * drift(u, 3);
      apply(c, {
        hips: { y: -0.01, pitch: 3 }, spine: { bend: -2 }, head: { nod: -3, turn: 9 * drift(u) },
        legs: { x: 0.14 }, arms: hand(0.3, 1.83, -0.13, { on: 'chest', point: [0.12, 1, -0.05], palm: [-0.15, 0.05, -1], elbow: [0.95, -0.25, 0.05], curl: 0.06, thumb: 0 }),
      });
      breathe(c, u, 2, 2.2);
      c.armL.y += 0.008 * shake;
      c.armR.y -= 0.008 * shake;
      c.hips.x += 0.01 * drift(u);
    },
  },
} satisfies Record<string, ClipDef>;
