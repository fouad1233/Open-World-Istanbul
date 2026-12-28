import { strike, type Sketch } from '../dsp/sketch.ts';
import type { FilterSpec } from '../dsp/biquad.ts';
import type { Recipe, RecipeBook } from './recipe.ts';

const TAKES = 5;
/** Heel first, then the ball of the foot. */
const roll = (s: Sketch, draw: (at: number, strength: number) => void): void => {
  draw(0.004, 1);
  draw(0.004 + s.rng.range(0.055, 0.085), s.rng.range(0.45, 0.7));
};
/** Steps are heard all day long: this many dB below what the numbers in the table say. */
const QUIETER = 7;
const step = (level: number, seconds: number, draw: Recipe['draw']): Recipe => ({ level: level - QUIETER, seconds, variants: TAKES, draw });

/** Many tiny stones or crystals breaking under the sole. */
function crunch(s: Sketch, at: number, len: number, count: number, hz: [number, number], gain: number): void {
  for (let i = 0; i < count; i++) {
    const t = at + len * s.rng.next() ** 1.5;
    s.noise({ at: t, len: 0.012, env: strike(0.0004, s.rng.range(0.004, 0.011)), filters: [['band', s.rng.range(...hz), 1.6]], gain: gain * s.rng.range(0.25, 1) });
  }
}

/** Rubber sole on something hard. */
function hard(s: Sketch, o: { thump: number; click: FilterSpec; clickGain: number; ring?: number; grit: number }): void {
  roll(s, (at, k) => {
    s.modes({ at, hz: [o.thump * s.rng.range(0.92, 1.08), o.thump * 1.9], decay: 0.05, gain: 0.3 * k });
    s.noise({ at, len: 0.05, env: strike(0.0008, 0.035), filters: [o.click], gain: 1.7 * o.clickGain * k });
    s.noise({ at, len: 0.09, env: strike(0.004, 0.08), filters: [['band', 480 * s.rng.range(0.85, 1.2), 1.1]], gain: 1.3 * k });
    if (o.ring) s.modes({ at, hz: [o.ring, o.ring * 1.62, o.ring * 2.31].map((f) => f * s.rng.range(0.96, 1.05)), decay: 0.04, gain: 0.2 * k });
  });
  crunch(s, 0.01, 0.12, Math.round(8 * o.grit), [2200, 6500], 0.16 * o.grit);
}

/** Grounds with recorded takes of a run. */
const RUNS = ['asphalt', 'cobble', 'concrete', 'grass', 'dirt', 'rail', 'wood', 'metal', 'snow', 'tile'] as const;
/** Only recorded, never drawn: `tools/sounds/pack.mjs --real`. */
const recorded = (level: number): Recipe => ({ level: level - QUIETER, seconds: 0.35 });

