import { strike, type Sketch } from '../dsp/sketch.ts';
import type { RecipeBook } from './recipe.ts';

/** First three formants of the eight Turkish vowels a e ı i o ö u ü. */
const VOWELS: ReadonlyArray<readonly [number, number, number]> = [
  [720, 1250, 2500], [530, 1800, 2500], [400, 1450, 2400], [300, 2200, 2900], [480, 880, 2400], [440, 1500, 2250], [330, 780, 2300], [310, 1750, 2200],
];

/** Speech without words: syllables with vowel formants, a consonant now and then, phrases with pauses. */
export function babble(s: Sketch, o: { from?: number; to?: number; pitch: number; gain: number; pan?: number; pace?: number; talk?: number }): void {
  const to = o.to ?? s.seconds, pace = o.pace ?? 1;
  let at = o.from ?? 0;
  while (at < to) {
    const phrase = s.rng.int(4, 12), tune = s.rng.range(0.92, 1.12);
    for (let i = 0; i < phrase && at < to; i++) {
      const len = s.rng.range(0.11, 0.2) / pace, [f1, f2, f3] = s.rng.pick(VOWELS), [n1, n2] = s.rng.pick(VOWELS);
      const last = i === phrase - 1, stretch = last ? 1.6 : 1, d = len * stretch;
      // The voice falls through the phrase; Turkish puts the weight near its end.
      const hz = o.pitch * tune * (1.18 - (0.3 * i) / phrase) * (i === phrase - 2 ? 1.15 : 1);
      if (s.rng.chance(0.4)) s.noise({ at, len: 0.045, env: (t) => Math.sin((Math.PI * t) / 0.045), filters: [['band', s.rng.range(2500, 6000), 1.2]], gain: 0.1 * o.gain, pan: o.pan });
      s.voice({ at: at + 0.02, len: d, hz: (t) => hz * (1 - (last ? 0.12 : 0.03) * (t / d)), breath: 0.04, close: 0.16,
        formants: [[(t) => f1 + (n1 - f1) * 0.5 * (t / d), 7, 1], [(t) => f2 + (n2 - f2) * 0.5 * (t / d), 9, 0.5], [f3, 10, 0.22]],
        env: (t) => Math.sin((Math.PI * t) / d) ** 0.6, gain: o.gain * s.rng.range(0.7, 1), pan: o.pan });
      at += d * 0.95 + s.rng.range(0, 0.05);
    }
    at += s.rng.range(0.25, 1.6) / (o.talk ?? 1);
  }
}

function crowd(s: Sketch, people: number, gain: number): void {
  for (let i = 0; i < people; i++) {
    const woman = s.rng.chance(0.45), far = s.rng.range(0.25, 1);
    babble(s, { from: -s.rng.range(0, 2), pitch: woman ? s.rng.range(185, 240) : s.rng.range(98, 140), gain: gain * far, pan: s.rng.range(-0.9, 0.9), talk: 1.2 });
  }
}

/** Steel spoon in a tulip-shaped tea glass: three to seven quick strokes, then a last tap on the rim. */
export function teaSpoon(s: Sketch, at: number, gain: number, pan = 0): void {
  const glass = s.rng.range(0.93, 1.09), strokes = s.rng.int(4, 8), beat = s.rng.range(0.13, 0.17);
  for (let i = 0; i <= strokes; i++) {
    const last = i === strokes, t = at + i * beat * s.rng.range(0.96, 1.05) + (last ? 0.12 : 0);
    s.modes({ at: t, hz: [2380, 4070, 5950, 8100, 10900].map((f) => f * glass * (i % 2 ? 1.012 : 1)), amps: [0.5, 1, 0.7, 0.4, 0.2], decay: last ? 0.5 : 0.16, damp: 0.7, gain: gain * (last ? 0.9 : s.rng.range(0.45, 0.8)), pan });
  }
}

function cup(s: Sketch, at: number, gain: number, pan: number): void {
  const f = s.rng.range(1500, 2100);
  for (let i = 0; i < 2; i++) s.modes({ at: at + i * s.rng.range(0.03, 0.07), hz: [f, f * 1.58, f * 2.41, f * 3.7], decay: 0.12, gain: gain * (i ? 0.5 : 1), pan });
}

