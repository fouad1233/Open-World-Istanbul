/** Eating and drinking, sitting and standing. Food and glasses are held at the grip point of the hand. */
import type { ClipDef } from '../clip.ts';
import { apply, hand, plant, type Controls, type Patch } from '../controls.ts';
import { drift, plateau, wave } from '../curves.ts';
import { keyed } from '../keyed.ts';
import { CHAIR, leanTo, onChair, settle } from './sit.ts';
import { breathe, shifting, sway, weight } from './stand.ts';

/** Table in front of the chair: top at 0.74 m, edge 0.24 m in front of the origin. */
export const TABLE = { height: 0.74, edge: -0.24 } as const;

const chew = (c: Controls, u: number, from: number, to: number, bites: number): void => {
  const on = plateau(u, from, from + 0.03, to - 0.04, to);
  c.head.jaw += on * (3 + 3.5 * wave(u, bites));
  c.head.nod += on * 0.8 * wave(u, bites, 0.02);
};

const RESTING_LEFT: Patch = { armL: hand(0.12, TABLE.height + 0.045, -0.42, { point: [-0.75, 0.02, -0.65], palm: [-0.15, -0.95, 0], elbow: [0.75, -0.6, 0.2], curl: 0.25 }) };
const FORK: Patch = { armR: hand(0.12, TABLE.height + 0.1, -0.4, { point: [-0.55, -0.35, -0.75], palm: [-0.7, -0.45, 0.45], elbow: [0.75, -0.6, 0.15], curl: 0.7, thumb: 0.9 }) };

const forkful = keyed(6, [
  [0, { ...RESTING_LEFT, ...FORK }],
  [0.5, { armR: { x: 0.08, z: -0.43, y: TABLE.height + 0.085 } }],
  [0.9, { armR: { x: 0.11, z: -0.4, y: TABLE.height + 0.08 } }],
  [1.7, { armR: hand(0.085, 1.55, -0.235, { on: 'head', point: [-0.72, 0.42, 0.45], palm: [-0.5, 0.1, 0.9], elbow: [0.75, -0.65, -0.15], curl: 0.7, thumb: 0.9 }) }],
  [2.05, { armR: { x: 0.075, z: -0.21 } }],
  [2.35, { armR: { x: 0.1, z: -0.27 } }],
  [3.3, FORK],
  [5.2, { armR: { x: 0.14, z: -0.38 } }],
], { loop: true, lag: { hands: 0.05 } });

const sip = keyed(9, [
  [0, { ...RESTING_LEFT, armR: hand(0.13, TABLE.height + 0.05, -0.43, { point: [-0.85, 0.08, -0.45], palm: [-0.45, 0.05, 0.85], elbow: [0.75, -0.6, 0.2], curl: 0.62, thumb: 0.8 }) }],
  [1.2, {}],
  [2.2, { armR: hand(0.035, 1.525, -0.215, { on: 'head', point: [-0.9, 0.35, 0.15], palm: [-0.2, 0.1, 0.95], elbow: [0.7, -0.7, -0.1], curl: 0.62, thumb: 0.8 }), head: { nod: 3 } }],
  [2.7, { armR: { y: 1.565, z: -0.17 }, head: { nod: -7 } }],
  [3.5, { armR: { y: 1.575, z: -0.165 }, head: { nod: -10 } }],
  [4.1, { armR: { y: 1.5, z: -0.24 }, head: { nod: 3 } }],
  [5.4, { armR: hand(0.1, 1.17, -0.32, { on: 'chest', point: [-0.85, 0.2, -0.45], palm: [-0.45, 0.05, 0.85], elbow: [0.7, -0.7, 0.2], curl: 0.62, thumb: 0.8 }) }],
  [6.4, { armR: { y: 1.18 } }],
  [7.6, { armR: hand(0.13, TABLE.height + 0.05, -0.43, { point: [-0.85, 0.08, -0.45], palm: [-0.45, 0.05, 0.85], elbow: [0.75, -0.6, 0.2], curl: 0.62, thumb: 0.8 }) }],
], { loop: true });

