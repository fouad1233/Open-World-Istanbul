/** Work and habits of the street: fishing, selling, sweeping, cooking, carrying, music, prayer, cats. */
import type { ClipDef } from '../clip.ts';
import { apply, gripOn, hand, plant, type Controls, type Patch, type V3 } from '../controls.ts';
import { bump, drift, plateau, ramp, TAU, wave } from '../curves.ts';
import { gaitClip } from '../gait.ts';
import { keyed } from '../keyed.ts';
import { WALK } from './locomotion.ts';
import { CHAIR, onChair, settle } from './sit.ts';
import { speak } from './social.ts';
import { breathe, shifting, sway, weight } from './stand.ts';

const FEET: Patch = { legL: plant(0.12, -0.05, { yaw: 9 }), legR: plant(0.13, 0.05, { yaw: 15 }) };

/** Places both hands on a stick from `low` to `high` (model space); shares of its length. */
function onStick(c: Controls, low: V3, high: V3, right: number, left: number, o: Parameters<typeof gripOn>[5] = {}, leftDown = false): void {
  const d: V3 = [high[0] - low[0], high[1] - low[1], high[2] - low[2]], at = (t: number): V3 => [low[0] + d[0] * t, low[1] + d[1] * t, low[2] + d[2] * t];
  const r = at(right), l = at(left);
  apply(c, {
    armR: gripOn(r[0], r[1], r[2], d, [-0.8, 0, -0.35], o),
    armL: gripOn(-l[0], l[1], l[2], leftDown ? [d[0], -d[1], -d[2]] : [-d[0], d[1], d[2]], leftDown ? [-0.35, -0.3, -0.9] : [-0.8, 0, -0.35], o),
  });
}

/** Rod of the angler: from the belly over the railing. */
export const ROD = { butt: [0.07, 0.93, -0.17] as V3, tip: [0.0, 2.7, -2.6] as V3 };

const BOX = (y: number): Patch => ({
  arms: hand(0.185, y, -0.33, { on: 'chest', point: [-0.3, -0.35, -0.88], palm: [-0.55, 0.8, -0.1], elbow: [0.5, -0.8, 0.35], curl: 0.3, thumb: 0.1 }),
});
const HANDLE: Patch = { arms: gripOn(0.24, 0.98, -0.5, [-1, 0, 0], [0, -0.35, -0.94], { elbow: [0.65, -0.75, 0.25] }) };

const strum = (c: Controls, u: number): void => {
  const beat = wave(u, 16), phrase = plateau(u, 0, 0.06, 0.4, 0.5);
  apply(c, {
    armR: hand(0.1, 0.8 + 0.045 * beat, -0.31 - 0.006 * beat, { point: [-0.78, -0.35 - 0.2 * beat, -0.1], palm: [-0.1, -0.1, 0.98], elbow: [0.85, -0.35, 0.1], curl: 0.45, thumb: 0.7 }),
    armL: hand(0.4 - 0.13 * phrase + 0.03 * wave(u, 6), 1.0 - 0.045 * phrase + 0.01 * wave(u, 6), -0.345, { point: [-0.3, 0.75, 0.35], palm: [0.15, 0.55, 0.82], elbow: [0.6, -0.8, 0.05], curl: 0.5 + 0.12 * wave(u, 10), thumb: 0.5 }),
  });
};

