/** Everything that can hold a note: winds, bows, reeds, organs, synthesisers and singing voices. */
import { Biquad, SweepFilter } from '../dsp/filters.ts';
import { Noise } from '../dsp/noise.ts';
import { BLOCK, midiToHz, type Instrument, type Note, type Vowel } from './types.ts';

export interface ToneSpec {
  /** Level of harmonic `n` when played softly. */
  wave(n: number): number;
  /** ... and loudly. The voice blends between both while it swells. */
  bright?(n: number): number;
  level: number;
  /** One line: notes cut each other and may slide. */
  mono: boolean;
  /** Players in unison. */
  unison?: number;
  /** Cents between the outer players. */
  detune?: number;
  attack: number;
  /** Seconds to fall from the peak to `sustain`. */
  decay?: number;
  sustain?: number;
  release: number;
  vibrato?: { rate: number; cents: number; delay: number; tremolo?: number };
  /** Every fresh note starts this many cents off and slides in within `time` seconds. */
  scoop?: { cents: number; time: number };
  /** Breath or bow noise around the note; `edge` = burst at the attack. */
  breath?: { level: number; q: number; harmonic: number; edge?: number };
  /** `[Hz, Q, dB]` */
  body?: ReadonlyArray<readonly [number, number, number]>;
  filter?: { cutoff: number; q: number; env: number; decay: number; key?: number };
  formants?: boolean;
  /** Seconds between two legato notes. */
  glide?: number;
}

const SIZE = 2048;
const VOWELS: Record<Vowel, readonly [number, number, number, number]> = {
  a: [780, 1280, 2700, 3500], e: [500, 1820, 2600, 3500], i: [320, 2250, 2950, 3600], o: [480, 880, 2600, 3400],
  u: [340, 760, 2400, 3300], ı: [390, 1420, 2500, 3400], ö: [440, 1480, 2350, 3400], ü: [310, 1720, 2300, 3400],
};
const FORMANT_GAIN = [1, 0.62, 0.3, 0.2];

/** Cycles in a table of several players: with 256 cycles one more or less is a detune of 6.8 cents. */
const CROWD = 256;

/**
 * Band-limited waveforms, one per octave, computed when first needed, all equally loud. A single player needs one
 * cycle. A section of players shares one long table that holds all of them slightly out of tune, so ten violins
 * cost as much as one.
 */
class Tables {
  readonly cycles: number;
  readonly size: number;
  private readonly octaves: Array<Float32Array | undefined> = [];
  private readonly wave: (n: number) => number;
  private readonly players: readonly number[];
  private readonly sr: number;

  constructor(wave: (n: number) => number, sr: number, unison: number, detune: number) {
    this.wave = wave;
    this.sr = sr;
    this.cycles = unison > 1 ? CROWD : 1;
    this.size = unison > 1 ? CROWD * 512 : SIZE;
    this.players = Array.from({ length: unison }, (_, k) => (unison === 1 ? 1 : CROWD + Math.round(((k / (unison - 1) - 0.5) * detune) / 6.76 + 0.3 * Math.sin(k * 7))));
  }

  octave(i: number): Float32Array {
    return (this.octaves[i] ??= this.build(i));
  }

  private build(octave: number): Float32Array {
    const { size, players, cycles } = this;
    const t = new Float32Array(size + 1);
    const top = Math.max(1, Math.min(cycles > 1 ? 120 : 300, Math.floor((this.sr * 0.42) / (55 * 2 ** (octave + 0.5)))));
    let power = 0;
    for (let n = 1; n <= top; n++) {
      const a = this.wave(n);
      if (Math.abs(a) < 0.0015) continue;
      power += (a * a * players.length) / 2;
      for (const [k, c] of players.entries()) {
        const w = (2 * Math.PI * n * c) / size;
        const start = n * n * 0.7 + k * n * 2.4;
        const turn = 2 * Math.cos(w);
        let y1 = a * Math.sin(start - w);
        let y2 = a * Math.sin(start - 2 * w);
        for (let i = 0; i < size; i++) {
          const y = turn * y1 - y2;
          y2 = y1;
          y1 = y;
          t[i] += y;
        }
      }
    }
    const g = 0.3 / Math.sqrt(power || 1);
    for (let i = 0; i < size; i++) t[i] *= g;
    t[size] = t[0];
    return t;
  }
}

const tableCache = new Map<string, Tables>();