export const people: RecipeBook = {
  'people.crowd': { seconds: 11, level: -30, loop: true, stereo: true, rate: 24000, draw(s) {
    crowd(s, 15, 0.4);
    s.bed({ colour: 'pink', filters: [['band', 480, 0.7]], gain: 0.07 });
    s.scatter(3.2, (at) => s.noise({ at, len: 0.06, env: strike(0.002, 0.045), filters: [['band', s.rng.range(500, 1500), 1]], gain: s.rng.range(0.05, 0.2), pan: s.rng.range(-1, 1) }));
  } },
  // Calls of sellers over the murmur, boxes, coins.
  'people.market': { seconds: 14, level: -28, loop: true, stereo: true, rate: 24000, draw(s) {
    crowd(s, 11, 0.32);
    for (const [at, pitch, pan] of [[0.6, 205, -0.6], [4.3, 172, 0.7], [7.4, 215, -0.5], [10.6, 180, 0.6]] as const) {
      const cry = (t: number, len: number, up: number, vowel: number): void => {
        const [f1, f2, f3] = VOWELS[vowel]!;
        s.voice({ at: t, len, hz: (x) => pitch * up * (1 + 0.05 * Math.sin((Math.PI * x) / len) + 0.012 * Math.sin(36 * x)), breath: 0.08, close: 0.1,
          formants: [[f1, 6, 1], [f2, 8, 0.75], [f3, 9, 0.5]], env: (x) => Math.min(1, x / 0.04) * Math.min(1, (len - x) / 0.12), gain: 0.62, pan });
      };
      cry(at, 0.22, 1, 1);
      cry(at + 0.26, 0.2, 1.05, 2);
      cry(at + 0.5, 0.85, 1.32, 0);
      cry(at + 1.45, 0.5, 1.1, 4);
    }
    s.scatter(0.8, (at) => {
      const pan = s.rng.range(-1, 1);
      s.modes({ at, hz: [170, 260, 415, 690], decay: 0.11, gain: 0.35, pan });
      s.noise({ at, len: 0.05, env: strike(0.001, 0.04), filters: [['band', 1300, 0.8]], gain: 0.3, pan });
    });
    s.scatter(0.5, (at) => s.modes({ at, hz: [4900, 6700, 9100], decay: 0.13, gain: 0.07, pan: s.rng.range(-1, 1) }));
  } },
  'people.cafe': { seconds: 13, level: -31, loop: true, stereo: true, rate: 48000, draw(s) {
    crowd(s, 7, 0.36);
    s.bed({ colour: 'pink', filters: [['band', 340, 0.6]], gain: 0.05 });
    for (let i = 0; i < 4; i++) teaSpoon(s, 0.8 + i * 3.2 + s.rng.range(-0.5, 0.5), s.rng.range(0.1, 0.22), s.rng.range(-0.8, 0.8));
    s.scatter(0.9, (at) => cup(s, at, s.rng.range(0.05, 0.16), s.rng.range(-0.9, 0.9)));
    // A chair leg and two backgammon pieces.
    s.noise({ at: 5.4, len: 0.35, env: (t) => Math.sin((Math.PI * t) / 0.35) * (0.5 + 0.5 * Math.sin(t * 520)), filters: [['band', 640, 2]], gain: 0.4, pan: 0.5 });
    for (const at of [8.7, 8.84, 9.3]) s.modes({ at, hz: [820, 1390, 2250], decay: 0.05, gain: 0.3, pan: -0.6 });
  } },
  // Hammer drill far away, a hammer, an angle grinder.
  'people.construction': { seconds: 12, level: -25, loop: true, rate: 32000, draw(s) {
    s.bed({ colour: 'pink', filters: [['band', 210, 0.6]], gain: 0.12 });
    for (let at = 0.5; at < 3.6; at += 1 / 27) {
      s.noise({ at, len: 0.032, env: strike(0.001, 0.028), filters: [['band', 1150, 0.7]], gain: 0.5 });
      s.modes({ at, hz: [128, 342, 905], decay: 0.03, gain: 0.28 });
    }
    for (const at of [4.6, 5.15, 5.7, 6.25, 6.8]) {
      s.modes({ at, hz: [610, 1490, 2730, 4420], decay: 0.22, gain: 0.55 });
      s.noise({ at, len: 0.03, env: strike(0.0005, 0.02), filters: [['band', 2300, 0.7]], gain: 0.8 });
    }
    const work = (t: number): number => Math.min(1, t / 0.4, (3.4 - t) / 0.3);
    s.tone({ at: 8, len: 3.4, hz: (t) => 395 - 55 * Math.sin((Math.PI * t) / 3.4) * work(t), env: work, harmonics: [0.4, 1, 0.8, 0.6, 0.5, 0.35, 0.3, 0.2], noise: 0.25, gain: 0.09 });
    s.noise({ at: 8, len: 3.4, env: work, filters: [['band', 4300, 0.8]], gain: 0.3 });
  } },
};
