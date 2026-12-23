import { filter } from '../dsp/biquad.ts';
import { strike, type Sketch } from '../dsp/sketch.ts';
import type { RecipeBook } from './recipe.ts';
import { babble, teaSpoon } from './people.ts';
import { bubbles } from './steps.ts';

/** Thin plastic film: hundreds of small snaps. */
function crackle(s: Sketch, at: number, len: number, count: number, gain: number): void {
  for (let i = 0; i < count; i++) {
    const t = len * s.rng.next();
    s.noise({ at: at + t, len: 0.007, env: strike(0.0003, s.rng.range(0.002, 0.006)), filters: [['band', s.rng.range(2200, 7500), 1.2]], gain: gain * s.rng.next() ** 1.5 * (0.35 + 0.65 * Math.abs(Math.sin((t / len) * 7))) });
  }
}

export const home: RecipeBook = {
  'home.fry': { seconds: 5, level: -28, loop: true, draw(s) {
    s.bed({ filters: [['high', 2400], ['peak', 6000, 0.7, 4]], gain: 0.12, mod: (t) => 0.8 + 0.2 * Math.sin((2 * Math.PI * 4 * t) / 5) });
    s.scatter(130, (at) => s.noise({ at, len: 0.005, env: strike(0.0003, 0.004), filters: [['band', s.rng.range(2000, 7000), 1]], gain: 0.75 * s.rng.next() ** 3 }));
    s.scatter(3, (at) => s.modes({ at, hz: [s.rng.range(700, 1500), 2600], decay: 0.02, gain: 0.35 }));
  } },
  'home.boil': { seconds: 5, level: -30, loop: true, rate: 32000, draw(s) {
    s.bed({ colour: 'pink', filters: [['band', 260, 0.7]], gain: 0.4, mod: (t) => 0.75 + 0.25 * Math.sin((2 * Math.PI * 9 * t) / 5) });
    bubbles(s, 0, 5, 420, 0.32, [170, 1100]);
    s.bed({ filters: [['high', 3500]], gain: 0.02 });
  } },
  'home.tap': { seconds: 4, level: -28, loop: true, draw(s) {
    s.bed({ filters: [['band', 1900, 0.4], ['peak', 760, 2, 7]], gain: 0.3 });
    s.bed({ filters: [['high', 5000]], gain: 0.05 });
    bubbles(s, 0, 4, 260, 0.1, [500, 2300]);
  } },
  'home.shower': { seconds: 4, level: -26, loop: true, stereo: true, draw(s) {
    s.bed({ filters: [['high', 1100], ['low', 9500]], gain: 0.25 });
    s.scatter(260, (at) => s.noise({ at, len: 0.007, env: strike(0.0004, 0.006), filters: [['band', s.rng.range(900, 3800), 1.2]], gain: 0.3 * s.rng.next(), pan: s.rng.range(-1, 1) }));
  } },
  // One newsreader and a short jingle through a small loudspeaker.
  'home.tv': { seconds: 14, level: -33, loop: true, rate: 24000, draw(s) {
    babble(s, { from: 0.2, to: 6.4, pitch: 128, gain: 0.8, pace: 1.15, talk: 2 });
    babble(s, { from: 7.2, to: 11.2, pitch: 208, gain: 0.7, pace: 1.1, talk: 2 });
    [[11.9, 523], [12.1, 659], [12.3, 784], [12.5, 1047]].forEach(([at, hz]) => s.tone({ at, len: 0.9, hz: hz!, env: strike(0.01, 0.8), harmonics: [1, 0.4, 0.3, 0.15], gain: 0.22 }));
    s.bed({ filters: [['band', 1000, 0.5]], gain: 0.012 });
    for (const c of s.channels) smallSpeaker(s, c);
  } },
  'home.fridge': { seconds: 4, level: -42, loop: true, rate: 24000, draw(s) {
    const hum = new Float32Array(s.length);
    for (let i = 0; i < hum.length; i++) {
      const t = i / s.rate;
      hum[i] = [[100, 1], [50, 0.5], [200, 0.45], [300, 0.22], [147.5, 0.1]].reduce((x, [f, a]) => x + a! * Math.sin(2 * Math.PI * f! * t), 0) * (1 + 0.06 * Math.sin((2 * Math.PI * 3 * t) / 4));
    }
    s.add(hum, 0, 0.5);
    s.bed({ colour: 'pink', filters: [['band', 420, 0.8]], gain: 0.12 });
  } },
  'home.oven-ping': { seconds: 1.8, level: -23, draw(s) {
    s.modes({ at: 0.003, hz: [2093, 2101, 5630, 9200], amps: [1, 0.6, 0.3, 0.12], decay: 1.7, damp: 0.8, gain: 0.8 });
    s.noise({ at: 0.002, len: 0.01, env: strike(0.0004, 0.008), filters: [['band', 3000, 0.7]], gain: 0.4 });
  } },
  'home.garbage-bag': { seconds: 1.4, level: -26, variants: 3, draw(s) {
    crackle(s, 0.01, 1.2, 330, 1);
    s.noise({ len: 1.3, env: (t) => Math.sin((Math.PI * t) / 1.3) * (0.5 + 0.5 * Math.abs(Math.sin(t * 8))), filters: [['band', 1700, 0.5]], gain: 0.22 });
  } },
  'home.bin': { seconds: 1.3, level: -22, variants: 2, draw(s) {
    crackle(s, 0, 0.35, 60, 0.6);
    s.modes({ at: 0.18, hz: [92, 148, 205], decay: 0.16, gain: 0.8 });
    s.noise({ at: 0.18, len: 0.18, env: strike(0.003, 0.14), filters: [['band', 480, 0.7]], gain: 1 });
    // The lid of the street container falls.
    s.modes({ at: 0.62, hz: [138, 233, 377, 590, 910, 1450, 2300], decay: 0.55, damp: 0.6, gain: 0.6 });
    s.noise({ at: 0.62, len: 0.06, env: strike(0.0008, 0.045), filters: [['band', 1300, 0.7]], gain: 0.9 });
  } },
  'home.door-open': { seconds: 1.1, level: -29, variants: 2, draw(s) {
    s.modes({ at: 0.004, hz: [1150, 1890, 3100], decay: 0.04, gain: 0.6 });
    s.noise({ at: 0.02, len: 0.05, env: strike(0.001, 0.04), filters: [['band', 640, 0.8]], gain: 0.8 });
    // Dry hinge: stick-slip ticks that speed up and slow down.
    for (let at = 0.16; at < 0.95; at += 1 / (70 + 90 * Math.sin(((at - 0.16) / 0.79) * Math.PI))) s.modes({ at, hz: [610, 1130, 1840], decay: 0.018, gain: 0.13 * s.rng.range(0.5, 1) });
  } },
  'home.door-close': { seconds: 0.6, level: -25, variants: 2, draw(s) {
    s.modes({ at: 0.004, hz: [96, 158, 247, 389], decay: 0.16, gain: 1 });
    s.noise({ at: 0.004, len: 0.08, env: strike(0.001, 0.06), filters: [['band', 560, 0.7]], gain: 0.9 });
    s.modes({ at: 0.035, hz: [1250, 2070, 3300], decay: 0.035, gain: 0.4 });
  } },
  'home.switch': { seconds: 0.09, level: -33, variants: 2, draw(s) {
    s.modes({ hz: [1480, 2520, 4300], decay: 0.018, gain: 1 });
    s.modes({ at: 0.022, hz: [1120, 2100], decay: 0.016, gain: 0.5 });
  } },
  // A glass filling up: the air column gets shorter, the pitch climbs.
  'home.pour': { seconds: 2.4, level: -29, variants: 2, draw(s) {
    const env = (t: number): number => Math.min(1, t / 0.08, (2.3 - t) / 0.12);
    s.noise({ len: 2.3, env, sweep: { kind: 'band', hz: (t) => 560 + 700 * (t / 2.3) ** 2.2, q: 9 }, gain: 1.3 });
    s.noise({ len: 2.3, env, filters: [['band', 2900, 0.6]], gain: 0.14 });
    for (let i = 0; i < 90; i++) {
      const at = 2.2 * s.rng.next(), f = (500 + 260 * at) * s.rng.range(0.8, 1.6);
      s.tone({ at, len: 0.035, hz: (t) => f * (1 + 4 * t), env: strike(0.002, 0.03), gain: 0.22 * s.rng.next() });
    }
  } },
  'home.tea-spoon': { seconds: 2, level: -28, variants: 3, draw: (s) => teaSpoon(s, 0.004, 0.7) },
  'home.eat': { seconds: 1.1, level: -33, variants: 4, draw(s) {
    for (const at of [0.01, 0.34, 0.66]) {
      const k = at < 0.1 ? 1 : 0.55;
      for (let i = 0; i < 16; i++) s.noise({ at: at + 0.12 * s.rng.next(), len: 0.009, env: strike(0.0005, 0.007), filters: [['band', s.rng.range(900, 3600), 1.2]], gain: k * s.rng.range(0.2, 0.9) });
      s.noise({ at, len: 0.15, env: strike(0.02, 0.12), filters: [['band', 420, 0.9]], gain: 0.5 * k });
    }
  } },
  'home.drink': { seconds: 1.3, level: -33, variants: 2, draw(s) {
    s.noise({ len: 0.35, env: (t) => Math.sin((Math.PI * t) / 0.35), filters: [['band', 2300, 1.2]], gain: 0.4 });
    for (const at of [0.45, 0.85]) {
      s.tone({ at, len: 0.09, hz: (t) => 210 + 1900 * t, env: strike(0.02, 0.07), gain: 0.8 });
      s.noise({ at: at + 0.02, len: 0.06, env: strike(0.01, 0.05), filters: [['band', 620, 1.5]], gain: 0.6 });
    }
  } },
};

/** Cuts bass and treble like a small loudspeaker; run twice so the loop stays seamless. */
function smallSpeaker(s: Sketch, data: Float32Array): void {
  filter(data, s.rate, [['high', 260], ['low', 3600], ['peak', 1500, 1, 5]], true);
}