interface Voice {
  note: Note;
  age: number;
  start: number;
  end: number;
  phase: number;
  /** -1..1: no two notes vibrate at the same speed. */
  drift: number;
  env: number;
  /** Envelope at the moment of a legato change or of the release. */
  hold: number;
  soft: number;
  hz: number;
  released: boolean;
  filter?: SweepFilter;
  breath?: SweepFilter;
}

export class ToneInstrument implements Instrument {
  readonly stereo = false;
  private readonly voices: Voice[] = [];
  private readonly soft: Tables;
  private readonly bright: Tables | null;
  private readonly body: Biquad[];
  private readonly mouth: Biquad[];
  private vowel: Vowel = 'a';
  private readonly lips = Float64Array.from(VOWELS.a);
  private readonly tmp = new Float32Array(BLOCK);
  private readonly mix = new Float32Array(BLOCK);
  private readonly noise = new Noise(77);
  private silence = 0;
  private readonly sr: number;
  private readonly spec: ToneSpec;

  constructor(sr: number, id: string, spec: ToneSpec) {
    this.sr = sr;
    this.spec = spec;
    const get = (name: string, wave: (n: number) => number): Tables => {
      let t = tableCache.get(name);
      if (!t) tableCache.set(name, (t = new Tables(wave, sr, spec.unison ?? 1, spec.detune ?? 0)));
      return t;
    };
    this.soft = get(`${id}|soft|${sr}`, spec.wave);
    this.bright = spec.bright ? get(`${id}|bright|${sr}`, spec.bright) : null;
    this.body = (spec.body ?? []).map(([f, q, db]) => new Biquad(sr).peak(f, q, db));
    this.mouth = spec.formants ? FORMANT_GAIN.map(() => new Biquad(sr)) : [];
  }

  noteOn(note: Note, at: number): void {
    if (note.vowel) this.vowel = note.vowel;
    const { spec, sr } = this;
    const last = spec.mono ? this.voices[this.voices.length - 1] : undefined;
    if (last && !last.released && note.legato) {
      const now = 69 + 12 * Math.log2(last.hz / 440);
      last.note = { ...note, from: now - note.p, glide: note.glide ?? spec.glide ?? 0.05 };
      last.hold = last.env;
      last.age = 1;
      last.end = Math.floor(note.d * sr);
      return;
    }
    if (last) last.end = Math.min(last.end, last.age);
    const voice: Voice = {
      note, age: 0, start: at, end: Math.max(1, Math.floor(note.d * sr)), phase: spec.unison ? (0.5 + 0.5 * this.noise.next()) * this.soft.size : 0, drift: this.noise.next(), env: 0, hold: 0, soft: 0,
      hz: midiToHz(note.p), released: false,
    };
    if (spec.filter) voice.filter = new SweepFilter(sr);
    if (spec.breath) voice.breath = new SweepFilter(sr);
    this.voices.push(voice);
    if (this.voices.length > 14) this.voices.shift();
  }

  private envelope(v: Voice, t: number): number {
    const { attack, decay = 0.1, sustain = 1 } = this.spec;
    if (v.hold > 0) return v.hold + (sustain * (1 + 0.12 * Math.sin(Math.min(1, t * 2) * Math.PI)) - v.hold) * Math.min(1, t / 0.08);
    if (t < attack) return Math.sin((Math.PI / 2) * (t / attack));
    return sustain + (1 - sustain) * Math.exp((-3 * (t - attack)) / decay);
  }

  process(l: Float32Array, _r: Float32Array, n: number): boolean {
    const { voices, spec, sr, mix } = this;
    if (!voices.length && this.silence > sr * 0.2) return false;
    this.silence = voices.length ? 0 : this.silence + n;
    mix.fill(0, 0, n);
    let kept = 0;
    for (const v of voices) if (this.voice(v, n)) voices[kept++] = v;
    voices.length = kept;
    if (this.mouth.length) this.sing(l, n);
    else {
      for (const b of this.body) b.process(mix, n);
      for (let i = 0; i < n; i++) l[i] += mix[i];
    }
    return true;
  }

