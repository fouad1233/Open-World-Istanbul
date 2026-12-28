import { line, strike } from '../dsp/sketch.ts';
import type { RecipeBook } from './recipe.ts';
import { bubbles } from './steps.ts';

const TAU = Math.PI * 2;

export const nature: RecipeBook = {
  // Far drops merge into hiss, near drops are single ticks, puddles answer with bubbles.
  'weather.rain': { seconds: 7, level: -27, loop: true, stereo: true, draw(s) {
    s.bed({ filters: [['high', 900], ['peak', 5200, 0.6, 5], ['low', 11500]], gain: 0.16 });
    s.bed({ colour: 'pink', filters: [['band', 520, 0.5]], gain: 0.1 });
    s.scatter(210, (at) => s.noise({ at, len: 0.006, env: strike(0.0003, 0.005), filters: [['band', s.rng.range(2500, 8500), 1.4]], gain: 0.5 * s.rng.next() ** 3 + 0.04, pan: s.rng.range(-1, 1) }));
    bubbles(s, 0, 7, 260, 0.05, [900, 3600]);
  } },
  // Drops on sheet steel over the head: every drop strikes the roof panel.
  'weather.rain-roof': { seconds: 6, level: -27, loop: true, stereo: true, draw(s) {
    s.bed({ filters: [['high', 500], ['low', 4200]], gain: 0.05 });
    s.scatter(120, (at) => {
      const k = s.rng.next() ** 2, f = s.rng.range(230, 520), pan = s.rng.range(-0.8, 0.8);
      s.modes({ at, hz: [f, f * 1.83, f * 2.9, f * 4.3], amps: [1, 0.7, 0.4, 0.3], decay: 0.045, gain: 0.2 * k, pan });
      s.noise({ at, len: 0.006, env: strike(0.0003, 0.005), filters: [['band', s.rng.range(1800, 4200), 1]], gain: 0.4 * k, pan });
    });
  } },
  // Gusts are slow whole-number cycles, so the loop closes.
  'weather.wind': { seconds: 14, level: -30, loop: true, stereo: true, rate: 24000, draw(s) {
    const T = s.seconds, gust = (t: number): number => 0.55 + 0.25 * Math.sin((TAU * t) / T) + 0.14 * Math.sin((TAU * 3 * t) / T + 1) + 0.06 * Math.sin((TAU * 7 * t) / T + 2);
    s.bed({ colour: 'pink', filters: [['band', 230, 0.6]], gain: 1, mod: gust });
    s.bed({ colour: 'pink', filters: [['band', 640, 1.1]], gain: 0.55, mod: (t) => gust(t) ** 2 });
    s.bed({ filters: [['band', 1700, 2.2]], gain: 0.06, mod: (t) => gust(t + 0.4) ** 4 * 1.6 });
  } },
  // Bosphorus against stone: a wave slaps, runs up, gurgles back out of the joints.
  'water.quay': { seconds: 12, level: -28, loop: true, stereo: true, rate: 32000, draw(s) {
    s.bed({ colour: 'pink', filters: [['band', 420, 0.5]], gain: 0.14, mod: (t) => 0.7 + 0.3 * Math.sin((TAU * 3 * t) / 12) });
    s.bed({ filters: [['band', 3000, 0.5]], gain: 0.02 });
    for (let i = 0; i < 5; i++) {
      const at = i * 2.4 + s.rng.range(-0.35, 0.35), k = s.rng.range(0.55, 1), pan = s.rng.range(-0.6, 0.6);
      s.noise({ at, len: 0.5, env: strike(0.02, 0.4), filters: [['band', 330, 0.7]], gain: 0.75 * k, pan });
      s.noise({ at: at + 0.05, len: 1.7, env: strike(0.25, 1.4), sweep: { kind: 'band', hz: (t) => 2200 - 700 * t, q: 0.5 }, gain: 0.3 * k, pan });
      bubbles(s, at + 0.3, 1.5, 34, 0.12 * k, [260, 1500]);
    }
  } },
  'water.fountain': { seconds: 6, level: -29, loop: true, stereo: true, rate: 32000, draw(s) {
    s.bed({ filters: [['band', 2600, 0.45]], gain: 0.13 });
    bubbles(s, 0, 6, 800, 0.16, [420, 3000]);
  } },
  // A coin: the slap of the surface, then the bubble that closes behind it.
  'water.splash': { seconds: 0.8, level: -22, variants: 3, rate: 32000, draw(s) {
    s.noise({ len: 0.12, env: strike(0.002, 0.08), filters: [['band', 1900, 0.8]], gain: 0.7 });
    bubbles(s, 0.03, 0.06, 2, 0.5, [500, 900]);
    bubbles(s, 0.1, 0.45, 26, 0.16, [900, 2800]);
  } },
  // One drop into a still pool: a rising "plink" and a much weaker second one.
  'water.drip': { seconds: 0.5, level: -26, variants: 4, rate: 32000, draw(s) {
    const hz = s.rng.range(900, 1500);
    s.noise({ len: 0.012, env: strike(0.001, 0.008), filters: [['band', 4200, 0.8]], gain: 0.15 });
    s.tone({ at: 0.012, len: 0.11, env: strike(0.003, 0.07), hz: (t) => hz * (1 + 5 * t), gain: 0.8 });
    s.tone({ at: 0.14, len: 0.07, env: strike(0.003, 0.04), hz: (t) => hz * 1.6 * (1 + 6 * t), gain: 0.14 });
  } },
  'water.under': { seconds: 9, level: -28, loop: true, stereo: true, rate: 24000, draw(s) {
    s.bed({ colour: 'brown', filters: [['low', 240], ['high', 35]], gain: 1, mod: (t) => 0.8 + 0.2 * Math.sin((TAU * 2 * t) / 9) });
    s.scatter(1.1, (at) => bubbles(s, at, 0.5, s.rng.int(5, 14), 0.07, [180, 900]));
  } },
  // A lightning channel is kilometres long: the near end cracks, the rest arrives rolling for seconds.
  'weather.thunder': { seconds: 7.5, level: -12, stereo: true, rate: 24000, variants: 3, draw(s) {
    for (let i = 0; i < 5; i++) s.noise({ at: i * s.rng.range(0.02, 0.07), len: 0.25, env: strike(0.001, 0.16), filters: [['band', s.rng.range(700, 2600), 0.6]], gain: 1.1 / (i + 1), pan: s.rng.range(-0.5, 0.5) });
    s.noise({ at: 0.03, len: 1.6, colour: 'brown', env: strike(0.01, 1.4), filters: [['low', 320]], gain: 1.7 });
    for (let at = 0.25; at < 5; at += s.rng.range(0.12, 0.5)) {
      s.noise({ at, len: 2.2, colour: 'brown', env: strike(s.rng.range(0.03, 0.2), 1.9), filters: [['low', 260 - 28 * at], ['high', 28]], gain: 1.3 * Math.exp(-at * 0.55) * s.rng.range(0.4, 1), pan: s.rng.range(-0.8, 0.8) });
    }
  } },

  // Yellow-legged gull: harsh, bright, falling "kyow".
  'animal.gull': { seconds: 1.5, level: -22, variants: 4, draw(s) {
    const n = s.rng.int(1, 3), p = s.rng.range(0.92, 1.1);
    for (let i = 0; i < n; i++) gull(s, 0.02 + i * 0.44, 0.34, p, 1 - i * 0.12);
  } },
  // The "long call": slow start, then a fast laughing series.
  'animal.gull-laugh': { seconds: 4.2, level: -22, variants: 2, draw(s) {
    let at = 0.02;
    const p = s.rng.range(0.95, 1.08);
    gull(s, at, 0.62, p * 0.93, 0.8);
    at += 0.78;
    for (let i = 0; i < 10; i++) {
      gull(s, at, 0.21, p * (1.05 - i * 0.012), 1 - i * 0.07);
      at += 0.27 + i * 0.009;
    }
  } },
  'animal.pigeon': { seconds: 2.4, level: -28, rate: 24000, variants: 3, draw(s) {
    const f = s.rng.range(300, 350);
    let at = 0.02;
    for (const [len, up] of [[0.28, 1], [0.75, 1.16], [0.34, 1.04]] as const) {
      s.tone({ at, len, hz: (t) => f * up * (1 + 0.07 * Math.sin((Math.PI * t) / len)), env: (t) => Math.sin((Math.PI * t) / len) ** 0.7 * (0.62 + 0.38 * Math.sin(TAU * 27 * t)), harmonics: [1, 0.22, 0.1], noise: 0.12 });
      s.noise({ at, len, env: (t) => Math.sin((Math.PI * t) / len), filters: [['band', f * 2, 2]], gain: 0.1 });
      at += len + 0.1;
    }
  } },
  'animal.pigeon-wings': { seconds: 1.5, level: -26, variants: 3, draw(s) {
    let at = 0.01;
    for (let i = 0; i < 13; i++) {
      s.noise({ at, len: 0.07, env: strike(0.012, 0.055), filters: [['band', 1500 * s.rng.range(0.85, 1.2), 0.7]], gain: Math.exp(-i * 0.16) });
      s.noise({ at, len: 0.012, env: strike(0.0005, 0.009), filters: [['band', 3200, 1]], gain: 0.9 * Math.exp(-i * 0.3) });
      at += 0.088 + i * 0.0016;
    }
  } },
  'animal.sparrow': { seconds: 1.4, level: -30, variants: 4, draw(s) {
    let at = 0.01;
    for (let i = s.rng.int(3, 6); i > 0; i--) {
      const f = s.rng.range(3300, 4300), len = s.rng.range(0.05, 0.1), bend = s.rng.range(-0.35, 0.3);
      s.tone({ at, len, hz: (t) => f * (1 + 0.24 * Math.sin((Math.PI * t) / len) + (bend * t) / len), env: (t) => Math.sin((Math.PI * t) / len), harmonics: [1, 0.25, 0.08] });
      at += len + s.rng.range(0.06, 0.2);
    }
  } },
  // Hooded crow.
  'animal.crow': { seconds: 1.7, level: -23, variants: 3, draw(s) {
    const n = s.rng.int(2, 3), f = s.rng.range(480, 560);
    for (let i = 0; i < n; i++) {
      s.voice({ at: 0.02 + i * 0.5, len: 0.36, hz: (t) => f * (1 + 0.22 * Math.sin((Math.PI * t) / 0.36)) * (1 + 0.1 * Math.sin(TAU * 71 * t)), breath: 0.55, close: 0.08,
        formants: [[1350, 4, 1], [2500, 5, 0.7], [3700, 5, 0.35]], env: (t) => Math.min(1, t / 0.03) * Math.min(1, (0.36 - t) / 0.12) });
    }
  } },
  // m-i-a-u: the mouth opens and closes over a pitch arch.
  'animal.cat': { seconds: 1.2, level: -25, variants: 4, draw(s) {
    const len = s.rng.range(0.6, 0.95), f = s.rng.range(470, 620), x = (t: number): number => t / len;
    s.voice({ at: 0.02, len, hz: (t) => f * (0.86 + 0.42 * Math.sin(Math.PI * Math.min(1, x(t) * 1.15) ** 0.8) - 0.18 * x(t)) * (1 + 0.012 * Math.sin(TAU * 7 * t)), breath: 0.07, close: 0.1,
      formants: [[(t) => 700 + 850 * Math.sin(Math.PI * x(t)) ** 1.3, 5, 1], [(t) => 2500 - 700 * Math.sin(Math.PI * x(t)), 6, 0.6], [4100, 6, 0.25]],
      env: (t) => Math.min(1, t / 0.09) * Math.min(1, (len - t) / 0.22) });
  } },
  // 26 Hz twitches, breathing in is a little higher and softer than breathing out.
  'animal.cat-purr': { seconds: 3.2, level: -36, loop: true, rate: 24000, draw(s) {
    for (let i = 0; i < 83; i++) {
      const at = (i * 3.2) / 83, breath = (at / 1.6) % 1, inhale = at % 3.2 < 1.6, k = Math.min(1, Math.sin(Math.PI * breath) * 1.8) * (inhale ? 0.7 : 1);
      s.noise({ at, len: 0.034, env: strike(0.005, 0.03), filters: [['band', inhale ? 310 : 235, 1.1]], gain: k * s.rng.range(0.85, 1.1) });
      s.modes({ at, hz: [78, 156], decay: 0.03, gain: 0.2 * k });
    }
  } },
  'animal.dog': { seconds: 1.5, level: -19, variants: 4, draw(s) {
    const f = s.rng.range(260, 420), n = s.rng.int(1, 3);
    for (let i = 0; i < n; i++) {
      const at = 0.01 + i * s.rng.range(0.38, 0.46), len = 0.19;
      s.voice({ at, len, hz: line([0, f * 0.85], [0.035, f * 1.45], [0.11, f * 1.15], [len, f * 0.6]), breath: 0.35, close: 0.09,
        formants: [[line([0, 600], [0.05, 1050], [len, 650]), 3.5, 1], [1900, 5, 0.6], [3000, 5, 0.3]], env: (t) => Math.min(1, t / 0.012) * Math.exp(-t * 11) });
      s.noise({ at, len: 0.05, env: strike(0.003, 0.04), filters: [['band', 1300, 0.8]], gain: 0.35 });
    }
  } },
  // Field cricket: chirps of four pulses near 4.6 kHz, three animals.
  // Only recorded.
  'animal.dove': { seconds: 1.4, level: -27 },
  'animal.dog-far': { seconds: 5.2, level: -26 },
  'animal.crickets': { seconds: 6, level: -34, loop: true, stereo: true, draw(s) {
    for (const [f, chirps, gain, pan, shift] of [[4550, 15, 1, -0.5, 0], [4820, 13, 0.55, 0.6, 0.17], [4310, 16, 0.3, 0.1, 0.09]] as const) {
      for (let i = 0; i < chirps; i++) {
        for (let k = 0; k < 4; k++) {
          s.tone({ at: shift + (i * 6) / chirps + k * 0.036, len: 0.022, hz: (t) => f * (1 - 1.5 * t), env: (t) => Math.sin((Math.PI * t) / 0.022), gain: gain * (0.6 + 0.13 * k), pan, harmonics: [1, 0.06] });
        }
      }
    }
  } },
  // Summer noon in the pines: a wall of clicks at 170 per second.
  'animal.cicadas': { seconds: 5, level: -33, loop: true, stereo: true, draw(s) {
    const pulse = (hz: number, sharp: number) => (t: number): number => (0.5 + 0.5 * Math.cos(TAU * hz * t)) ** sharp;
    const swell = (n: number, p: number) => (t: number): number => 0.7 + 0.3 * Math.sin((TAU * n * t) / 5 + p);
    for (const [hz, centre, p] of [[170, 6200, 0], [154, 7300, 2]] as const) {
      const a = pulse(hz, 4), b = swell(3, p);
      s.bed({ filters: [['band', centre, 2.4], ['high', 3200]], gain: 0.6, mod: (t) => a(t) * b(t) });
    }
  } },
};

function gull(s: import('../dsp/sketch.ts').Sketch, at: number, len: number, pitch: number, gain: number): void {
  const x = (t: number): number => t / len;
  const f = (t: number): number => pitch * (820 + 560 * Math.sin(Math.PI * Math.min(1, x(t) * 1.7) ** 0.7 * 0.62) - 330 * x(t));
  s.voice({ at, len, hz: f, breath: 0.16, close: 0.09, gain,
    formants: [[(t) => 1500 + 700 * Math.sin(Math.PI * x(t)), 3, 1], [3300, 4, 0.9], [5200, 5, 0.4]],
    env: (t) => Math.min(1, t / 0.025) * Math.min(1, (len - t) / (len * 0.4)) * (0.85 + 0.15 * Math.sin(TAU * 43 * t)) });
}
