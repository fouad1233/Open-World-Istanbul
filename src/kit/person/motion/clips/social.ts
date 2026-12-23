/** People with people: talking, listening, phones, applause, dance and the halay line. */
import type { ClipDef } from '../clip.ts';
import { apply, hand, plant, type Controls, type Patch } from '../controls.ts';
import { bump, drift, plateau, ramp, wave } from '../curves.ts';
import { keyed, type Key } from '../keyed.ts';
import { breathe, FOLDED, POCKETS, shifting, sway, weight } from './stand.ts';

const FEET: Patch = { legL: plant(0.11, -0.03, { yaw: 9 }), legR: plant(0.12, 0.03, { yaw: 14 }) };

/** The mouth of somebody speaking: syllables in groups, closed between sentences. */
export function speak(c: Controls, u: number, syllables: number, pauses: number): void {
  const talking = ramp(0.5 + 0.5 * wave(u, pauses, 0.1), 0.15, 0.45);
  c.head.jaw = talking * (4 + 4 * wave(u, syllables) + 3 * wave(u, Math.round(syllables * 0.61), 0.3) + 2 * wave(u, Math.round(syllables * 1.37), 0.7));
  c.head.jaw = Math.max(0, c.head.jaw);
  c.head.nod += talking * 2.4 * wave(u, Math.round(syllables / 3), 0.2);
}

// Hands of a person who explains; all on the chest so that they follow the body.
const open = (x: number, y: number, z: number): Patch['armR'] => hand(x, y, z, { on: 'chest', point: [0.25, 0.25, -0.95], palm: [-0.35, 0.93, 0.1], elbow: [0.6, -0.75, 0.3], curl: 0.18, thumb: 0.05 });
const chop = (x: number, y: number, z: number): Patch['armR'] => hand(x, y, z, { on: 'chest', point: [-0.1, 0.35, -0.93], palm: [-1, 0, 0], elbow: [0.6, -0.75, 0.3], curl: 0.1, thumb: 0.1 });
const fingersUp = (x: number, y: number, z: number): Patch['armR'] => hand(x, y, z, { on: 'chest', point: [0.05, 0.9, -0.42], palm: [-0.25, 0.42, 0.9], elbow: [0.55, -0.8, 0.15], curl: 0.55, thumb: 0.9 });
const heart = hand(-0.02, 1.33, -0.145, { on: 'chest', point: [-0.93, 0.32, 0.05], palm: [0, 0, 1], elbow: [0.75, -0.65, 0], curl: 0.1, thumb: 0.1 });

/** Explains with both hands. */
const explain = keyed(8, [
  [0, { arms: { raise: 6, elbow: 26 } }],
  [0.7, { armR: open(0.24, 1.16, -0.32), armL: open(0.2, 1.08, -0.26), spine: { bend: 3 }, head: { nod: 4 } }],
  [1.15, { armR: open(0.34, 1.2, -0.3), armL: open(0.3, 1.12, -0.26), head: { nod: -2 } }],
  [1.7, { armR: open(0.25, 1.14, -0.33), armL: open(0.21, 1.06, -0.27), head: { nod: 5, turn: 6 } }],
  [2.6, { armR: chop(0.12, 1.24, -0.36), armL: open(0.17, 1.06, -0.24), head: { nod: 2, turn: -4 } }],
  [2.9, { armR: chop(0.12, 1.13, -0.38), head: { nod: 7 } }],
  [3.25, { armR: chop(0.16, 1.25, -0.37), head: { nod: 1 } }],
  [3.55, { armR: chop(0.17, 1.13, -0.39), head: { nod: 7, tilt: 3 } }],
  [4.3, { armR: open(0.38, 1.25, -0.24), armL: open(0.36, 1.22, -0.22), arms: { shrug: 11 }, head: { nod: -2, tilt: -7, turn: 5 }, spine: { bend: -1 } }],
  [5.0, { armR: open(0.4, 1.24, -0.23), armL: open(0.38, 1.21, -0.21) }],
  [5.7, { armR: open(0.22, 1.12, -0.29), armL: open(0.16, 1.1, -0.24), arms: { shrug: 0 }, head: { nod: 3, tilt: 0, turn: 0 } }],
  [6.9, { armR: { ik: 0, hold: 0, curl: 0.35 }, armL: { ik: 0, hold: 0, curl: 0.35 }, spine: { bend: 1 } }],
], { loop: true, lag: { hands: 0.07, head: -0.05, spine: -0.03 } });

