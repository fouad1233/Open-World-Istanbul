import { SeededRng } from '@core/math/rng.ts';
import { Biquad, filter, type FilterSpec } from './biquad.ts';

/** A value that may change over the life of a layer; `t` in seconds since its start. */
export type Curve = number | ((t: number) => number);
const at = (c: Curve, t: number): number => (typeof c === 'number' ? c : c(t));

/** Straight lines through `[seconds, value]` points. */
export function line(...points: ReadonlyArray<readonly [number, number]>): (t: number) => number {
  return (t) => {
    if (t <= points[0]![0]) return points[0]![1];
    for (let i = 1; i < points.length; i++) {
      const [t1, v1] = points[i]!;
      if (t < t1) {
        const [t0, v0] = points[i - 1]!;
        return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
      }
    }
    return points[points.length - 1]![1];
  };
}

/** Rises in `attack` seconds, then falls by 60 dB in `decay` seconds. */
export const strike = (attack: number, decay: number) => (t: number): number =>
  t < attack ? Math.sin((Math.PI / 2) * (t / attack)) : Math.exp((-6.9 * (t - attack)) / decay);

export interface NoiseLayer { at?: number; len: number; env: Curve; filters?: readonly FilterSpec[]; gain?: number; pan?: number; colour?: 'white' | 'pink' | 'brown'; sweep?: { kind: 'low' | 'band' | 'high'; hz: Curve; q?: number } }
export interface ToneLayer { at?: number; len: number; hz: Curve; env: Curve; gain?: number; pan?: number; /** Amplitudes of the harmonics 1, 2, 3... */ harmonics?: readonly number[]; filters?: readonly FilterSpec[]; noise?: number }
export interface ModesLayer { at?: number; hz: readonly number[]; /** Seconds to -60 dB of the first mode; higher ones die sooner. */ decay: number; amps?: readonly number[]; damp?: number; gain?: number; pan?: number; attack?: number }
export interface VoiceLayer { at?: number; len: number; hz: Curve; formants: ReadonlyArray<readonly [hz: Curve, q: number, gain: number]>; env: Curve; gain?: number; pan?: number; breath?: number; /** Closing time of the glottis, share of a period: small = bright. */ close?: number }

/**
 * A sound drawn into memory, layer by layer. In a loop everything that runs over the end comes back at the start,
 * so loops have no seam by construction.
 */
export class Sketch {
  readonly rate: number;
  readonly length: number;
  readonly loop: boolean;
  readonly rng: SeededRng;
  readonly channels: Float32Array[];

  constructor(rate: number, seconds: number, opts: { loop?: boolean; stereo?: boolean; seed: string }) {
    this.rate = rate;
    this.length = Math.round(rate * seconds);
    this.loop = opts.loop ?? false;
    this.rng = new SeededRng(opts.seed);
    this.channels = Array.from({ length: opts.stereo ? 2 : 1 }, () => new Float32Array(this.length));
  }

  get seconds(): number {
    return this.length / this.rate;
  }

  /** Mixes a block into the picture. `pan` -1..1 matters in stereo sketches only. */
  add(block: Float32Array, start = 0, gain = 1, pan = 0): void {
    const first = Math.round(start * this.rate);
    const angle = ((pan + 1) * Math.PI) / 4;
    this.channels.forEach((out, c) => {
      const g = this.channels.length === 1 ? gain : gain * Math.SQRT2 * (c ? Math.sin(angle) : Math.cos(angle));
      for (let i = 0; i < block.length; i++) {
        let j = first + i;
        if (this.loop) j = ((j % this.length) + this.length) % this.length;
        else if (j < 0 || j >= this.length) continue;
        out[j]! += block[i]! * g;
      }
    });
  }

  /** White noise, or falling by 3 (`pink`) or 6 (`brown`) dB per octave. */
  hiss(samples: number, colour: 'white' | 'pink' | 'brown' = 'white', periodic = false): Float32Array {
    const out = new Float32Array(samples);
    for (let i = 0; i < samples; i++) out[i] = this.rng.next() * 2 - 1;
    if (colour === 'white') return out;
    const passes = periodic ? 2 : 1;
    if (colour === 'brown') {
      let y = 0;
      const src = out.slice();
      for (let p = 0; p < passes; p++) for (let i = 0; i < samples; i++) out[i] = (y = y * 0.995 + src[i]! * 0.1);
      return out;
    }
    // Paul Kellet's pink filter.
    const src = out.slice();
    let b0 = 0, b1 = 0, b2 = 0;
    for (let p = 0; p < passes; p++) {
      for (let i = 0; i < samples; i++) {
        const w = src[i]!;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.3;
      }
    }
    return out;
  }

  noise(l: NoiseLayer): void {
    const n = Math.round(l.len * this.rate), out = this.hiss(n, l.colour);
    filter(out, this.rate, l.filters ?? []);
    if (l.sweep) {
      const { kind, hz, q = 1 } = l.sweep, f = new Biquad(this.rate, [kind, at(hz, 0), q]);
      for (let i = 0; i < n; i++) {
        if (i % 32 === 0) f.set(kind, at(hz, i / this.rate), q);
        out[i] = f.tick(out[i]!);
      }
    }
    this.#shape(out, l.env);
    this.add(out, l.at, l.gain, l.pan);
  }

