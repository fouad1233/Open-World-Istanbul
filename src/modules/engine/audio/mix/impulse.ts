import { SeededRng } from '@core/math/rng.ts';
import { Biquad } from '../dsp/biquad.ts';

/** Where the listener stands, as far as echoes are concerned. */
export type Space = 'open' | 'water' | 'street' | 'tunnel' | 'room' | 'hall';

export interface SpaceSpec {
  seconds: number;
  /** Seconds to -60 dB for bass and treble. */
  decay: readonly [low: number, high: number];
  /** First echoes: `[milliseconds, gain]`; every wall adds one, facing walls repeat. */
  early: ReadonlyArray<readonly [number, number]>;
  /** Seconds until the diffuse tail starts, and its loudness against the echoes. */
  tailAt: number;
  tail: number;
  /** Loudness of the whole reverb. */
  wet: number;
}

const flutter = (gap: number, n: number, loss: number, first: number): Array<readonly [number, number]> =>
  Array.from({ length: n }, (_, i) => [gap * (i + 1) * (1 + 0.013 * i), first * loss ** i] as const);

export const SPACES: Record<Exclude<Space, 'open'>, SpaceSpec> = {
  // Hills on the other shore answer after a second or so; near the water the air is dead.
  water: { seconds: 2.4, decay: [1.8, 0.5], early: [], tailAt: 0.35, tail: 1, wet: 0.16 },
  // Facades 12 m apart: a flutter every 35 ms over a thin tail.
  street: { seconds: 1.5, decay: [1.25, 0.7], early: [[17, 0.5], ...flutter(36, 8, 0.66, 0.6)], tailAt: 0.03, tail: 0.6, wet: 0.4 },
  tunnel: { seconds: 3.4, decay: [3.3, 1.5], early: flutter(29, 14, 0.82, 0.8), tailAt: 0.02, tail: 1, wet: 0.9 },
  room: { seconds: 0.5, decay: [0.42, 0.28], early: [[7, 0.8], [11, 0.6], [16, 0.5], [23, 0.35]], tailAt: 0.008, tail: 1, wet: 0.4 },
  // Mosque dome, station, sports hall.
  hall: { seconds: 4, decay: [3.8, 1.7], early: [[31, 0.5], [47, 0.4], [68, 0.35], [92, 0.3]], tailAt: 0.05, tail: 1, wet: 0.6 },
};

/** Stereo impulse response with unit energy, so that `wet` alone sets how loud a space is. */
export function impulseResponse(spec: SpaceSpec, rate: number, seed: string): [Float32Array, Float32Array] {
  const n = Math.round(spec.seconds * rate), rng = new SeededRng(seed);
  const channel = (): Float32Array => {
    const out = new Float32Array(n), split = new Biquad(rate, ['low', 900, 0.6]), soft = new Biquad(rate, ['low', 7500, 0.6]);
    const from = Math.round(spec.tailAt * rate), [low, high] = spec.decay;
    for (let i = from; i < n; i++) {
      const t = (i - from) / rate, x = rng.next() * 2 - 1, bass = split.tick(x);
      const fadeIn = Math.min(1, t / 0.012), fadeOut = Math.min(1, (n - i) / (0.1 * n));
      out[i] = spec.tail * fadeIn * fadeOut * soft.tick(bass * 1.8 * Math.exp((-6.9 * t) / low) + (x - bass) * 0.55 * Math.exp((-6.9 * t) / high));
    }
    // Early echoes get duller each time and arrive a little apart at the two ears.
    const scale = 12;
    for (const [ms, gain] of spec.early) {
      const at = Math.round((ms * rng.range(0.96, 1.05) * rate) / 1000), width = 2 + Math.round(ms / 12);
      for (let i = 0; i < width * 3 && at + i < n; i++) out[at + i]! += (scale * gain * (rng.next() * 1.2 - 0.2) * Math.exp(-i / width)) / Math.sqrt(width);
    }
    return out;
  };
  const pair: [Float32Array, Float32Array] = [channel(), channel()];
  let energy = 0;
  for (const c of pair) for (let i = 0; i < n; i++) energy += c[i]! ** 2;
  const k = 1 / Math.sqrt(energy / 2);
  for (const c of pair) for (let i = 0; i < n; i++) c[i]! *= k;
  return pair;
}