/** One hand in the pocket, the other makes the "tane tane" gesture: finger tips together, shaken in the rhythm of the words. */
const insist = keyed(7, [
  [0, { armL: POCKETS.arms }],
  [0.6, { armR: fingersUp(0.16, 1.24, -0.31), head: { nod: 5 } }],
  [0.95, { armR: { y: 1.17, z: -0.34 }, head: { nod: 8 } }],
  [1.3, { armR: { y: 1.26, z: -0.32 }, head: { nod: 3 } }],
  [1.65, { armR: { y: 1.18, z: -0.35 }, head: { nod: 8 } }],
  [2.0, { armR: { y: 1.26, z: -0.32 }, head: { nod: 3 } }],
  [2.35, { armR: { y: 1.19, z: -0.35 }, head: { nod: 7, turn: 5 } }],
  [3.2, { armR: heart, head: { nod: 9, tilt: 6, turn: 2 }, spine: { bend: 5 } }],
  [4.1, { armR: { y: 1.335 } }],
  [4.9, { armR: open(0.3, 1.16, -0.33), head: { nod: 1, tilt: 0 }, spine: { bend: 1 } }],
  [5.5, { armR: open(0.33, 1.15, -0.32) }],
  [6.4, { armR: { ik: 0, hold: 0 }, head: { nod: 3, turn: 0 } }],
], { loop: true, lag: { hands: 0.06, head: -0.04 } });

/** Tells where to go: points down the street, then the turn. */
const direct = keyed(9, [
  [0, {}],
  [0.9, { armR: hand(0.42, 1.47, -0.42, { on: 'chest', point: [0.62, 0.06, -0.78], palm: [-0.5, -0.75, -0.4], elbow: [0.6, -0.75, 0.2], curl: 0.45, thumb: 0.4 }), head: { turn: -34, nod: 0 }, spine: { turn: -12 } }],
  [1.6, { armR: { x: 0.46, y: 1.5, z: -0.45 } }],
  [2.4, { head: { turn: 4, nod: 4 } }],
  [3.0, { armR: { x: 0.44, y: 1.44, z: -0.44 }, head: { turn: -30 } }],
  [3.8, { armR: hand(0.18, 1.3, -0.45, { on: 'chest', point: [-0.55, 0.25, -0.8], palm: [-0.75, 0, 0.65], elbow: [0.65, -0.7, 0.2], curl: 0.15, thumb: 0.1 }), head: { turn: 8 }, spine: { turn: -2 } }],
  [4.5, { armR: hand(-0.12, 1.32, -0.38, { on: 'chest', point: [-0.93, 0.2, -0.3], palm: [-0.2, -0.1, 0.95], elbow: [0.75, -0.6, 0.1], curl: 0.15, thumb: 0.1 }), head: { turn: 22 }, spine: { turn: 8 } }],
  [5.4, { armR: open(0.26, 1.15, -0.32), armL: open(0.24, 1.1, -0.26), head: { turn: 0, nod: 5 }, spine: { turn: 0 } }],
  [6.3, { armR: { y: 1.13 }, head: { nod: 2 } }],
  [7.4, { armR: { ik: 0, hold: 0 }, armL: { ik: 0, hold: 0 } }],
], { loop: true, lag: { hands: 0.08, head: -0.08, spine: -0.04 } });