  /** Endless noise bed for loops; `mod` must have the period of the sketch. */
  bed(l: { filters: readonly FilterSpec[]; gain?: number; colour?: 'white' | 'pink' | 'brown'; mod?: (t: number) => number; pan?: number }): void {
    // Every channel gets its own noise: that is what makes a bed wide.
    this.channels.forEach((_, c) => {
      const out = filter(this.hiss(this.length, l.colour, true), this.rate, l.filters, true);
      if (l.mod) for (let i = 0; i < out.length; i++) out[i]! *= l.mod(i / this.rate);
      const pan = this.channels.length === 1 ? 0 : c ? 1 : -1;
      this.add(out, 0, (l.gain ?? 1) * Math.SQRT1_2 * (this.channels.length === 1 ? Math.SQRT2 : 1), pan);
    });
  }

  tone(l: ToneLayer): void {
    const n = Math.round(l.len * this.rate), out = new Float32Array(n), h = l.harmonics ?? [1];
    let phase = this.rng.next();
    for (let i = 0; i < n; i++) {
      const t = i / this.rate, hz = at(l.hz, t) * (l.noise ? 1 + l.noise * (this.rng.next() - 0.5) : 1);
      phase += hz / this.rate;
      let x = 0;
      for (let k = 0; k < h.length; k++) if (h[k] && hz * (k + 1) < this.rate * 0.45) x += h[k]! * Math.sin(2 * Math.PI * phase * (k + 1));
      out[i] = x;
    }
    if (l.filters) filter(out, this.rate, l.filters);
    this.#shape(out, l.env);
    this.add(out, l.at, l.gain, l.pan);
  }

  /** Struck solid: a sum of decaying sines. */
  modes(l: ModesLayer): void {
    const damp = l.damp ?? 0.5, n = Math.round((l.decay + 0.02) * this.rate), out = new Float32Array(n), base = l.hz[0]!;
    l.hz.forEach((hz, k) => {
      if (hz > this.rate * 0.45) return;
      const amp = l.amps?.[k] ?? 1 / (1 + k * 0.5), decay = l.decay * (base / hz) ** damp;
      const r = Math.exp(-6.9 / (decay * this.rate)), w = (2 * Math.PI * hz) / this.rate, c = 2 * r * Math.cos(w);
      let y1 = 0, y2 = -amp * Math.sin(w) / r;
      const m = Math.min(n, Math.round(decay * 1.3 * this.rate));
      for (let i = 0; i < m; i++) {
        const y = c * y1 - r * r * y2;
        y2 = y1;
        y1 = y;
        out[i]! += y;
      }
    });
    const attack = Math.round((l.attack ?? 0.0006) * this.rate);
    for (let i = 0; i < attack; i++) out[i]! *= i / attack;
    this.add(out, l.at, l.gain, l.pan);
  }

  /** Throat of an animal or a person: glottal pulses through formants. */
  voice(l: VoiceLayer): void {
    const n = Math.round(l.len * this.rate), src = new Float32Array(n), close = l.close ?? 0.12;
    let phase = this.rng.next();
    for (let i = 0; i < n; i++) {
      phase += at(l.hz, i / this.rate) / this.rate;
      phase -= Math.floor(phase);
      // Derivative of a glottal flow: slow opening, abrupt closing.
      const pulse = phase < 1 - close ? 0.35 * Math.sin((Math.PI * phase) / (1 - close)) : -Math.sin((Math.PI * (phase - 1 + close)) / close);
      src[i] = pulse + (l.breath ?? 0.05) * (this.rng.next() * 2 - 1);
    }
    const out = new Float32Array(n);
    for (const [hz, q, gain] of l.formants) {
      const f = new Biquad(this.rate, ['band', at(hz, 0), q]);
      for (let i = 0; i < n; i++) {
        if (typeof hz !== 'number' && i % 64 === 0) f.set('band', hz(i / this.rate), q);
        out[i]! += gain * f.tick(src[i]!);
      }
    }
    this.#shape(out, l.env);
    this.add(out, l.at, l.gain, l.pan);
  }

  /** Plucked string (Karplus-Strong), tuned with a fractional delay. */
  pluck(l: { at?: number; hz: number; len: number; bright?: number; gain?: number; pan?: number }): void {
    const n = Math.round(l.len * this.rate), out = new Float32Array(n), bright = l.bright ?? 0.5;
    const period = this.rate / l.hz - 0.5, whole = Math.floor(period), part = period - whole;
    const line = new Float32Array(whole + 1);
    let low = 0;
    for (let i = 0; i < line.length; i++) line[i] = low += (this.rng.next() * 2 - 1 - low) * (0.25 + 0.7 * bright);
    const loss = Math.exp(-6.9 / (l.hz * l.len));
    let p = 0, previous = 0;
    for (let i = 0; i < n; i++) {
      const a = line[p]!, b = line[(p + 1) % line.length]!;
      const x = a * part + b * (1 - part);
      line[p] = (x + previous) * 0.5 * loss;
      previous = x;
      out[i] = x * Math.min(1, (n - i) / (0.02 * this.rate));
      p = (p + 1) % line.length;
    }
    this.add(out, l.at, l.gain, l.pan);
  }

  /** Calls `draw` at random moments, `rate` times per second on average. */
  scatter(rate: number, draw: (at: number) => void, from = 0, to = this.seconds): void {
    const count = Math.round(rate * (to - from));
    for (let i = 0; i < count; i++) draw(this.rng.range(from, to));
  }

  #shape(out: Float32Array, env: Curve): void {
    const fade = Math.min(out.length >> 1, Math.round(0.003 * this.rate));
    for (let i = 0; i < out.length; i++) out[i]! *= at(env, i / this.rate);
    // The end of a layer never clicks, even when its envelope is cut off.
    for (let i = 0; i < fade; i++) out[out.length - 1 - i]! *= i / fade;
  }
}
