/** What a hand does on a cat and on a dog. A gesture says where the palm is on the body and what the animal feels; nothing else. */
import { lerp, smoothstep, TAU } from '@core';
import type { Feel, Posture } from '@kit/animal/live/feel.ts';

/** Where one hand is. Angles count towards the person: 0 on top, 1.57 on the near flank, pi underneath. */
export interface Touch {
  /** Along the trunk, see `LiveBeast.surface`. */
  s: number;
  angle: number;
  /** Metres above the fur; 0 = the palm rests on it. */
  lift: number;
  /** 0 = flat palm, 1 = fingertips that scratch. */
  tips: number;
  /** Direction of the fingers: 0 = straight away from the person, 1 = to the person's left, as a forearm that comes from the right lies best. */
  inward: number;
}

export const touch = (): Touch => ({ s: 12, angle: 0, lift: 0.1, tips: 0, inward: 0.3 });

/** One run of a gesture. */
export interface Turn {
  /** Seconds since its start and in all. */
  t: number;
  seconds: number;
  /** Beats a second, a little different every time, and three more dice, 0..1. */
  beat: number;
  dice: readonly [number, number, number];
  /** Where the person is, seen from the animal. */
  side: 1 | -1;
  /** Part of the trunk within reach, `head` > `tail`. */
  head: number;
  tail: number;
  /** Place along the trunk after a share of the way from s = a to s = b, even in metres. */
  way(a: number, b: number, share: number): number;
}

export interface Gesture {
  id: string;
  who: 'cat' | 'dog';
  postures: readonly Posture[];
  weight: number;
  seconds: readonly [number, number];
  beat: readonly [number, number];
  /** `trunk` = `Touch` counts; the others hold the hand out: under a paw, before the nose. */
  at?: 'paw' | 'nose';
  /** How much trust it asks for, 0..1. */
  trust?: number;
  /** Needs this place within reach. */
  needs: number;
  /** Both hands on a head that is turned to the person: the right one on its left cheek. */
  both?: boolean;
  run(g: Turn, hand: Touch, feel: Feel): void;
}

/** Beats that are not a clockwork: the phase runs a little ahead and behind. */
const beats = (g: Turn): number => g.t * g.beat + 0.09 * Math.sin(g.t * 1.7 + g.dice[0] * 6) + 0.05 * Math.sin(g.t * 4.1 + g.dice[1] * 6);
const near = (s: number, at: number, wide: number): number => Math.max(0, 1 - Math.abs(s - at) / wide);

/** From the head to the tail with the flat hand; it comes back through the air. */
function stroke(who: 'cat' | 'dog', from: number, to: number): Gesture['run'] {
  const CONTACT = 0.7, high = who === 'cat' ? 0.075 : 0.09;
  return (g, h, f) => {
    const n = Math.max(0, beats(g)), i = Math.floor(n), u = n - i, a = Math.min(from, g.head), b = Math.max(to, g.tail);
    // Every second stroke begins at the neck or ends early.
    const start = i % 3 === 1 ? lerp(a, 9.5, 0.6 * g.dice[0]) : a, end = i % 3 === 2 ? lerp(b, 5, 0.6 * g.dice[1]) : b, drift = 0.1 + 0.28 * ((i * 0.618 + g.dice[2]) % 1);
    if (u < CONTACT) {
      const v = u / CONTACT, k = 0.55 * v + 0.45 * smoothstep(0, 1, v);
      h.s = g.way(start, end, k);
      h.lift = 0;
      h.angle = drift + 0.12 * Math.sin(v * 3);
    } else {
      const v = (u - CONTACT) / (1 - CONTACT), k = smoothstep(0, 1, v);
      h.s = g.way(end, a, k);
      h.lift = high * Math.sin(Math.PI * Math.min(1, v * 1.02));
      h.angle = drift;
    }
    h.tips = 0;
    h.inward = 0.45;
    const on = h.lift < 0.02 ? 1 : 0.35, s = h.s;
    f.push = Math.max(near(s, 12, 3), 0.25) * on;
    f.arch = near(s, 5.8, 4) * on;
    f.rump = near(s, 1.8, 2.6) * on;
    f.tail = who === 'cat' ? 0.75 + 0.25 * f.rump : 0.6;
    f.shiver = who === 'cat' ? f.rump * 0.9 + 0.15 : 0;
    f.wag = 0.7;
    f.lean = g.side * 0.5;
  };
}

