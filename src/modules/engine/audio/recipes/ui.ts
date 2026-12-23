import { strike, type Sketch } from '../dsp/sketch.ts';
import type { RecipeBook } from './recipe.ts';

const note = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Long-necked lute: two courses, slightly apart in pitch and time, and the knock of the plectrum on the top. */
function saz(s: Sketch, at: number, midi: number, len: number, gain: number, pan = 0): void {
  s.pluck({ at, hz: note(midi), len, bright: 0.75, gain, pan });
  s.pluck({ at: at + 0.009, hz: note(midi) * 1.003, len, bright: 0.6, gain: gain * 0.7, pan });
  s.pluck({ at: at + 0.004, hz: note(midi - 12), len: len * 1.1, bright: 0.45, gain: gain * 0.5, pan });
  s.noise({ at, len: 0.012, env: strike(0.0005, 0.01), filters: [['band', 2600, 0.8]], gain: gain * 0.3, pan });
}
/** Goblet drum: `dum` in the middle of the skin, `tek` at the rim. */
function dum(s: Sketch, at: number, gain: number): void {
  s.tone({ at, len: 0.5, hz: (t) => 74 + 46 * Math.exp(-t * 30), env: strike(0.002, 0.42), gain });
  s.noise({ at, len: 0.03, env: strike(0.0006, 0.022), filters: [['band', 700, 0.7]], gain: gain * 0.6 });
}
function tek(s: Sketch, at: number, gain: number, pan = 0.2): void {
  s.modes({ at, hz: [430, 910, 1480, 2230], decay: 0.09, gain: gain * 0.5, pan });
  s.noise({ at, len: 0.04, env: strike(0.0005, 0.03), filters: [['band', 3000, 0.8]], gain: gain * 0.8, pan });
}
/** Soft string pad. */
function pad(s: Sketch, at: number, len: number, chord: readonly number[], gain: number, attack = 0.25): void {
  chord.forEach((m, i) => [-0.06, 0, 0.07].forEach((detune, k) => s.tone({ at, len, hz: note(m + detune), env: (t) => Math.min(1, t / attack) * Math.min(1, (len - t) / (len * 0.45)),
    harmonics: [1, 0.5, 0.36, 0.2, 0.14, 0.09, 0.06], filters: [['low', 2600]], gain: gain / 3, pan: (k - 1) * 0.7 + (i % 2 ? 0.15 : -0.15) })));
}
const blip = (s: Sketch, at: number, hz: number, len: number, gain = 1, to = hz): void =>
  s.tone({ at, len, hz: (t) => hz + ((to - hz) * t) / len, env: strike(0.002, len), harmonics: [1, 0.18, 0.07], gain });
const coin = (s: Sketch, at: number, gain: number, pan = 0): void => {
  const f = s.rng.range(0.96, 1.06);
  s.modes({ at, hz: [3350, 5080, 7420, 10300].map((h) => h * f), amps: [0.7, 1, 0.7, 0.4], decay: 0.24, damp: 0.6, gain, pan });
};

