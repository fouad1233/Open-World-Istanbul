/** Plays one score: instruments, pedals, channel strips, room and echo. Mixes into the programme bus. */
import { Amp, Echo, Ensemble, Phaser, Reverb, Wah } from '../dsp/effects.ts';
import { Biquad } from '../dsp/filters.ts';
import { createInstrument } from '../instruments/catalogue.ts';
import { hash2 } from '@core/math/rng.ts';
import { BLOCK, type Instrument, type Note } from '../instruments/types.ts';
import type { Insert, Score, Track } from '../compose/song.ts';

interface Strip {
  track: Track;
  instrument: Instrument;
  next: number;
  inserts: Array<(l: Float32Array, r: Float32Array, n: number) => void>;
  stereo: boolean;
  gainL: number;
  gainR: number;
  gain: number;
  /** Blocks since the instrument fell silent: pedals ring out before the strip sleeps. */
  idle: number;
}

const db = (x: number): number => 10 ** (x / 20);

export class ScorePlayer {
  /** Samples already played. */
  private pos: number;
  private readonly strips: Strip[];
  private readonly reverb: Reverb;
  private readonly echo: Echo | null;
  private readonly toReverb = new Float32Array(BLOCK);
  private readonly toEcho = new Float32Array(BLOCK);
  private readonly l = new Float32Array(BLOCK);
  private readonly r = new Float32Array(BLOCK);
  private kick = 0;
  private pump = 0;
  private readonly sr: number;
  private readonly score: Score;

  /** `from` = seconds into the score. Long notes that already sound start with it. */
  constructor(score: Score, sr: number, from = 0) {
    this.sr = sr;
    this.score = score;
    this.pos = Math.round((from * sr) / BLOCK) * BLOCK;
    this.reverb = new Reverb(sr, score.room);
    this.echo = score.echo ? new Echo(sr, score.echo) : null;
    const now = this.pos / sr;
    while (score.kicks && score.kicks[this.kick]! < now) this.kick++;
    this.strips = score.tracks.map((written, index) => {
      const track = { ...written, notes: human(written.notes, index) };
      const instrument = createInstrument(track.instrument, sr);
      let next = 0;
      while (next < track.notes.length && track.notes[next]!.t < now) {
        const n = track.notes[next++]!;
        if (n.t + n.d - now > 0.4) instrument.noteOn({ ...n, t: now, d: n.t + n.d - now, from: undefined }, 0);
      }
      const angle = ((track.pan ?? 0) + 1) * (Math.PI / 4);
      const inserts = (track.inserts ?? []).map((i) => insert(i, sr));
      const wide = instrument.stereo || (track.inserts ?? []).some((i) => i.type === 'ensemble');
      const gain = db(track.gain);
      return { track, instrument, next, inserts, stereo: wide, gain, gainL: gain * Math.cos(angle) * Math.SQRT2, gainR: gain * Math.sin(angle) * Math.SQRT2, idle: 0 };
    });
  }

  get time(): number {
    return this.pos / this.sr;
  }

  get done(): boolean {
    return this.time >= this.score.seconds + this.score.tail;
  }