/** One rakat, slowly: standing, bowing, standing, prostration, sitting, prostration. Knees, hands and forehead touch the ground. */
const FOLDED_LOW: Patch = {
  armR: hand(-0.02, 1.1, -0.15, { on: 'hips', point: [-0.98, 0.05, 0.05], palm: [0, 0, 1], elbow: [0.7, -0.7, 0.2], curl: 0.2 }),
  armL: hand(-0.02, 1.075, -0.13, { on: 'hips', point: [-0.98, 0.05, 0.05], palm: [0, 0, 1], elbow: [0.7, -0.7, 0.2], curl: 0.2 }),
};
const AT_SIDES: Patch = { arms: { ik: 0, hold: 0, raise: 2, elbow: 10 } };
const UPRIGHT: Patch = { hips: { y: 0, z: 0, pitch: 1 }, spine: { bend: 0 }, head: { nod: 14, level: 1 }, legs: plant(0.09, 0, { yaw: 3 }) };
const BOWED: Patch = {
  hips: { y: 0, z: 0.13, pitch: 70 }, spine: { bend: 14 }, head: { nod: 74, level: 1 }, legs: plant(0.09, 0, { yaw: 3 }),
  arms: hand(0.1, 0.52, -0.085, { on: 'thigh', point: [0.1, -0.95, -0.15], palm: [0, 0.05, 1], elbow: [0.9, 0, 0.3], curl: 0.3 }),
};
const KNEEL_FEET = plant(0.09, 0, { yaw: 2, pitch: -80, kneeUp: -2 });
const PROSTRATE: Patch = {
  hips: { tall: 0, y: -0.46, z: -0.53, pitch: 88 }, spine: { bend: 44 }, head: { nod: 4, level: 0 }, legs: KNEEL_FEET,
  arms: hand(0.2, 0.03, -1.0, { point: [-0.08, -0.05, -1], palm: [0, -1, 0], elbow: [0.85, 0.35, 0.2], curl: 0.02, thumb: 0 }),
};
const SITTING: Patch = {
  hips: { tall: 0, y: -0.585, z: -0.265, pitch: -4 }, spine: { bend: 9 }, head: { nod: 16, level: 1 }, legs: { ...KNEEL_FEET, kneeUp: -0.8 },
  arms: hand(0.09, 0.7, -0.1, { on: 'thigh', point: [-0.1, -0.98, 0], palm: [0, 0, 1], elbow: [0.6, -0.5, 0.6], curl: 0.1 }),
};
const rakat = keyed(26, [
  [0, { ...UPRIGHT, ...FOLDED_LOW, hips: { ...UPRIGHT.hips, tall: 1 } }],
  [6.5, {}],
  [8.2, BOWED],
  [10.4, {}],
  [12, { ...UPRIGHT, ...AT_SIDES }],
  [12.8, {}],
  [13.9, { hips: { tall: 0, y: -0.3, z: -0.12, pitch: 26 }, spine: { bend: 20 }, legs: { pitch: -52 }, arms: { raise: 24, elbow: 20 } }],
  [14.9, { hips: { tall: 0, y: -0.45, z: -0.5, pitch: 45 }, spine: { bend: 28 }, head: { level: 0.4 }, legs: KNEEL_FEET, arms: hand(0.2, 0.14, -0.96, { point: [-0.08, -0.1, -1], palm: [0, -1, 0], elbow: [0.8, 0.1, 0.5], curl: 0.05, thumb: 0 }) }],
  [15.9, PROSTRATE],
  [18.0, {}],
  [19.4, SITTING],
  [20.6, {}],
  [21.8, PROSTRATE],
  [23.3, {}],
  [24.4, { hips: { tall: 0, y: -0.44, z: -0.16, pitch: 38 }, spine: { bend: 26 }, head: { level: 0.7, nod: 12 }, legs: { pitch: -52, kneeUp: 0 }, arms: hand(0.12, 0.5, -0.09, { on: 'thigh', point: [0, -0.98, 0], palm: [0, 0, 1], elbow: [0.6, -0.3, 0.7], curl: 0.2 }) }],
  [25.2, { hips: { tall: 0.8, y: -0.1, z: 0.01, pitch: 14 }, spine: { bend: 10 }, head: { level: 1 }, legs: plant(0.09, 0, { yaw: 3 }), arms: { ik: 0, hold: 0 } }],
], { loop: true });

