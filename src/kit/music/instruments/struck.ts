/** Struck keys and bars: electric piano by frequency modulation, everything else as a sum of decaying partials. */
import { Noise } from '../dsp/noise.ts';
import { finish } from './pluck.ts';
import { midiToHz } from './types.ts';

/** Tine piano. `layer` 0 soft .. 2 hard: the hard one barks. */
export function renderTines(midi: number, layer: number, sr: number): Float32Array {
  const f = midiToHz(midi);
  const seconds = Math.min(4.5, 3.4 * 2 ** ((60 - midi) / 24));
  const out = new Float32Array(Math.floor(sr * seconds));
  const w = (2 * Math.PI * f) / sr;
  const bark = [0.35, 0.8, 1.7][layer]! * 2 ** ((60 - midi) / 40);
  const tine = f * 14 < sr * 0.4 ? [0.03, 0.06, 0.11][layer]! : 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / sr;
    const body = Math.exp((-t * 3.4) / seconds);
    const index = bark * (0.35 * Math.exp((-t * 4) / seconds) + 0.65 * Math.exp(-t * 7));
    const attack = Math.min(1, t * 700);
    out[i] = attack * (body * Math.sin(w * i + index * Math.sin(w * i + 0.4)) + 0.28 * body * Math.sin(w * i * 1.0016)
      + tine * Math.exp(-t * 22) * Math.sin(w * i * 14.02));
  }
  return finish(out, sr, 0.35);
}

export interface PartialSpec {
  /** `[ratio, gain, decay seconds at middle C]` */
  partials: ReadonlyArray<readonly [number, number, number]>;
  /** Stretches overtones like a stiff string. */
  stiff?: number;
  /** Hammer noise. */
  knock: number;
  /** Attack in seconds. */
  attack: number;
  /** Beating strings, in cents. */
  detune?: number;
  seconds: number;
}

export function renderPartials(spec: PartialSpec, midi: number, layer: number, sr: number): Float32Array {
  const f = midiToHz(midi);
  const life = 2 ** ((60 - midi) / 20);
  const out = new Float32Array(Math.floor(sr * Math.min(spec.seconds, spec.seconds * life)));
  const soft = [0.55, 0.8, 1][layer]!;
  for (const [ratio, gain, decay] of spec.partials) {
    const stretched = ratio * Math.sqrt(1 + (spec.stiff ?? 0) * ratio * ratio);
    if (f * stretched > sr * 0.42) continue;
    for (const side of spec.detune ? [-0.5, 0.5] : [0]) {
      const w = (2 * Math.PI * f * stretched * 2 ** ((side * (spec.detune ?? 0)) / 1200)) / sr;
      const k = 2 * Math.cos(w);
      let y1 = 0;
      let y2 = -Math.sin(w);
      const fall = Math.exp(-6.9 / (decay * life * sr));
      let a = gain * soft ** (ratio - 1) * (spec.detune ? 0.6 : 1);
      for (let i = 0; i < out.length; i++) {
        const y = k * y1 - y2;
        y2 = y1;
        y1 = y;
        out[i] += y1 * a;
        a *= fall;
      }
    }
  }
  const noise = new Noise(midi * 17 + layer);
  let z = 0;
  for (let i = 0; i < Math.min(out.length, sr * 0.05); i++) {
    z += 0.25 * (noise.next() - z);
    out[i] = out[i] * Math.min(1, i / (spec.attack * sr)) + z * spec.knock * soft * Math.exp(-i / (sr * 0.008));
  }
  return finish(out, sr, 0.35);
}

const series = (n: number, gain: (k: number) => number, decay: (k: number) => number): Array<[number, number, number]> =>
  Array.from({ length: n }, (_, i) => [i + 1, gain(i + 1), decay(i + 1)]);

export const PARTIALS = {
  piano: { partials: series(14, (k) => (k % 7 === 0 ? 0.2 : 1) / k ** 1.25, (k) => 3.6 / k ** 0.6), stiff: 0.0004, knock: 0.25, attack: 0.002, detune: 1.6, seconds: 3.6 },
  vibraphone: { partials: [[1, 1, 4.5], [3.98, 0.22, 1.2], [9.9, 0.05, 0.35]], knock: 0.05, attack: 0.001, seconds: 4 },
  bells: { partials: [[1, 1, 3], [2.76, 0.55, 1.6], [5.4, 0.3, 0.8], [8.93, 0.15, 0.4]], knock: 0.05, attack: 0.001, seconds: 3 },
  marimba: { partials: [[1, 1, 0.7], [3.93, 0.3, 0.16], [9.2, 0.1, 0.06]], knock: 0.2, attack: 0.001, seconds: 1 },
  santur: { partials: series(18, (k) => 1 / k ** 0.8, (k) => 2.6 / k ** 0.5), stiff: 0.0001, knock: 0.15, attack: 0.0008, detune: 5, seconds: 2.6 },
} satisfies Record<string, PartialSpec>;
