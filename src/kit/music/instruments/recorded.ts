/** Instruments that play recorded notes when the bank is loaded. The computed ones of the same name stand in without it. */
import { hash2 } from '@core/math/rng.ts';
import { hasNotes, nearestNote, noteKey, readNote, sustain, type BankId } from './bank.ts';
import type { SamplerSpec, SampleSource } from './sampler.ts';

/** Longest note of a bow or a clarinet, in seconds. */
const LONGEST = 7;

function recorded(id: BankId, shape: (x: Float32Array, sr: number, key: number) => Float32Array, name: string = id): SampleSource {
  return {
    id: `recorded.${name}`, grid: 1, layers: 1, variants: 1,
    nearest: (p) => {
      const index = nearestNote(id, p);
      return { key: noteKey(id, index), index };
    },
    render: (index, _layer, _variant, sr) => level(shape(readNote(id, index, sr), sr, noteKey(id, index)), sr),
  };
}

const plain = (x: Float32Array): Float32Array => x;
const long = (x: Float32Array, sr: number): Float32Array => sustain(x, sr, LONGEST);

/** Eight players: the same note a little apart in pitch, time and place on the string. */
function section(x: Float32Array, sr: number, key: number): Float32Array {
  const one = sustain(x, sr, LONGEST);
  const out = new Float32Array(one.length);
  for (let k = 0; k < 8; k++) {
    const rate = 2 ** (((hash2(k, Math.round(key)) - 0.5) * 26) / 1200);
    const late = Math.floor(hash2(k + 40, Math.round(key)) * 0.045 * sr);
    const gain = 0.7 + 0.3 * hash2(k + 80, 1);
    // The bows do not press alike all the time.
    const slow = (0.6 + hash2(k, 7) * 1.7) * 6.28 / sr;
    for (let i = late; i < out.length; i++) {
      const at = (i - late) * rate;
      const n = at | 0;
      if (n + 1 >= one.length) break;
      out[i] += (one[n]! + (one[n + 1]! - one[n]!) * (at - n)) * gain * (1 + 0.16 * Math.sin(i * slow + k));
    }
  }
  return out;
}

/** Mean level between 0.05 and 0.6 s as in the computed instruments. */
function level(x: Float32Array, sr: number): Float32Array {
  let e = 1e-9;
  const a = Math.floor(sr * 0.05);
  const b = Math.min(x.length, Math.floor(sr * 0.6));
  for (let i = a; i < b; i++) e += x[i]! ** 2 / (b - a);
  const g = 0.15 / Math.sqrt(e);
  for (let i = 0; i < x.length; i++) x[i]! *= g;
  return x;
}

const strings = recorded('violin', section, 'section');

const SPECS: Record<string, SamplerSpec & { bank: BankId }> = {
  piano: { bank: 'piano', source: recorded('piano', plain), level: 0.76, poly: 14, release: 0.25, touch: 0.62 },
  nylonGuitar: { bank: 'nylonGuitar', source: recorded('nylonGuitar', plain), level: 1.27, poly: 8, release: 0.18, touch: 0.5 },
  uprightBass: { bank: 'uprightBass', source: recorded('uprightBass', plain), level: 1, poly: 1, release: 0.1, vibrato: 6, touch: 0.3 },
  vibraphone: { bank: 'vibraphone', source: recorded('vibraphone', plain), level: 0.79, poly: 8, release: 0.8, touch: 0.4 },
  clarinet: { bank: 'clarinet', source: recorded('clarinet', long), level: 0.9, poly: 1, release: 0.06, vibrato: 17, touch: 0.5, rise: 0.012 },
  violin: { bank: 'violin', source: recorded('violin', long), level: 0.72, poly: 1, release: 0.12, vibrato: 16, touch: 0.45, rise: 0.03 },
  strings: { bank: 'violin', source: strings, level: 0.67, poly: 1, release: 0.22, vibrato: 7, touch: 0.45, rise: 0.05 },
  stringPad: { bank: 'violin', source: strings, level: 0.77, poly: 12, release: 0.55, touch: 0.65, rise: 0.3 },
};

/** The recorded version of an instrument, or null. */
export function recordedSpec(id: string): SamplerSpec | null {
  const spec = SPECS[id];
  return spec && hasNotes(spec.bank) ? spec : null;
}
