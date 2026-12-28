import type { Sketch } from '../dsp/sketch.ts';
import type { RecipeBook } from './recipe.ts';

/**
 * A tone whose pitch follows `hz(t)` and closes with the loop: the total number of periods is rounded to a whole one
 * by a change of far less than a thousandth. `amp(t)` must be equal at both ends.
 */
function closedTone(s: Sketch, hz: (t: number) => number, harmonics: readonly number[], amp: (t: number) => number, gain: number): void {
  let total = 0;
  for (let i = 0; i < s.length; i++) total += hz(i / s.rate) / s.rate;
  const fit = Math.round(total) / total, out = new Float32Array(s.length);
  let phase = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / s.rate;
    let x = 0;
    harmonics.forEach((h, k) => (x += h * Math.sin(2 * Math.PI * phase * (k + 1))));
    out[i] = x * amp(t);
    phase += (hz(t) * fit) / s.rate;
  }
  s.add(out, 0, gain);
}
/** Compression driver in a horn: loud between 1 and 3.5 kHz. */
const DRIVER = [0.55, 0.9, 0.7, 0.4, 0.28, 0.16, 0.1, 0.05];
const steady = (): number => 1;
/** 0..1..0 with a quick rise and a slow fall. */
const sweep = (x: number, rise: number): number => (x < rise ? 0.5 - 0.5 * Math.cos((Math.PI * x) / rise) : 0.5 + 0.5 * Math.cos((Math.PI * (x - rise)) / (1 - rise)));

export const signals: RecipeBook = {
  // Only recorded; `live/horns.ts` blows them for as long as somebody wants.
  'horn.ferry': { seconds: 5.8, level: -12, loop: true },
  'horn.bus': { seconds: 2.5, level: -15, loop: true },
  // Two wails of 4 s, then 3 s of yelp.
  'siren.police': { seconds: 11, level: -15, loop: true, rate: 32000, draw(s) {
    closedTone(s, (t) => (t < 8 ? 640 + 860 * sweep((t % 4) / 4, 0.3) : 640 + 860 * sweep(((t - 8) * 3) % 1, 0.4)), DRIVER, steady, 1);
  } },
  'siren.ambulance': { seconds: 2, level: -15, loop: true, rate: 32000, draw(s) {
    closedTone(s, (t) => (t < 1 ? 525 : 700) + (t < 1 ? 1 : -1) * 87 * Math.exp(-(t % 1) * 120), DRIVER, (t) => 1 - 0.35 * Math.exp(-(t % 1) * 90) - 0.35 * Math.exp(-(1 - (t % 1)) * 300), 1);
  } },
  'siren.fire': { seconds: 7, level: -14, loop: true, rate: 32000, draw(s) {
    const f = (t: number): number => 330 + 560 * sweep(t / 7, 0.38);
    closedTone(s, f, [0.8, 1, 0.75, 0.5, 0.35, 0.22, 0.14, 0.08], steady, 1);
    closedTone(s, (t) => f(t) * 1.19, [0.5, 0.6, 0.4, 0.25, 0.15], steady, 0.6);
  } },
  // Five little trumpets and a tune of our own.
  'horn.melody': { seconds: 2.4, level: -16, loop: true, rate: 32000, draw(s) {
    const tune = [392, 392, 494, 587, 494, 587, 740, 587], beat = 0.24;
    const start = [0, 1, 2, 3, 4, 5, 6, 8], pick = (t: number): number => start.findLastIndex((b) => t >= b * beat);
    const amp = (t: number): number => {
      const k = pick(t), at = t - start[k]! * beat, end = (start[k + 1] ?? 10) * beat - start[k]! * beat;
      return Math.max(0, Math.min(1, at / 0.012, (end - 0.035 - at) / 0.02));
    };
    for (const d of [1, 1.004]) closedTone(s, (t) => tune[pick(t)]! * d, [0.6, 0.8, 1, 0.8, 0.6, 0.45, 0.3, 0.2, 0.12], amp, 0.5);
  } },
};
