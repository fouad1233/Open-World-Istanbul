/** Plucked strings: a waveguide loop per string, several strings per course, body resonances, plectrum. */
import { Biquad } from '../dsp/filters.ts';
import { Noise } from '../dsp/noise.ts';
import { midiToHz } from './types.ts';

export interface PluckSpec {
  /** Strings that sound together. */
  course: number;
  /** Cents between the strings of a course. */
  detune: number;
  /** Adds a string one octave lower, as on the bağlama's middle and lower courses. */
  octaveBelow?: number;
  /** Plucking point, 0..0.5 of the string. */
  at: number;
  /** 0 finger .. 1 hard plectrum. */
  hard: number;
  /** Share of noise in the excitation: roughness. */
  rough: number;
  /** Seconds to -60 dB at middle C; halves every `fade` semitones upwards. */
  sustain: number;
  fade: number;
  /** 0..0.5: how much faster the overtones die. */
  dull: number;
  /** `[Hz, Q, gain]` of the body. */
  body: ReadonlyArray<readonly [number, number, number]>;
  /** Plectrum tick. */
  tick: number;
  /** Magnetic pickup position instead of a body, 0..0.5. */
  pickup?: number;
  /** Bass amplifier with a 10 inch loudspeaker. */
  cabinet?: boolean;
  seconds: number;
}

/** Narrow resonances per body. */
const WOOD = 16;

export function renderPluck(spec: PluckSpec, midi: number, variant: number, sr: number): Float32Array {
  const t60 = spec.sustain * 2 ** ((60 - midi) / spec.fade);
  const length = Math.floor(sr * Math.min(spec.seconds, t60 * 1.1 + 0.05));
  const out = new Float32Array(length);
  const strings: Array<{ midi: number; gain: number; delay: number }> = [];
  for (let k = 0; k < spec.course; k++) {
    const spread = spec.course === 1 ? 0 : k / (spec.course - 1) - 0.5;
    strings.push({ midi: midi + (spread * spec.detune) / 100, gain: 1 / Math.sqrt(spec.course), delay: k * 0.0014 });
  }
  if (spec.octaveBelow) strings.push({ midi: midi - 12, gain: spec.octaveBelow, delay: 0.002 });
  for (const [k, s] of strings.entries()) string(out, spec, midiToHz(s.midi), s.gain, Math.floor(s.delay * sr), t60, variant * 31 + k + 1, sr);

  const noise = new Noise(variant * 7919 + 17);
  if (spec.body.length) {
    const dry = Float32Array.from(out);
    for (let i = 0; i < length; i++) out[i] *= 0.45;
    for (const [f, q, g] of spec.body) new Biquad(sr).bandpass(f, q).add(dry, out, g, length);
    // Above its main tones a wooden bowl has a crowd of narrow ones; they make the difference between wood and wire.
    const wood = new Noise(Math.round(spec.body[0]![0] * 97) + 5);
    for (let k = 0; k < WOOD; k++) {
      const f = spec.body[0]![0] * 1.6 * 18 ** ((k + 0.5 + 0.4 * wood.next()) / WOOD);
      new Biquad(sr).bandpass(Math.min(f, 6500), 14 + 6 * wood.next()).add(dry, out, (k % 2 ? -0.55 : 0.55) / (1 + k * 0.06), length);
    }
  }
  if (spec.tick > 0) {
    const hp = new Biquad(sr).bandpass(2600, 0.6);
    const n = Math.min(length, Math.floor(sr * 0.02));
    for (let i = 0; i < n; i++) out[i] += hp.tick(noise.next()) * spec.tick * Math.exp(-i / (sr * 0.0025));
  }
  if (spec.cabinet) {
    let peak = 1e-6;
    for (const x of out) peak = Math.max(peak, Math.abs(x));
    for (let i = 0; i < length; i++) out[i] = Math.tanh((out[i] / peak) * 1.5);
    new Biquad(sr).peak(92, 0.9, 4).process(out);
    new Biquad(sr).peak(780, 1, 3.5).process(out);
    new Biquad(sr).lowpass(3400, 0.8).process(out);
    new Biquad(sr).highpass(38).process(out);
  }
  return finish(out, sr, 0.35);
}

function string(out: Float32Array, spec: PluckSpec, hz: number, gain: number, start: number, t60: number, seed: number, sr: number): void {
  const loss = spec.dull;
  const period = sr / hz - loss;
  let n = Math.floor(period);
  let frac = period - n;
  if (frac < 0.2) {
    n--;
    frac += 1;
  }
  const ap = (1 - frac) / (1 + frac);
  const line = excitation(spec, n, new Noise(seed * 104729));
  const g = 10 ** (-3 / (hz * t60));
  const tap = spec.pickup ? Math.max(1, Math.round(spec.pickup * n)) : 0;
  let pos = 0;
  let x1 = 0;
  let a1 = 0;
  let y1 = 0;
  for (let i = start; i < out.length; i++) {
    const x = line[pos];
    const lp = g * ((1 - loss) * x + loss * x1);
    x1 = x;
    const y = ap * (lp - y1) + a1;
    a1 = lp;
    y1 = y;
    line[pos] = y;
    out[i] += gain * (tap ? x - line[(pos + tap) % n] : x);
    if (++pos === n) pos = 0;
  }
}

/** One period of string motion right after the pluck: two opposite pulses, rounded by the plectrum. */
function excitation(spec: PluckSpec, n: number, noise: Noise): Float32Array {
  const e = new Float32Array(n);
  const second = Math.max(1, Math.round(spec.at * n));
  const width = Math.max(1, (1 - spec.hard) ** 2 * n * 0.16 + 1.2);
  for (let i = 0; i < n; i++) {
    const a = Math.min(i, n - i) / width;
    const b = Math.min(Math.abs(i - second), n - Math.abs(i - second)) / width;
    e[i] = Math.exp(-a * a) - Math.exp(-b * b);
  }
  const smooth = 1 - spec.hard * 0.75;
  let z = 0;
  let mean = 0;
  const r = new Float32Array(n);
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) r[i] = z = z * smooth + (1 - smooth) * (k ? r[i] : noise.next());
  for (let i = 0; i < n; i++) mean += r[i] / n;
  let power = 1e-9;
  for (let i = 0; i < n; i++) power += (r[i] - mean) ** 2;
  const norm = Math.sqrt((2.5 * width) / power);
  let dc = 0;
  for (let i = 0; i < n; i++) {
    e[i] = e[i] * (1 - spec.rough) + (r[i] - mean) * norm * spec.rough;
    dc += e[i] / n;
  }
  for (let i = 0; i < n; i++) e[i] -= dc;
  return e;
}

/** Same loudness for every sample (mean level of the first 200 ms) and a silent end. */
export function finish(x: Float32Array, sr: number, level: number): Float32Array {
  const n = Math.min(x.length, Math.floor(sr * 0.2));
  let e = 1e-12;
  let peak = 1e-6;
  for (let i = 0; i < n; i++) e += x[i] * x[i];
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  const g = Math.min((level * 0.5) / Math.sqrt(e / n), (level * 4) / peak);
  const fade = Math.min(x.length, Math.floor(sr * 0.03));
  for (let i = 0; i < x.length; i++) x[i] *= g * Math.min(1, (x.length - 1 - i) / fade);
  return x;
}
