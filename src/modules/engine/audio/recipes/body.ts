import { strike } from '../dsp/sketch.ts';
import type { RecipeBook } from './recipe.ts';
import { bubbles } from './steps.ts';

export const body: RecipeBook = {
  'body.cloth': { seconds: 0.32, level: -40, variants: 4, draw(s) {
    const peak = s.rng.range(0.08, 0.14);
    s.noise({ len: 0.3, env: (t) => Math.exp(-(((t - peak) / 0.06) ** 2)) * (0.7 + 0.3 * Math.sin(t * 190)), filters: [['band', 2600 * s.rng.range(0.8, 1.2), 0.5], ['high', 700]] });
  } },
  'body.jump': { seconds: 0.35, level: -32, variants: 3, draw(s) {
    s.noise({ len: 0.1, env: strike(0.004, 0.09), filters: [['band', 900, 0.7]], gain: 0.8 });
    s.noise({ at: 0.03, len: 0.28, env: (t) => Math.sin((Math.PI * t) / 0.28) ** 2, filters: [['band', 2400, 0.5]], gain: 0.35 });
  } },
  'body.land': { seconds: 0.5, level: -26, variants: 3, draw(s) {
    s.modes({ hz: [64, 97, 151], decay: 0.13, gain: 1 });
    s.noise({ len: 0.16, env: strike(0.002, 0.13), filters: [['band', 520, 0.6]], gain: 1.4 });
    s.noise({ at: s.rng.range(0.03, 0.05), len: 0.1, env: strike(0.002, 0.07), filters: [['band', 1600, 0.7]], gain: 0.6 });
    s.noise({ at: 0.08, len: 0.3, env: strike(0.06, 0.25), filters: [['band', 2500, 0.6]], gain: 0.16 });
  } },
  'body.fall': { seconds: 0.8, level: -22, variants: 2, draw(s) {
    for (const [at, k] of [[0, 1], [0.11, 0.7], [0.27, 0.35]] as const) {
      s.modes({ at, hz: [58, 83, 134], decay: 0.16, gain: k });
      s.noise({ at, len: 0.2, env: strike(0.003, 0.15), filters: [['band', 430, 0.6]], gain: 1.5 * k });
    }
    s.noise({ at: 0.05, len: 0.6, env: strike(0.1, 0.5), filters: [['band', 2200, 0.6]], gain: 0.2 });
  } },
  'body.punch': { seconds: 0.3, level: -20, variants: 4, draw(s) {
    const f = s.rng.range(0.9, 1.12);
    s.tone({ len: 0.12, hz: (t) => (150 - 700 * t) * f, env: strike(0.001, 0.1), gain: 0.9 });
    s.noise({ len: 0.06, env: strike(0.0006, 0.045), filters: [['band', 1250 * f, 0.9]], gain: 1.3 });
    s.noise({ len: 0.14, env: strike(0.003, 0.11), filters: [['band', 380 * f, 0.8]], gain: 1.2 });
  } },
  // The cavity closes about 0.15 s after the impact: the deep "gulp" comes late.
  'body.splash': { seconds: 1.8, level: -16, variants: 2, draw(s) {
    s.noise({ len: 0.5, env: strike(0.008, 0.42), filters: [['band', 900, 0.5]], gain: 1.2 });
    s.noise({ at: 0.05, len: 1.7, env: strike(0.12, 1.5), filters: [['band', 3600, 0.5]], gain: 0.45 });
    s.tone({ at: 0.14, len: 0.3, hz: (t) => 95 + 420 * t, env: strike(0.04, 0.26), gain: 0.55 });
    bubbles(s, 0.12, 1.1, 60, 0.3, [260, 2400]);
  } },
  'body.swim': { seconds: 1.1, level: -27, variants: 4, draw(s) {
    s.noise({ len: 0.9, env: (t) => Math.sin((Math.PI * t) / 0.9) ** 2, filters: [['band', 780 * s.rng.range(0.85, 1.2), 0.6]], gain: 1 });
    s.noise({ at: 0.22, len: 0.75, env: strike(0.12, 0.6), filters: [['band', 3000, 0.6]], gain: 0.3 });
    bubbles(s, 0.15, 0.7, 26, 0.32, [380, 1900]);
  } },
  'body.parachute': { seconds: 1.3, level: -18, draw(s) {
    s.noise({ len: 0.4, env: (t) => (t / 0.4) ** 2, sweep: { kind: 'band', hz: (t) => 700 + 3000 * t, q: 0.8 }, gain: 0.5 });
    s.noise({ at: 0.38, len: 0.8, env: strike(0.004, 0.45), filters: [['low', 1400]], gain: 1.6 });
    s.modes({ at: 0.38, hz: [54, 88], decay: 0.35, gain: 0.9 });
  } },
};