const talking = (gesture: (c: Controls, u: number) => void, seconds: number, side: number): ClipDef => ({
  seconds, loop: true, fps: 24,
  author: (c, u) => {
    gesture(c, u);
    apply(c, FEET);
    weight(c, side * shifting(u), 0.7);
    breathe(c, u, 2);
    sway(c, u, 0.6);
    speak(c, u, seconds * 4, 2);
  },
});

const WAVE_KEYS: Key[] = [
  [0, {}],
  [0.45, { armR: hand(0.36, 1.78, -0.12, { on: 'chest', point: [0.05, 1, -0.05], palm: [-0.1, 0, -1], elbow: [0.8, -0.55, 0], curl: 0.08, thumb: 0 }), head: { nod: -3, turn: -5 }, spine: { side: 3 } }],
];
for (let i = 0; i < 5; i++) WAVE_KEYS.push([0.72 + i * 0.27, { armR: i % 2 ? { x: 0.28, px: -0.3, y: 1.79 } : { x: 0.46, px: 0.42, y: 1.77 } }]);
WAVE_KEYS.push([2.7, { armR: { ik: 0, hold: 0 }, head: { nod: 2, turn: 0 }, spine: { side: 0 } }]);

// Two steps to the right, one kick, one step back: the slow opening figure of a halay, eight counts.
const COUNT = 0.5;
const halay = keyed(8 * COUNT, [
  [0, { legL: plant(0.1, 0), legR: plant(0.1, 0), hips: { x: 0, y: -0.015 } }],
  [0.5 * COUNT, { legR: { ik: 1, x: 0.24, y: 0.07, z: -0.04 }, hips: { x: 0.0, y: -0.01 } }],
  [COUNT, { legR: { x: 0.36, y: 0, z: -0.02 }, hips: { x: 0.13, y: -0.045 } }],
  [1.5 * COUNT, { legL: { x: 0.0, y: 0.07, z: -0.16 }, hips: { x: 0.24, y: -0.012 } }],
  [2 * COUNT, { legL: { x: -0.17, y: 0, z: -0.17 }, hips: { x: 0.24, y: -0.05 } }],
  [2.5 * COUNT, { legR: { x: 0.42, y: 0.07, z: -0.03 }, hips: { x: 0.25, y: -0.012 } }],
  [3 * COUNT, { legR: { x: 0.52, y: 0, z: 0 }, hips: { x: 0.42, y: -0.05 } }],
  [3.6 * COUNT, { legL: { x: -0.36, y: 0.2, z: -0.3, pitch: 12 }, hips: { x: 0.5, y: 0 } }],
  [4 * COUNT, { legL: { x: -0.4, y: 0.24, z: -0.42, pitch: 18 }, hips: { x: 0.505, y: -0.012 } }],
  [4.5 * COUNT, { legL: { x: -0.24, y: 0.08, z: -0.12, pitch: 0 }, hips: { x: 0.46, y: -0.01 } }],
  [5 * COUNT, { legL: { x: -0.12, y: 0, z: 0 }, hips: { x: 0.26, y: -0.05 } }],
  [5.5 * COUNT, { legR: { x: 0.36, y: 0.07, z: -0.05 }, hips: { x: 0.16, y: -0.01 } }],
  [6 * COUNT, { legR: { x: 0.22, y: 0, z: 0 }, hips: { x: 0.14, y: -0.05 } }],
  [6.5 * COUNT, { legL: { x: 0.02, y: 0.09, z: -0.04 }, hips: { x: 0.12, y: 0 } }],
  [7 * COUNT, { legL: { x: 0.1, y: 0, z: 0 }, hips: { x: 0.02, y: -0.05 } }],
  [7.5 * COUNT, { legR: { x: 0.14, y: 0.05, z: 0 }, hips: { x: -0.03, y: -0.005 } }],
], { loop: true });