export const WORK = {
  fish: {
    // Both hands on the rod over a railing; a twitch, then a few turns of the reel.
    seconds: 14, loop: true, fps: 15,
    author: (c, u) => {
      const strike = plateau(u, 0.5, 0.52, 0.6, 0.72), reel = plateau(u, 0.58, 0.62, 0.8, 0.84), slow = 0.02 * drift(u, 2);
      apply(c, { ...FEET, hips: { pitch: 2 }, spine: { bend: 4 - 9 * strike }, head: { nod: 9 } });
      weight(c, shifting(u), 0.8);
      breathe(c, u, 4);
      const [bx, by, bz] = ROD.butt, lift = 0.75 * strike + slow * 4, tip: V3 = [ROD.tip[0], ROD.tip[1] + lift, ROD.tip[2] + 0.5 * strike];
      onStick(c, [bx, by + 0.03 * strike, bz + 0.03 * strike], tip, 0.055, 0.15, { elbow: [0.6, -0.8, 0.2] });
      if (reel > 0) {
        const a = TAU * 16 * u;
        c.armL.x += reel * (-0.075 + 0.035 * Math.cos(a)) + reel * 0.05;
        c.armL.y += reel * (-0.03 + 0.035 * Math.sin(a));
        c.armL.z += reel * 0.05;
      }
      c.head.turn += 26 * plateau(u, 0.12, 0.18, 0.28, 0.34) + 3 * drift(u, 3);
      c.head.nod += 6 * plateau(u, 0.6, 0.64, 0.8, 0.86);
    },
  },
  sell: {
    // Calls out with a hand at the mouth, then shows the goods.
    seconds: 8, loop: true, fps: 20,
    author: (c, u) => {
      const call = plateau(u, 0.02, 0.09, 0.4, 0.48), show = plateau(u, 0.5, 0.57, 0.86, 0.95);
      apply(c, FEET);
      weight(c, shifting(u), 0.8);
      sway(c, u, 0.6);
      breathe(c, u, 2, 1.6);
      apply(c, {
        armR: { ...hand(0.085, 1.56, -0.13, { on: 'head', point: [-0.25, 0.72, -0.6], palm: [-0.85, 0.1, -0.5], elbow: [0.8, -0.6, -0.1], curl: 0.15, thumb: 0.1 }), ik: call, hold: call, curl: 0.3 - 0.15 * call },
        armL: { ...hand(0.32 + 0.1 * wave(u, 4), 1.08, -0.38, { on: 'chest', point: [0.45, -0.05, -0.9], palm: [-0.2, 0.96, -0.1], elbow: [0.6, -0.75, 0.3], curl: 0.12, thumb: 0.05 }), ik: show, hold: show, curl: 0.3 - 0.2 * show },
      });
      c.head.turn += 34 * wave(u, 1, 0.12) * call + 14 * show;
      c.head.nod += 8 * show - 7 * call;
      c.spine.turn += 10 * wave(u, 1, 0.12) * call + 8 * show;
      speak(c, u, 22, 2);
      c.head.jaw = Math.max(c.head.jaw * 0.7, call * (13 + 7 * wave(u, 6)));
    },
  },
  sweep: {
    seconds: 5.4, loop: true, fps: 24,
    author: (c, u) => {
      const s = wave(u, 4), lift = 0.06 * plateau((u * 4) % 1, 0.5, 0.6, 0.85, 0.98), walk = drift(u, 1);
      apply(c, {
        hips: { y: -0.035, pitch: 9, yaw: -7 * s, x: 0.03 * s }, spine: { bend: 17, turn: -9 * s, side: -3 }, head: { nod: 26, turn: -9 * s },
        legL: plant(0.15, -0.12, { yaw: 8 }), legR: plant(0.15, 0.14, { yaw: 18, pitch: -7 - 7 * s }),
      });
      const low: V3 = [0.34 * s - 0.05, 0.03 + lift, -0.72 - 0.05 * walk], high: V3 = [0.12 + 0.05 * s, 1.42, -0.22];
      onStick(c, low, high, 0.88, 0.62, { elbow: [0.75, -0.6, 0.2] });
    },
  },
  cook: {
    // At a stove: stirs, shakes the pan.
    seconds: 6, loop: true, fps: 24,
    author: (c, u) => {
      const stir = 1 - plateau(u, 0.62, 0.67, 0.86, 0.92), a = TAU * 8 * u, toss = plateau(u, 0.66, 0.7, 0.84, 0.88) * wave(u, 9);
      apply(c, {
        ...FEET, hips: { pitch: 3 }, spine: { bend: 11 }, head: { nod: 26 },
        armR: gripOn(0.1 + 0.055 * Math.cos(a) * stir, 1.12, -0.42 + 0.05 * Math.sin(a) * stir, [-0.15, 0.9, 0.45], [-0.85, -0.1, -0.2], { elbow: [0.75, -0.6, 0.2] }),
        armL: gripOn(0.17, 1.02 + 0.03 * Math.max(0, toss), -0.36 - 0.05 * toss, [-0.35, 0.1, -0.93], [-0.75, -0.6, 0.2], { elbow: [0.65, -0.7, 0.35] }),
      });
      weight(c, shifting(u), 0.6);
      breathe(c, u, 2);
      c.head.turn += 24 * plateau(u, 0.36, 0.42, 0.52, 0.58);
      c.head.nod -= 16 * plateau(u, 0.36, 0.42, 0.52, 0.58);
    },
  },
  'cook.doner': {
    // Long strokes down the spit with the right hand, the left holds the tray under the meat.
    seconds: 4.8, loop: true, fps: 24,
    author: (c, u) => {
      const k = (u * 4) % 1, down = k < 0.62 ? ramp(k, 0, 0.62) : 1 - ramp(k, 0.62, 1), out = k < 0.62 ? 0 : 0.07 * Math.sin((Math.PI * (k - 0.62)) / 0.38);
      apply(c, {
        ...FEET, hips: { pitch: 2, yaw: 8 }, spine: { bend: 2 + 9 * down, turn: 6, side: -4 * down }, head: { nod: 8 + 14 * down },
        armR: gripOn(0.05, 1.5 - 0.46 * down, -0.42 + out, [-0.25, 0.55, 0.8], [-0.75, -0.5, -0.1], { on: 'chest', elbow: [0.85, -0.45, 0.2] }),
        armL: hand(0.1, 0.99, -0.35, { point: [-0.5, 0.05, -0.85], palm: [-0.1, 1, 0], elbow: [0.6, -0.75, 0.3], curl: 0.3, thumb: 0.1 }),
      });
      weight(c, -0.8, 0.8);
      breathe(c, u, 1);
    },
  },
  carry: {
    seconds: 6, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, { ...FEET, ...BOX(1.02), hips: { pitch: -3 }, spine: { bend: -3 }, head: { nod: 4 } });
      weight(c, shifting(u), 0.6);
      breathe(c, u, 2, 1.3);
      c.head.turn += 5 * drift(u, 2);
    },
  },
  'carry.walk': gaitClip({
    ...WALK, speed: 1.1, cycle: 1.1, ahead: 0.3, width: 0.075, bend: -4, tilt: 0, twist: 3, shoulders: 1.5, sink: 0.006, bounce: 0.016,
    finish: (c, u) => {
      apply(c, BOX(1.02 + 0.006 * wave(u, 2, 0.1)));
    },
  }),
  'push-cart': gaitClip({
    ...WALK, speed: 1.05, cycle: 1.12, stance: 0.64, ahead: 0.24, width: 0.07, strike: 12, pushOff: 62, sink: 0.012, bounce: 0.012, tilt: 9, bend: 21, twist: 4, shoulders: 2, nod: 2,
    finish: (c) => {
      apply(c, HANDLE);
    },
  }),
  'push-cart.wait': {
    seconds: 9, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, { ...FEET, ...HANDLE, hips: { pitch: 6, z: 0 }, spine: { bend: 11 }, head: { nod: 4 } });
      weight(c, shifting(u), 0.8);
      breathe(c, u, 3);
      sway(c, u, 0.5);
      c.head.turn += 34 * plateau(u, 0.1, 0.18, 0.34, 0.42) - 34 * plateau(u, 0.55, 0.64, 0.82, 0.92);
    },
  },
  'play-saz': {
    // Bağlama on the right thigh, long neck to the left; 120 beats a minute.
    seconds: 8, loop: true, fps: 30, seat: CHAIR,
    author: (c, u) => {
      apply(c, onChair());
      settle(c, u, 2, 0);
      apply(c, { hips: { pitch: -3 }, legR: plant(0.15, -0.36, { yaw: 12, pitch: 7 * Math.max(0, wave(u, 16, 0.02)) }) });
      strum(c, u);
      c.spine.bend = 15 + 1.5 * wave(u, 8);
      c.spine.turn += 5 + 3 * wave(u, 2);
      c.head.nod = 9 + 3 * wave(u, 8, 0.02);
      c.head.turn = 26 - 16 * plateau(u, 0.5, 0.6, 0.86, 0.96);
      c.head.tilt = 6 * wave(u, 2, 0.05);
    },
  },
  pray: {
    // Open hands, palms to the sky.
    seconds: 8, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, {
        legL: plant(0.1, 0, { yaw: 6 }), legR: plant(0.1, 0, { yaw: 6 }), hips: { pitch: 2 }, spine: { bend: 4 }, head: { nod: 17 },
        arms: hand(0.075, 1.25, -0.29, { on: 'chest', point: [-0.12, 0.62, -0.75], palm: [-0.12, 0.72, 0.62], elbow: [0.55, -0.85, 0.1], curl: 0.12, thumb: 0.05 }),
      });
      breathe(c, u, 2, 1.3);
      c.hips.z += 0.008 * wave(u, 2);
      c.spine.bend += 1.5 * wave(u, 2, 0.1);
      c.head.jaw = Math.max(0, 2.5 * wave(u, 14) * plateau(u, 0.05, 0.1, 0.8, 0.9));
    },
  },
  'pray.namaz': { seconds: 26, loop: true, fps: 15, steps: [], author: rakat },
  pet: {
    // Down on the heels, the right hand strokes a cat from head to tail.
    seconds: 5, loop: true, fps: 20,
    author: (c, u) => {
      const k = (u * 3) % 1, along = k < 0.65 ? ramp(k, 0, 0.65) : 1 - ramp(k, 0.65, 1), up = k < 0.65 ? 0 : 0.09 * Math.sin((Math.PI * (k - 0.65)) / 0.35);
      apply(c, {
        hips: { tall: 0, y: -0.555, z: 0.12, pitch: 14 }, spine: { bend: 38, turn: 14, side: -5 }, head: { nod: 27, turn: -6, tilt: 5 * wave(u, 1) },
        legL: plant(0.14, -0.14, { yaw: 14, kneeOut: 0.2 }), legR: plant(0.13, 0.13, { yaw: 18, pitch: -46, kneeOut: 0.25 }),
        armR: hand(-0.05 + 0.27 * along, 0.24 + up + 0.03 * bump(k, 0.05, 0.5), -0.52 + 0.03 * along, { point: [-0.75, -0.2, -0.62], palm: [0, -1, 0.1], elbow: [0.7, -0.4, 0.3], curl: 0.22 + 0.2 * along, thumb: 0.2 }),
        armL: hand(0.05, 0.56, -0.1, { on: 'thigh', point: [-0.5, -0.8, 0], palm: [0, 0, 1], elbow: [0.8, -0.3, 0.3], curl: 0.4 }),
      });
      breathe(c, u, 1);
    },
  },
  // Bodies for a hand that is led to a real animal (modules/gameplay/animals/touch): the right arm waits, the left one rests on the knee.
  'pet.squat': {
    // Low, for a cat: sitting on the right heel with that knee on the ground, so nothing is between the arm and the animal.
    seconds: 5, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, {
        hips: { tall: 0, y: -0.59, z: 0.165, pitch: 10 }, spine: { bend: 24, turn: 4, side: -2 }, head: { nod: 20 },
        legL: plant(0.17, -0.07, { yaw: 16, kneeOut: 0.3 }), legR: plant(0.11, 0.4, { yaw: 6, pitch: -66, kneeOut: 0.15 }),
        armR: hand(0.14, 0.42, -0.42, { point: [-0.35, -0.35, -0.85], palm: [0, -1, 0.2], elbow: [0.7, -0.4, 0.3], curl: 0.2, thumb: 0.2 }),
        armL: hand(0.03, 0.66, -0.1, { on: 'thigh', point: [-0.5, -0.8, 0], palm: [0, 0, 1], elbow: [0.8, -0.3, 0.3], curl: 0.4 }),
      });
      breathe(c, u, 1);
    },
  },
  'pet.kneel': {
    seconds: 5, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, {
        hips: { tall: 0, y: -0.47, z: 0.03, pitch: 6 }, spine: { bend: 12, turn: 4, side: -1 }, head: { nod: 16 },
        legL: plant(0.13, -0.36, { yaw: 10, kneeOut: 0.12 }), legR: plant(0.12, 0.36, { yaw: 6, pitch: -68 }),
        armR: hand(0.12, 0.72, -0.42, { point: [-0.35, -0.2, -0.9], palm: [0, -1, 0.2], elbow: [0.7, -0.4, 0.3], curl: 0.2, thumb: 0.2 }),
        armL: hand(0.05, 0.56, -0.1, { on: 'thigh', point: [-0.5, -0.8, 0], palm: [0, 0, 1], elbow: [0.8, -0.3, 0.3], curl: 0.4 }),
      });
      breathe(c, u, 1);
    },
  },
  'pet.bend': {
    // For a cat on a bonnet or a wall.
    seconds: 5, loop: true, fps: 12,
    author: (c, u) => {
      apply(c, {
        hips: { pitch: 8, z: 0.03 }, spine: { bend: 9, turn: 4 }, head: { nod: 12 }, legL: plant(0.11, -0.12, { yaw: 9 }), legR: plant(0.12, 0.1, { yaw: 14 }),
        armR: hand(0.14, 1.05, -0.4, { point: [-0.35, -0.2, -0.9], palm: [0, -1, 0.2], elbow: [0.7, -0.4, 0.3], curl: 0.2, thumb: 0.2 }),
      });
      breathe(c, u, 1);
    },
  },
} satisfies Record<string, ClipDef>;
