import { SeededRng } from '@core/math/rng.ts';
import { filter } from '../dsp/biquad.ts';
import type { EngineSpec } from './engine-specs.ts';

export interface CrankLoop {
  /** Soft pulses, hard pulses, envelope for the combustion noise. */
  channels: [Float32Array, Float32Array, Float32Array];
  /** Crank speed when the loop plays at rate 1: `playbackRate = rpm / refRpm` is exact. */
  refRpm: number;
}

/**
 * About a second of cylinder pressure pulses. Every channel is computed on a ring, so the loop has no seam,
 * and it is long enough that the small differences between cycles do not become a rhythm of their own.
 */
export function crankLoop(spec: EngineSpec, sampleRate: number, seed: string): CrankLoop {
  const cycle = spec.gaps.reduce((a, b) => a + b, 0);
  const cycleSamples = Math.round((sampleRate * (cycle / 360) * 60) / (spec.redline / 2));
  const cycles = Math.max(8, Math.ceil((1.1 * sampleRate) / cycleSamples));
  const n = cycleSamples * cycles, perDegree = cycleSamples / cycle, rng = new SeededRng(seed);
  const soft = new Float32Array(n), hard = new Float32Array(n), burn = new Float32Array(n);
  const add = (out: Float32Array, at: number, len: number, f: (x: number) => number): void => {
    const first = Math.ceil(at);
    for (let i = first; i < at + len; i++) out[i % n]! += f(i - at);
  };
  for (let c = 0; c < cycles; c++) {
    let degrees = 0;
    spec.gaps.forEach((gap, k) => {
      const at = c * cycleSamples + degrees * perDegree + 1;
      const amp = spec.strength[k]! * (1 + spec.rough * rng.range(-1.4, 1.4)), w = spec.width * perDegree * (1 + spec.rough * rng.range(-0.5, 0.5));
      const bump = (scale: number) => (x: number): number => (x / scale) * Math.exp(1 - x / scale);
      const a = bump(w * 0.15), b = bump(w * 0.045);
      add(soft, at, w * 4, (x) => amp * a(x));
      add(hard, at, w * 1.2, (x) => amp * b(x));
      // The wave comes back from the open end of the pipe with the opposite sign.
      add(hard, at + w * 0.62, w * 1.2, (x) => -0.45 * amp * b(x));
      const tail = spec.noise.width * perDegree, burst = amp * (1 + spec.rough * rng.range(-3, 3));
      add(burn, at, tail * 6, (x) => burst * Math.min(1, x / (tail * 0.08)) * Math.exp(-x / tail));
      degrees += gap;
    });
  }
  // Under load the ear hears the edges of the pulses, not their mean: tilt the hard ones towards the high orders.
  const firing = (sampleRate * spec.gaps.length) / cycleSamples;
  filter(hard, sampleRate, [['high', 2.5 * firing, 0.5]], true);
  for (const d of [soft, hard]) {
    filter(d, sampleRate, [['low', Math.min(10000, sampleRate * 0.22)]], true);
    const mean = d.reduce((x, y) => x + y, 0) / n;
    let power = 0;
    for (let i = 0; i < n; i++) power += (d[i]! -= mean) ** 2;
    const scale = 0.25 / Math.sqrt(power / n);
    for (let i = 0; i < n; i++) d[i]! *= scale;
  }
  let power = 0;
  for (let i = 0; i < n; i++) power += burn[i]! ** 2;
  const scale = 0.5 / Math.sqrt(power / n);
  for (let i = 0; i < n; i++) burn[i]! *= scale;
  return { channels: [soft, hard, burn], refRpm: (sampleRate * (cycle / 360) * 60) / cycleSamples };
}