export const SOCIAL = {
  talk: talking(explain, 8, 1),
  'talk.insist': talking(insist, 7, -1),
  'talk.direct': talking(direct, 9, 1),
  listen: {
    seconds: 9, loop: true, fps: 15,
    author: (c, u) => {
      apply(c, { ...FEET, spine: { bend: 3 }, head: { nod: 5 } });
      weight(c, shifting(u), 0.8);
      breathe(c, u, 3);
      sway(c, u, 0.7);
      const yes = plateau(u, 0.2, 0.24, 0.36, 0.42) + 0.7 * plateau(u, 0.66, 0.7, 0.76, 0.82);
      c.head.nod += yes * (5 + 7 * wave(u, 18));
      c.head.tilt += 8 * plateau(u, 0.44, 0.52, 0.64, 0.7);
    },
  },
  'listen.folded': {
    seconds: 9, loop: true, fps: 15,
    author: (c, u) => {
      apply(c, { ...FEET, ...FOLDED, spine: { bend: 2 }, hips: { pitch: -2 }, head: { nod: 7 } });
      weight(c, -shifting(u), 0.8);
      breathe(c, u, 3, 1.2);
      sway(c, u, 0.6);
      c.head.nod += plateau(u, 0.5, 0.54, 0.64, 0.7) * (4 + 6 * wave(u, 16));
      c.head.turn -= 16 * plateau(u, 0.12, 0.2, 0.32, 0.4);
      c.head.tilt -= 6 * plateau(u, 0.12, 0.2, 0.32, 0.4);
    },
  },
  wave: { seconds: 2.8, loop: false, next: 'idle', author: keyed(2.8, WAVE_KEYS, { lag: { hands: 0.04 }, base: FEET }) },
  phone: {
    // At the ear, right hand; walks up and down on the spot with the eyes.
    seconds: 9, loop: true, fps: 15,
    author: (c, u) => {
      apply(c, {
        ...FEET, spine: { bend: 2 }, head: { nod: 5, tilt: -7 },
        armR: hand(0.112, 1.612, -0.05, { on: 'head', point: [-0.12, 0.78, 0.6], palm: [-0.95, -0.05, -0.1], elbow: [0.6, -0.8, -0.2], curl: 0.55, thumb: 0.3 }),
      });
      weight(c, shifting(u), 1);
      breathe(c, u, 3);
      sway(c, u);
      speak(c, u, 26, 2);
      apply(c, { armL: { raise: 12 + 14 * plateau(u, 0.55, 0.62, 0.72, 0.8), elbow: 22 + 58 * plateau(u, 0.55, 0.62, 0.72, 0.8), roll: 10 - 60 * plateau(u, 0.55, 0.62, 0.72, 0.8) } });
      const side = 26 * plateau(u, 0.1, 0.2, 0.35, 0.45) - 12 * plateau(u, 0.5, 0.6, 0.8, 0.9);
      c.head.turn += side;
      c.spine.turn += 0.6 * side;
    },
  },
  'phone.text': {
    seconds: 6, loop: true, fps: 20,
    author: (c, u) => {
      apply(c, {
        ...FEET, spine: { bend: 8 }, head: { nod: 33 },
        armR: hand(0.045, 1.19, -0.29, { on: 'chest', point: [-0.35, 0.72, -0.6], palm: [-0.3, 0.55, 0.78], elbow: [0.5, -0.85, 0.15], curl: 0.5, thumb: 0.4 }),
        armL: hand(0.045, 1.18, -0.285, { on: 'chest', point: [-0.4, 0.7, -0.58], palm: [-0.35, 0.55, 0.75], elbow: [0.5, -0.85, 0.15], curl: 0.5, thumb: 0.4 }),
      });
      weight(c, 0.9 * shifting(u), 0.8);
      breathe(c, u, 2);
      c.armR.thumb += 0.35 * wave(u, 17) * plateau(u, 0.1, 0.12, 0.7, 0.74);
      c.armL.thumb += 0.35 * wave(u, 13, 0.4) * plateau(u, 0.1, 0.12, 0.7, 0.74);
      c.head.turn += 2 * drift(u, 2);
      c.head.nod -= 26 * plateau(u, 0.76, 0.81, 0.91, 0.97);
      c.head.turn += 18 * plateau(u, 0.76, 0.81, 0.91, 0.97);
    },
  },
  selfie: {
    seconds: 6, loop: true, fps: 15,
    author: (c, u) => {
      const smile = plateau(u, 0.2, 0.28, 0.72, 0.8);
      apply(c, {
        ...FEET, hips: { yaw: 10, pitch: -1 }, spine: { bend: -3, turn: 8, side: 5 }, head: { nod: -6, turn: -12, tilt: 9 * smile },
        armR: hand(0.27, 1.7, -0.53, { on: 'chest', point: [-0.25, 0.9, -0.35], palm: [-0.35, -0.2, 0.92], elbow: [0.7, -0.7, 0.1], curl: 0.5, thumb: 0.5 }),
        armL: { raise: 5, elbow: 18 },
      });
      weight(c, 1, 0.9);
      breathe(c, u, 2);
      c.armR.x += 0.02 * drift(u, 1);
      c.armR.y += 0.015 * drift(u, 1, 0.4);
      c.head.jaw = 5 * smile;
      // A V sign beside the face for the picture.
      const v = smile;
      apply(c, { armL: { ...hand(0.2, 1.55, -0.26, { on: 'chest', point: [0.1, 0.98, -0.1], palm: [-0.1, 0.05, -1], elbow: [0.6, -0.8, 0.1], curl: 0.35, thumb: 0.9 }), ik: v, hold: v } });
    },
  },
  clap: {
    seconds: 4, loop: true, fps: 40,
    author: (c, u) => {
      const beat = 0.5 + 0.5 * wave(u, 13), apart = 0.012 + 0.115 * beat ** 0.8, accent = 0.02 * wave(u, 1);
      apply(c, {
        ...FEET, spine: { bend: 1 }, head: { nod: 2 },
        armR: hand(apart, 1.27 + accent, -0.33, { on: 'chest', point: [-0.18 - 0.2 * beat, 0.72, -0.62], palm: [-1, 0.1 * beat, 0.25], elbow: [0.65, -0.75, 0.1], curl: 0.1, thumb: 0.1 }),
        armL: hand(apart, 1.255 + accent, -0.325, { on: 'chest', point: [-0.18 - 0.2 * beat, 0.72, -0.62], palm: [-1, -0.05, 0.2], elbow: [0.65, -0.75, 0.1], curl: 0.1, thumb: 0.1 }),
      });
      weight(c, wave(u, 1), 0.5);
      breathe(c, u, 1);
      c.head.nod += 1.5 * wave(u, 13, 0.02);
      c.head.turn += 7 * drift(u);
    },
  },
  dance: {
    // Loose two-step at 118 beats a minute: knees on the beat, hips and shoulders against each other.
    seconds: 8 * (60 / 118), loop: true, fps: 30,
    author: (c, u) => {
      const beat = wave(u, 8), side = wave(u, 2), late = wave(u, 2, 0.04);
      const step = (at: number): number => 0.075 * plateau((u * 2) % 1, at, at + 0.12, at + 0.16, at + 0.28) + 0.075 * plateau((u * 2) % 1, at - 1, at - 0.88, at - 0.84, at - 0.72);
      const tap = (at: number): number => bump((u * 2) % 1, at, at + 0.3);
      apply(c, {
        hips: { x: 0.085 * side, y: -0.055 - 0.022 * beat, roll: -7 * late, yaw: 9 * wave(u, 2, 0.12), pitch: 5 },
        spine: { bend: 5 + 3 * beat, side: 9 * late, turn: -13 * wave(u, 2, 0.1) }, head: { nod: 5 + 4 * wave(u, 8, 0.02), tilt: 6 * side, turn: 7 * wave(u, 1), level: 0.6 },
        legL: plant(0.17 - 0.05 * tap(0.02), 0, { y: step(0.02), pitch: -16 * tap(0.02), yaw: 12 }), legR: plant(0.17 - 0.05 * tap(0.52), 0, { y: step(0.52), pitch: -16 * tap(0.52), yaw: 12 }),
        armL: { raise: 32 + 16 * wave(u, 2, 0.2), out: 26, elbow: 92 + 14 * beat, twist: 18 + 14 * wave(u, 4), roll: 34, curl: 0.55 },
        armR: { raise: 32 - 16 * wave(u, 2, 0.2), out: 26, elbow: 92 + 14 * beat, twist: 18 - 14 * wave(u, 4), roll: 34, curl: 0.55 },
      });
      apply(c, { arms: { shrug: 4 + 5 * wave(u, 8, 0.05) } });
    },
  },
  'dance.ciftetelli': {
    // Arms up and out, fingers snapping, hips drawing a lying eight, the chest shimmers.
    seconds: 4.4, loop: true, fps: 30,
    author: (c, u) => {
      const s = wave(u, 2), s2 = wave(u, 2, 0.125), beat = wave(u, 8), snap = 0.5 + 0.5 * wave(u, 8, 0.03);
      const arm = (phase: number): Partial<Controls['armL']> =>
        hand(0.42 + 0.05 * wave(u, 2, phase), 1.66 + 0.09 * wave(u, 1, phase), -0.2 + 0.06 * wave(u, 2, phase + 0.2), {
          on: 'chest', point: [-0.35 + 0.35 * wave(u, 2, phase + 0.1), 0.85, -0.3 + 0.25 * wave(u, 2, phase)], palm: [-0.75, 0.15, -0.5 + 0.3 * wave(u, 2, phase)], elbow: [0.85, -0.5, 0.1], curl: 0.25 + 0.4 * snap, thumb: 0.4 + 0.5 * snap,
        });
      apply(c, {
        hips: { x: 0.055 * s, z: 0.02 * wave(u, 4), y: -0.045 - 0.012 * beat, roll: -9 * s2, yaw: 12 * wave(u, 2, 0.2), pitch: 4 + 4 * wave(u, 4, 0.1) },
        spine: { side: 11 * s2, turn: -12 * wave(u, 2, 0.2) + 2.5 * wave(u, 24), bend: -3 }, head: { nod: 1 + 2 * beat, turn: 12 * wave(u, 1), tilt: 6 * s, level: 0.7 },
        legL: plant(0.12, -0.03, { pitch: -18 * bump(u * 2, 0.55, 0.95), yaw: 12 }), legR: plant(0.12, 0.03, { pitch: -18 * bump(u * 2, 0.05, 0.45), yaw: 12 }),
        armL: arm(0), armR: arm(0.5),
      });
      apply(c, { arms: { shrug: 5 } });
    },
  },
  halay: {
    // Little fingers hooked at shoulder height, everybody in the row on the same count. Neighbours stand 0.62 m apart.
    seconds: 8 * COUNT, loop: true, fps: 30,
    author: (c, u) => {
      halay(c, u);
      const beat = wave(u, 8, 0.02), pull = 0.03 * wave(u, 4);
      apply(c, {
        arms: hand(0.315, 1.425 + pull, -0.12, { on: 'chest', point: [0.12, 0.97, -0.2], palm: [-0.45, 0.15, -0.88], elbow: [0.2, -0.95, -0.12], curl: 0.75, thumb: 0.6, shrug: 3 + 5 * wave(u, 8, 0.06) }),
        hips: { pitch: 2 }, spine: { bend: 2 + 2.5 * beat }, head: { nod: 1 + 2 * beat, turn: -16 + 10 * wave(u, 1, 0.3) },
      });
    },
  },
} satisfies Record<string, ClipDef>;