export const steps: RecipeBook = {
  'step.tile': recorded(-30),
  'step.carpet': recorded(-35),
  'step.asphalt': step(-31, 0.26, (s) => hard(s, { thump: 88, click: ['band', 1500, 0.8], clickGain: 0.7, grit: 1.1 })),
  'step.concrete': step(-30, 0.26, (s) => hard(s, { thump: 98, click: ['band', 2100, 0.9], clickGain: 0.85, ring: 640, grit: 0.5 })),
  'step.cobble': step(-29, 0.28, (s) => hard(s, { thump: 118, click: ['band', 2500, 0.9], clickGain: 0.9, ring: 910, grit: 1.4 })),
  'step.rock': step(-29, 0.28, (s) => hard(s, { thump: 110, click: ['band', 2900, 0.8], clickGain: 0.8, ring: 1250, grit: 2 })),
  'step.grass': step(-34, 0.34, (s) => {
    roll(s, (at, k) => {
      s.noise({ at, len: 0.16, env: strike(0.018, 0.15), filters: [['band', 3600 * s.rng.range(0.85, 1.15), 0.6], ['high', 900]], gain: 0.5 * k });
      s.modes({ at, hz: [72], decay: 0.07, gain: 0.35 * k });
    });
    crunch(s, 0.01, 0.2, 9, [3000, 7500], 0.12);
  }),
  'step.sand': step(-34, 0.36, (s) => {
    roll(s, (at, k) => {
      s.noise({ at, len: 0.2, env: strike(0.03, 0.18), filters: [['band', 1500, 0.55], ['high', 350]], gain: 0.7 * k });
      s.modes({ at, hz: [62], decay: 0.06, gain: 0.25 * k });
    });
    crunch(s, 0.01, 0.22, 26, [1600, 5200], 0.1);
  }),
  'step.dirt': step(-32, 0.32, (s) => {
    roll(s, (at, k) => {
      s.noise({ at, len: 0.12, env: strike(0.005, 0.1), filters: [['band', 700, 0.7]], gain: 1.5 * k });
      s.modes({ at, hz: [76, 131], decay: 0.06, gain: 0.25 * k });
    });
    crunch(s, 0.008, 0.18, 14, [1200, 4200], 0.2);
  }),
  // Track ballast: fist-sized stones knock against each other.
  'step.rail': step(-28, 0.4, (s) => {
    roll(s, (at, k) => {
      for (let i = 0; i < 7; i++) {
        const f = s.rng.range(900, 2600);
        s.modes({ at: at + s.rng.range(0, 0.11), hz: [f, f * 1.71, f * 2.63], decay: s.rng.range(0.018, 0.04), gain: 0.34 * k * s.rng.range(0.3, 1) });
      }
      s.noise({ at, len: 0.09, env: strike(0.003, 0.08), filters: [['band', 620, 0.8]], gain: 0.8 * k });
    });
    crunch(s, 0, 0.26, 20, [1500, 5000], 0.22);
  }),
  'step.wood': step(-29, 0.36, (s) => {
    const body = s.rng.range(0.92, 1.1);
    roll(s, (at, k) => {
      s.modes({ at, hz: [118, 193, 291, 437, 610].map((f) => f * body), amps: [1, 0.8, 0.55, 0.35, 0.2], decay: 0.13, gain: 0.6 * k });
      s.noise({ at, len: 0.03, env: strike(0.0008, 0.022), filters: [['band', 1700, 0.8]], gain: 0.5 * k });
    });
  }),
  // Ship deck, footbridge plate.
  'step.metal': step(-29, 0.6, (s) => {
    const plate = s.rng.range(0.94, 1.07);
    roll(s, (at, k) => {
      s.modes({ at, hz: [167, 281, 402, 633, 871, 1290, 1930, 2710].map((f) => f * plate), amps: [0.8, 1, 0.7, 0.65, 0.4, 0.3, 0.2, 0.12], decay: 0.42, damp: 0.6, gain: 0.4 * k });
      s.noise({ at, len: 0.03, env: strike(0.0006, 0.02), filters: [['band', 2600, 0.8]], gain: 0.55 * k });
    });
  }),
  'step.water': step(-28, 0.5, (s) => {
    s.noise({ at: 0.004, len: 0.25, env: strike(0.006, 0.2), filters: [['band', 1300, 0.6]], gain: 0.7 });
    s.noise({ at: 0.04, len: 0.36, env: strike(0.05, 0.32), filters: [['band', 3800, 0.6]], gain: 0.3 });
    bubbles(s, 0.03, 0.3, 12, 0.3);
  }),
  // Dry snow squeaks: slipping grains, a noisy tone that rises while the weight comes on.
  'step.snow': step(-32, 0.38, (s) => {
    roll(s, (at, k) => {
      s.tone({ at, len: 0.13, hz: (t) => 420 + 2600 * t, env: (t) => Math.sin((Math.PI * t) / 0.13) * (0.5 + 0.5 * Math.sin(t * 900)), noise: 1.3, harmonics: [1, 0.6, 0.5, 0.3], gain: 0.16 * k });
      s.noise({ at, len: 0.17, env: strike(0.03, 0.16), filters: [['band', 2300, 0.8]], gain: 0.6 * k });
    });
    crunch(s, 0, 0.24, 30, [1400, 4800], 0.16);
  }),
};

/** Air bubbles ring at a pitch that rises as they reach the surface. */
export function bubbles(s: Sketch, at: number, len: number, count: number, gain: number, hz: [number, number] = [450, 2200]): void {
  for (let i = 0; i < count; i++) {
    const f = hz[0] * (hz[1] / hz[0]) ** s.rng.next(), life = s.rng.range(0.012, 0.05);
    s.tone({ at: at + s.rng.next() * len, len: life, hz: (t) => f * (1 + 6 * t), env: strike(0.002, life), gain: gain * s.rng.range(0.2, 1) * (hz[0] / f) ** 0.3, pan: s.rng.range(-0.8, 0.8) });
  }
}
for (const ground of RUNS) steps[`step.${ground}.run`] = { ...recorded(0), level: steps[`step.${ground}`]!.level };