export const ui: RecipeBook = {
  'ui.hover': { seconds: 0.06, level: -42, draw: (s) => blip(s, 0, 1350, 0.045) },
  'ui.click': { seconds: 0.12, level: -32, draw(s) {
    s.modes({ hz: [980, 1610, 2900], decay: 0.03, gain: 0.8 });
    blip(s, 0.004, 660, 0.09, 0.5);
  } },
  'ui.back': { seconds: 0.16, level: -33, draw: (s) => { blip(s, 0, 660, 0.07); blip(s, 0.05, 440, 0.1); } },
  'ui.open': { seconds: 0.3, level: -32, draw(s) {
    s.noise({ len: 0.2, env: (t) => Math.sin((Math.PI * t) / 0.2), sweep: { kind: 'band', hz: (t) => 900 + 9000 * t, q: 1.2 }, gain: 0.35 });
    blip(s, 0.02, 440, 0.12, 0.6);
    blip(s, 0.09, 660, 0.18, 0.6);
  } },
  'ui.close': { seconds: 0.28, level: -33, draw(s) {
    s.noise({ len: 0.18, env: (t) => Math.sin((Math.PI * t) / 0.18), sweep: { kind: 'band', hz: (t) => 2700 - 9000 * t, q: 1.2 }, gain: 0.35 });
    blip(s, 0.02, 660, 0.1, 0.6);
    blip(s, 0.08, 440, 0.16, 0.6);
  } },
  'ui.error': { seconds: 0.34, level: -28, draw(s) {
    for (const at of [0, 0.14]) s.tone({ at, len: 0.12, hz: 196, env: (t) => Math.min(1, t / 0.004, (0.12 - t) / 0.03), harmonics: [1, 0.5, 0.45, 0.3, 0.25], gain: 1 });
  } },
  'ui.notify': { seconds: 0.7, level: -28, draw: (s) => { blip(s, 0, 988, 0.3); blip(s, 0.11, 1319, 0.5); } },
  'ui.pickup': { seconds: 0.45, level: -27, draw: (s) => [659, 988, 1319].forEach((f, i) => blip(s, i * 0.055, f, 0.12 + 0.1 * i)) },
  'ui.money': { seconds: 0.8, level: -26, variants: 3, draw(s) {
    for (let i = 0, at = 0.005; i < 5; i++, at += s.rng.range(0.035, 0.085)) coin(s, at, 0.9 * 0.85 ** i);
  } },
  // Paper notes across the counter.
  'ui.spend': { seconds: 0.6, level: -31, variants: 2, draw(s) {
    for (const at of [0, 0.13, 0.25]) s.noise({ at, len: 0.1, env: strike(0.012, 0.08), filters: [['band', 3800 * s.rng.range(0.9, 1.15), 0.7]], gain: 0.8 });
    coin(s, 0.38, 0.3);
  } },
  'ui.camera': { seconds: 0.35, level: -25, draw(s) {
    for (const [at, f, g] of [[0.002, 1900, 1], [0.03, 1350, 0.7], [0.12, 1650, 0.9]] as const) {
      s.modes({ at, hz: [f, f * 1.7, f * 2.6], decay: 0.03, gain: 0.5 * g });
      s.noise({ at, len: 0.028, env: strike(0.0006, 0.022), filters: [['band', 3400, 0.6]], gain: g });
    }
    s.noise({ at: 0.03, len: 0.1, env: (t) => Math.sin((Math.PI * t) / 0.1), filters: [['band', 1250, 1.5]], gain: 0.14 });
  } },
  'ui.phone': { seconds: 2.4, level: -25, draw(s) {
    [76, 79, 83, 81, 79, 76].forEach((m, i) => s.modes({ at: i * 0.15, hz: [note(m), note(m) * 3.98, note(m) * 9.2], amps: [1, 0.35, 0.1], decay: 0.8, damp: 0.7, gain: 0.7 }));
    [76, 79, 83, 88].forEach((m, i) => s.modes({ at: 1.2 + i * 0.15, hz: [note(m), note(m) * 3.98], amps: [1, 0.35], decay: 0.8, damp: 0.7, gain: 0.7 }));
  } },
  'ui.cheat': { seconds: 0.9, level: -25, draw: (s) => [62, 63, 66, 67, 69, 70, 74].forEach((m, i) => saz(s, i * 0.052, m, 0.4, 0.5)) },
  // A district name appears: one low chord and three lute notes.
  'ui.district': { seconds: 3, level: -27, stereo: true, draw(s) {
    pad(s, 0, 2.9, [50, 57, 62], 0.12, 0.7);
    [69, 67, 66].forEach((m, i) => saz(s, 0.1 + i * 0.24, m, 1.6, 0.45, -0.2 + i * 0.2));
  } },
  'ui.wanted': { seconds: 1.4, level: -21, stereo: true, draw(s) {
    dum(s, 0, 1);
    dum(s, 0.16, 0.8);
    for (const m of [50, 51, 57]) s.tone({ at: 0.16, len: 1.2, hz: note(m), env: strike(0.01, 1.1), harmonics: [1, 0.8, 0.6, 0.45, 0.35, 0.25, 0.2], filters: [['low', 1900]], gain: 0.25, pan: (m - 52) / 8 });
  } },
  // Lute run up the Hijaz scale into a D major chord, drum underneath: dum tek tek dum tek.
  'ui.mission-passed': { seconds: 5.4, level: -18, stereo: true, draw(s) {
    [62, 63, 66, 67, 69].forEach((m, i) => saz(s, i * 0.12, m, 1, 0.5, -0.3 + i * 0.1));
    saz(s, 0.62, 74, 2.6, 0.75);
    saz(s, 0.64, 69, 2.4, 0.5, -0.3);
    saz(s, 0.66, 66, 2.4, 0.5, 0.3);
    [73, 74, 78, 81].forEach((m, i) => saz(s, 1.35 + i * 0.16, m, i === 3 ? 2.6 : 1.1, 0.55, 0.3 - i * 0.12));
    pad(s, 0.6, 4.6, [38, 50, 57, 62, 66], 0.17, 0.12);
    for (const [at, k] of [[0, 0.9], [0.62, 1.1], [1.34, 0.8], [1.82, 1.1]] as const) dum(s, at, k);
    for (const at of [0.24, 0.36, 0.98, 1.1, 1.58, 1.7]) tek(s, at, 0.4);
  } },
  'ui.mission-failed': { seconds: 4.6, level: -19, stereo: true, draw(s) {
    [69, 67, 66, 63].forEach((m, i) => saz(s, i * 0.3, m, 1.3, 0.55, 0.2 - i * 0.12));
    saz(s, 1.25, 62, 3, 0.7);
    pad(s, 1.2, 3.3, [38, 45, 50, 53], 0.24, 0.08);
    dum(s, 0, 0.7);
    dum(s, 1.25, 1.2);
    s.tone({ at: 1.25, len: 2.4, hz: (t) => 55 - 6 * t, env: strike(0.01, 2.2), harmonics: [1, 0.4, 0.2], gain: 0.6 });
  } },
};