const BREAD: Patch = { arms: hand(0.055, 1.2, -0.31, { on: 'chest', point: [-0.55, 0.62, -0.55], palm: [-0.6, 0.45, 0.65], elbow: [0.65, -0.75, 0.15], curl: 0.6, thumb: 0.6 }) };
const bite = keyed(5, [
  [0, BREAD],
  [0.4, {}],
  [1.05, { arms: hand(0.05, 1.54, -0.225, { on: 'head', point: [-0.5, 0.72, 0.1], palm: [-0.65, 0.1, 0.75], elbow: [0.75, -0.65, -0.1], curl: 0.6, thumb: 0.6 }), head: { nod: 12, jaw: 14 }, spine: { bend: 8 } }],
  [1.35, { arms: { y: 1.55, z: -0.195 }, head: { nod: 15, jaw: 3 } }],
  [1.65, { arms: { y: 1.535, z: -0.24 }, head: { nod: 8, jaw: 2 } }],
  [2.5, { ...BREAD, head: { nod: 6, jaw: 0 }, spine: { bend: 3 } }],
], { loop: true, lag: { hands: 0.04 } });

const swallow = keyed(6, [
  [0, { armR: hand(0.15, 1.13, -0.29, { on: 'chest', point: [-0.6, 0.15, -0.8], palm: [-0.8, 0.05, 0.55], elbow: [0.55, -0.8, 0.25], curl: 0.6, thumb: 0.6 }) }],
  [0.6, {}],
  [1.5, { armR: hand(0.04, 1.56, -0.2, { on: 'head', point: [-0.8, 0.5, 0.15], palm: [-0.35, 0.05, 0.93], elbow: [0.8, -0.55, -0.15], curl: 0.6, thumb: 0.6 }), head: { nod: -8 } }],
  [2.1, { armR: { y: 1.605, z: -0.185 }, head: { nod: -20 }, spine: { bend: -5 } }],
  [3.1, { armR: { y: 1.62, z: -0.18 }, head: { nod: -24 }, spine: { bend: -6 } }],
  [3.7, { armR: { y: 1.54, z: -0.25 }, head: { nod: 2 }, spine: { bend: 0 } }],
  [4.7, { armR: hand(0.15, 1.13, -0.29, { on: 'chest', point: [-0.6, 0.15, -0.8], palm: [-0.8, 0.05, 0.55], elbow: [0.55, -0.8, 0.25], curl: 0.6, thumb: 0.6 }) }],
], { loop: true });

export const FOOD = {
  'sit-eat': {
    seconds: 6, loop: true, fps: 20, seat: CHAIR,
    author: (c, u) => {
      forkful(c, u);
      const chair = onChair();
      apply(c, { hips: { ...chair.hips, pitch: 4 }, spine: { bend: 13 }, head: { nod: 13 - 9 * plateau(u, 0.55, 0.64, 0.8, 0.9) }, legL: chair.legL!, legR: chair.legR! });
      leanTo(c, plateau(u, 0.12, 0.26, 0.38, 0.52));
      breathe(c, u, 2);
      c.head.turn += 18 * plateau(u, 0.56, 0.64, 0.8, 0.9);
      c.head.jaw = 13 * plateau(u, 0.25, 0.29, 0.33, 0.36);
      chew(c, u, 0.38, 0.92, 9);
    },
  },
  'sit-tea': {
    seconds: 9, loop: true, fps: 15, seat: CHAIR,
    author: (c, u) => {
      sip(c, u);
      const chair = onChair(), nod = c.head.nod;
      apply(c, { hips: { ...chair.hips, pitch: -4 }, spine: { bend: 13 }, legL: chair.legL!, legR: chair.legR! });
      settle(c, u, 2, 0);
      c.head.nod = nod + 3;
      c.head.turn += 24 * plateau(u, 0.5, 0.58, 0.72, 0.8) - 18 * plateau(u, 0.86, 0.92, 1.02, 1.08);
      c.head.jaw = 5 * plateau(u, 0.28, 0.31, 0.38, 0.42);
    },
  },
  'stand-eat': {
    seconds: 5, loop: true, fps: 20,
    author: (c, u) => {
      bite(c, u);
      apply(c, { legL: plant(0.12, -0.04, { yaw: 9 }), legR: plant(0.12, 0.04, { yaw: 14 }) });
      weight(c, 0.7 * wave(u, 1), 0.6);
      breathe(c, u, 1);
      chew(c, u, 0.36, 0.96, 9);
      c.head.turn += 20 * plateau(u, 0.55, 0.65, 0.8, 0.92);
    },
  },
  drink: {
    seconds: 6, loop: true, fps: 15,
    author: (c, u) => {
      swallow(c, u);
      apply(c, { legL: plant(0.11, -0.02, { yaw: 9 }), legR: plant(0.12, 0.03, { yaw: 14 }) });
      weight(c, shifting(u), 0.7);
      breathe(c, u, 2);
      sway(c, u, 0.5);
      c.head.turn += 22 * plateau(u, 0.72, 0.8, 0.94, 1.02) + 2 * drift(u);
    },
  },
} satisfies Record<string, ClipDef>;