  private voice(v: Voice, n: number): boolean {
    const { spec, sr, tmp, mix } = this;
    const from = v.start;
    v.start = 0;
    const t = v.age / sr;
    const { note } = v;
    // Pitch: scoop or glide, then vibrato that grows on held notes.
    let bend = 0;
    const slide = note.from ?? (spec.scoop && !v.hold ? -spec.scoop.cents / 100 : 0);
    const slideTime = note.from !== undefined ? note.glide ?? 0.08 : spec.scoop?.time ?? 0;
    if (slide && t < slideTime) bend += slide * (0.5 + 0.5 * Math.cos((Math.PI * t) / slideTime));
    if (note.trill && t < note.d * 0.85 && (t * 13) % 1 > 0.5) bend += note.trill;
    let tremolo = 1;
    if (spec.vibrato && !note.trill) {
      const { rate, cents, delay, tremolo: am = 0 } = spec.vibrato;
      const depth = Math.min(1, Math.max(0, (t - delay) * 2.5));
      const s = Math.sin(2 * Math.PI * rate * t * (1 + 0.04 * v.drift));
      bend += (depth * cents * s) / 100;
      tremolo = 1 + am * depth * s;
    }
    const hz = (v.hz = midiToHz(note.p + bend));

    let target: number;
    if (v.age >= v.end) {
      v.released = true;
      target = v.env * Math.exp((-4.6 * (n - from)) / (spec.release * sr));
    } else target = this.envelope(v, (v.age + n - from) / sr);
    const e0 = v.env;
    v.env = target;
    v.age += n - from;

    const octave = Math.min(8, Math.max(0, Math.round(Math.log2(hz / 55))));
    const a = this.soft.octave(octave);
    const b = this.bright?.octave(octave);
    // Loud notes and the middle of a swell are bright, the end of a breath is not.
    const wantSoft = 1 - Math.min(1, note.v * (0.35 + 0.65 * target));
    const m0 = v.age <= n ? wantSoft : v.soft;
    v.soft = wantSoft;
    const { size, cycles } = this.soft;
    const inc = (hz * size) / cycles / sr;
    let p = v.phase;
    if (b) {
      let m = m0;
      const dm = (wantSoft - m0) / n;
      for (let i = from; i < n; i++) {
        const j = p | 0;
        const f = p - j;
        const x = a[j] + (a[j + 1] - a[j]) * f;
        const y = b[j] + (b[j + 1] - b[j]) * f;
        tmp[i] = y + (x - y) * m;
        m += dm;
        p += inc;
        if (p >= size) p -= size;
      }
    } else {
      for (let i = from; i < n; i++) {
        const j = p | 0;
        tmp[i] = a[j] + (a[j + 1] - a[j]) * (p - j);
        p += inc;
        if (p >= size) p -= size;
      }
    }
    v.phase = p;
    if (v.filter && spec.filter) {
      const { cutoff, q, env, decay, key = 0.5 } = spec.filter;
      const open = env * Math.exp((-3 * t) / decay) * (0.4 + 0.6 * note.v);
      v.filter.process(tmp, from, n, cutoff * 2 ** (open + ((note.p - 60) * key) / 12), q);
    }
    if (v.breath && spec.breath) this.blow(v, from, n, hz, t);
    const gain = (spec.level * note.v ** 1.2 * tremolo);
    let g = e0 * gain;
    const dg = (target * gain - g) / Math.max(1, n - from);
    for (let i = from; i < n; i++) {
      mix[i] += tmp[i] * g;
      g += dg;
    }
    return !(v.released && target < 0.0008);
  }

  private readonly air = new Float32Array(BLOCK);

  private blow(v: Voice, from: number, n: number, hz: number, t: number): void {
    const { level, q, harmonic, edge = 0 } = this.spec.breath!;
    const { air, tmp, noise } = this;
    for (let i = from; i < n; i++) air[i] = noise.next();
    v.breath!.process(air, from, n, hz * harmonic, q, 1);
    const g = level * (1 + edge * Math.exp(-t * 28));
    for (let i = from; i < n; i++) tmp[i] += air[i] * g;
  }

  private sing(l: Float32Array, n: number): void {
    const { mouth, lips, mix } = this;
    const goal = VOWELS[this.vowel];
    for (let k = 0; k < mouth.length; k++) {
      const f = mouth[k]!;
      lips[k] += (goal[k]! - lips[k]!) * 0.05;
      f.bandpass(lips[k]!, 5 + k * 3);
      f.add(mix, l, FORMANT_GAIN[k]! * 2.6, n);
    }
    for (let i = 0; i < n; i++) l[i] += mix[i] * 0.1;
  }
}