  /** Adds one block to the bus. */
  process(outL: Float32Array, outR: Float32Array): void {
    const n = BLOCK;
    const { l, r, toReverb, toEcho, sr, score } = this;
    const now = this.pos / sr;
    const end = (this.pos + n) / sr;
    toReverb.fill(0);
    toEcho.fill(0);
    while (score.kicks && score.kicks[this.kick]! < end) {
      this.kick++;
      this.pump = 1;
    }
    const pump0 = this.pump;
    this.pump *= Math.exp(-n / (sr * 0.11));
    const fade = score.fadeOut ? Math.min(1, Math.max(0, (score.seconds - now) / score.fadeOut)) : 1;
    for (const s of this.strips) {
      const { notes } = s.track;
      while (s.next < notes.length && notes[s.next]!.t < end) {
        const note = notes[s.next++]!;
        s.instrument.noteOn(note, Math.max(0, Math.min(n - 1, Math.floor((note.t - now) * sr))));
        s.idle = 0;
      }
      if (s.idle > 60) continue;
      l.fill(0);
      if (s.stereo) r.fill(0);
      s.idle = s.instrument.process(l, r, n) ? 0 : s.idle + 1;
      for (const f of s.inserts) f(l, r, n);
      const duck = 1 - (s.track.duck ?? 0) * pump0;
      const step = (1 - (s.track.duck ?? 0) * this.pump - duck) / n;
      const gl = s.gainL * fade;
      const gr = s.gainR * fade;
      const rev = (s.track.reverb ?? 0) * s.gain * fade;
      const ech = (s.track.echo ?? 0) * s.gain * fade;
      if (s.track.duck) {
        let d = duck;
        for (let i = 0; i < n; i++) {
          l[i] *= d;
          r[i] *= d;
          d += step;
        }
      }
      if (s.stereo) {
        add(outL, l, gl, n);
        add(outR, r, gr, n);
        if (rev) for (let i = 0; i < n; i++) toReverb[i] += (l[i] + r[i]) * 0.5 * rev;
        if (ech) for (let i = 0; i < n; i++) toEcho[i] += (l[i] + r[i]) * 0.5 * ech;
      } else {
        for (let i = 0; i < n; i++) {
          outL[i] += l[i] * gl;
          outR[i] += l[i] * gr;
        }
        if (rev) add(toReverb, l, rev, n);
        if (ech) add(toEcho, l, ech, n);
      }
    }
    if (this.echo) {
      l.fill(0);
      r.fill(0);
      this.echo.process(toEcho, l, r, n);
      for (let i = 0; i < n; i++) {
        outL[i] += l[i];
        outR[i] += r[i];
        toReverb[i] += (l[i] + r[i]) * 0.15;
      }
    }
    this.reverb.process(toReverb, outL, outR, n);
    this.pos += n;
  }
}

/** Seconds and share of velocity by which a player misses the grid. */
const LATE = 0.007;
const UNEVEN = 0.16;

/** Nobody plays like a clock. Notes that touch their neighbours stay in place, so slurs and rolls remain whole. */
function human(notes: readonly Note[], track: number): Note[] {
  return notes.map((n, i) => {
    const free = !n.legato && !notes[i + 1]?.legato && n.t - (notes[i - 1]?.t ?? -1) > 0.03 && (notes[i + 1]?.t ?? Infinity) - n.t > 0.03;
    const v = Math.min(1, n.v * (1 + UNEVEN * (hash2(i, track + 500) - 0.5)));
    return { ...n, v, t: free ? Math.max(0, n.t + LATE * (hash2(i, track) - 0.4)) : n.t };
  });
}

function add(out: Float32Array, x: Float32Array, gain: number, n: number): void {
  for (let i = 0; i < n; i++) out[i] += x[i] * gain;
}

function insert(i: Insert, sr: number): (l: Float32Array, r: Float32Array, n: number) => void {
  switch (i.type) {
    case 'amp': {
      const f = new Amp(sr, i);
      return (l, _r, n) => f.process(l, n);
    }
    case 'phaser': {
      const f = new Phaser(sr, i.rate, i.depth);
      return (l, _r, n) => f.process(l, n);
    }
    case 'wah': {
      const f = new Wah(sr, i.rate, BLOCK);
      return (l, _r, n) => f.process(l, n);
    }
    case 'ensemble': {
      const f = new Ensemble(sr, i);
      return (l, r, n) => f.process(l, r, n);
    }
    default: {
      const make = (): Biquad => {
        const b = new Biquad(sr);
        if (i.type === 'peak') return b.peak(i.hz, i.q, i.db);
        if (i.type === 'shelf') return b.highshelf(i.hz, i.db);
        return i.type === 'highpass' ? b.highpass(i.hz) : b.lowpass(i.hz);
      };
      const a = make();
      const b = make();
      // A mono strip leaves the right buffer at zero; filtering it is wasted but harmless, so skip it.
      return (l, r, n) => {
        a.process(l, n);
        if (r[0] !== 0 || r[n - 1] !== 0) b.process(r, n);
      };
    }
  }
}