/** Small circles with the fingertips. */
function scratch(s: number, angle: number, wide: number, set: (f: Feel, g: Turn, pulse: number) => void, tips = 0.85): Gesture['run'] {
  return (g, h, f) => {
    const p = beats(g) * TAU, slow = g.t * 0.9 + g.dice[1] * 6;
    h.s = s + 0.22 * wide * Math.cos(p) + 0.3 * wide * Math.sin(slow);
    h.angle = angle + 0.09 * wide * Math.sin(p) + 0.12 * wide * Math.sin(slow * 0.7);
    h.lift = 0;
    h.tips = tips;
    h.inward = 0.25;
    set(f, g, 0.5 + 0.5 * Math.sin(p));
  };
}

const CAT_UP: readonly Posture[] = ['stand', 'sit', 'lie'], DOG_UP: readonly Posture[] = ['stand', 'sit'];

export const GESTURES: readonly Gesture[] = [
  { id: 'long', who: 'cat', postures: CAT_UP, weight: 5, seconds: [4.4, 6.4], beat: [0.55, 0.68], needs: 7, run: stroke('cat', 12.6, 2) },
  { id: 'ear', who: 'cat', postures: CAT_UP, weight: 3, seconds: [2.4, 4], beat: [2, 2.6], needs: 11, run: scratch(10.6, 0.9, 1, (f, g, pulse) => {
    f.push = 0.35;
    f.tilt = -g.side * (0.34 + 0.05 * pulse);
    f.turn = -g.side * 0.14;
    f.tail = 0.6;
    f.shiver = 0.2;
  }) },
  { id: 'chin', who: 'cat', postures: CAT_UP, weight: 3, seconds: [2.6, 4.2], beat: [1.3, 1.7], needs: 12, trust: 0.25, run: scratch(12.7, 2.55, 1.2, (f, g, pulse) => {
    f.chin = 0.8 + 0.15 * pulse;
    f.turn = -g.side * 0.2;
    f.tilt = g.side * 0.12;
    f.tail = 0.5;
  }, 0.55) },
  { id: 'cheek', who: 'cat', postures: CAT_UP, weight: 2, seconds: [2.2, 3.4], beat: [0.8, 1], needs: 12, run: (g, h, f) => {
    const u = beats(g) % 1, k = u < 0.7 ? smoothstep(0, 1, u / 0.7) : 1 - smoothstep(0, 1, (u - 0.7) / 0.3);
    h.s = lerp(12.9, 11.6, k);
    h.angle = 1.1 - 0.15 * k;
    h.lift = u < 0.7 ? 0 : 0.03 * Math.sin((Math.PI * (u - 0.7)) / 0.3);
    h.tips = 0;
    h.inward = 0.5;
    // It is the cat that rubs along the hand.
    f.turn = -g.side * (0.42 - 0.4 * k);
    f.tilt = -g.side * 0.2;
    f.push = 0.5;
    f.tail = 0.9;
  } },
  { id: 'rump', who: 'cat', postures: ['stand'], weight: 2, seconds: [2, 3], beat: [3, 3.6], needs: 3, run: scratch(2.4, 0.12, 0.9, (f) => {
    f.rump = 1;
    f.arch = 0.2;
    f.tail = 1;
    f.shiver = 1;
    f.push = 0.2;
  }) },
  { id: 'belly', who: 'cat', postures: ['side', 'back'], weight: 5, seconds: [2.6, 4.2], beat: [0.9, 1.3], needs: 6, trust: 0.55, run: scratch(5.4, 1.95, 1.2, (f, g, pulse) => {
    f.push = 0.3 * pulse;
    f.turn = -g.side * 0.15;
  }, 0) },
  { id: 'ear-low', who: 'cat', postures: ['side', 'back'], weight: 2, seconds: [2, 3], beat: [2, 2.6], needs: 10, run: scratch(11, 1.75, 1, (f, g) => {
    f.push = 0.5;
    f.turn = -g.side * 0.2;
  }) },

  { id: 'long', who: 'dog', postures: ['stand', 'sit', 'lie'], weight: 4, seconds: [4.6, 6.6], beat: [0.48, 0.6], needs: 6, run: stroke('dog', 11.9, 3) },
  { id: 'ruffle', who: 'dog', postures: DOG_UP, weight: 3, seconds: [1.8, 2.8], beat: [2.2, 2.8], needs: 11, run: (g, h, f) => {
    const w = Math.sin(beats(g) * TAU);
    h.s = 11.7 + 0.25 * Math.sin(g.t * 3.1);
    h.angle = 0.1 + 0.3 * w;
    h.lift = 0;
    h.tips = 0;
    h.inward = 0.4;
    f.tilt = 0.12 * w;
    f.turn = -g.side * 0.25;
    f.push = 0.4;
    f.jaw = 0.22;
    f.tail = 0.8;
    f.wag = 1;
  } },
  { id: 'ear', who: 'dog', postures: ['stand', 'sit', 'lie'], weight: 3, seconds: [2.4, 4], beat: [1.8, 2.3], needs: 11, run: scratch(10.6, 0.95, 1, (f, g, pulse) => {
    f.tilt = -g.side * (0.4 + 0.06 * pulse);
    f.turn = -g.side * 0.1;
    f.push = 0.2;
    f.lean = g.side * 0.8;
    f.tail = 0.5;
    f.wag = 0.35;
  }) },
  { id: 'pat', who: 'dog', postures: DOG_UP, weight: 2, seconds: [1.8, 2.8], beat: [1.9, 2.4], needs: 6, run: (g, h, f) => {
    const n = beats(g), u = n - Math.floor(n), open = smoothstep(0.42, 0.6, u) * (1 - smoothstep(0.82, 1, u));
    h.s = 5.6 + 0.5 * Math.sin(g.t * 1.3);
    h.angle = 0.72;
    h.lift = 0.05 * open;
    h.tips = 0;
    h.inward = 0.55;
    f.lean = g.side;
    f.tail = 0.8;
    f.wag = 1;
    f.jaw = 0.2;
    f.turn = -g.side * 0.3;
  } },
  { id: 'cheeks', who: 'dog', postures: DOG_UP, weight: 3, seconds: [2.6, 4], beat: [1.1, 1.5], needs: 12, both: true, trust: 0.3, run: (g, h, f) => {
    const w = Math.sin(beats(g) * TAU);
    h.s = 11.5 + 0.35 * w;
    h.angle = 1.12 + 0.12 * Math.cos(beats(g) * TAU);
    h.lift = 0;
    h.tips = 0;
    h.inward = 0;
    f.turn = -g.side * 0.8;
    f.tilt = 0.08 * w;
    f.push = 0.25;
    f.jaw = 0.16;
    f.tail = 0.8;
    f.wag = 1;
  } },
  { id: 'shoulder', who: 'dog', postures: DOG_UP, weight: 2, seconds: [2.4, 3.6], beat: [1.4, 1.8], needs: 7, run: scratch(7.2, 1.15, 1, (f, g) => {
    f.chin = 0.25;
    f.turn = -g.side * 0.3;
    f.tail = 0.6;
    f.wag = 0.5;
  }, 0.6) },
  { id: 'belly', who: 'dog', postures: ['back', 'side'], weight: 6, seconds: [3.4, 5.4], beat: [1, 1.4], needs: 6, trust: 0.4, run: scratch(5.4, 2.75, 1.7, (f, g, pulse) => {
    f.jaw = 0.2 + 0.08 * pulse;
    f.wag = 0.8;
    f.turn = -g.side * 0.2;
  }, 0) },
  { id: 'paw', who: 'dog', postures: ['sit'], weight: 2.5, seconds: [2.6, 3.4], beat: [0.9, 1.2], needs: 9, at: 'paw', trust: 0.35, run: (g, h, f) => {
    h.lift = 0.02 * Math.sin(beats(g) * TAU);
    f.paw = smoothstep(0, 0.6, g.t) * (1 - smoothstep(g.seconds - 0.5, g.seconds, g.t));
    f.turn = -g.side * 0.45;
    f.jaw = 0.2;
    f.wag = 0.9;
  } },
  { id: 'lick', who: 'dog', postures: DOG_UP, weight: 1.6, seconds: [1.8, 2.8], beat: [2, 2.5], needs: 13, at: 'nose', run: (g, _h, f) => {
    const w = 0.5 + 0.5 * Math.sin(beats(g) * TAU);
    f.turn = -g.side * 0.3;
    f.sniff = 0.25 - 0.12 * w;
    f.jaw = 0.16 + 0.14 * w;
    f.tail = 0.85;
    f.wag = 1;
  } },
  // Food in the open hand: only when the person has brought some.
  ...(['cat', 'dog'] as const).map((who): Gesture => ({ id: 'feed', who, postures: ['stand', 'sit', 'lie'], weight: 0, seconds: [3.6, 4.6], beat: [2.6, 3.2], needs: 9, at: 'nose', run: (g, _h, f) => {
    const w = 0.5 + 0.5 * Math.sin(beats(g) * TAU);
    f.sniff = 0.85 + 0.08 * w;
    f.jaw = 0.05 + 0.16 * w;
    f.tail = 0.6;
    f.wag = 0.7;
    f.turn = -g.side * 0.2;
  } })),
];
