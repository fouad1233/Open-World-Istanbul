/** Plays computed notes from memory: strings, keys and percussion. Costs a few nanoseconds per sample and voice. */
import { renderPluck, type PluckSpec } from './pluck.ts';
import { renderPartials, renderTines, type PartialSpec } from './struck.ts';
import { renderStroke, STROKES, type Stroke } from './percussion.ts';
import { hash2 } from '@core/math/rng.ts';
import type { Instrument, Note } from './types.ts';

export interface SampleSource {
  /** Cache name; two instruments with the same name share samples. */
  id: string;
  /** Semitones between computed notes. */
  grid: number;
  layers: number;
  variants: number;
  /** Recorded notes are not evenly spaced: nearest pitch and what to ask `render` for. */
  nearest?(p: number): { key: number; index: number };
  render(key: number, layer: number, variant: number, sr: number): Float32Array;
}

export interface SamplerSpec {
  source: SampleSource;
  level: number;
  /** Voices; the oldest gives way. 1 = one string, a new note damps the last one. */
  poly: number;
  /** Seconds of damping at the end of a note; omit to let it ring. */
  release?: number;
  /** Finger vibrato on long notes, in cents. */
  vibrato?: number;
  /** 0..1: how much soft notes lose brightness. */
  touch?: number;
  /** Seconds in which a note swells; for bows and winds. A slurred note then crosses over into the next one. */
  rise?: number;
}

const cache = new Map<string, Float32Array>();

export const plucked = (id: string, spec: PluckSpec): SampleSource => ({ id, grid: 2, layers: 1, variants: 2, render: (k, _l, v, sr) => renderPluck(spec, k, v, sr) });
export const partials = (id: string, spec: PartialSpec): SampleSource => ({ id, grid: 3, layers: 3, variants: 1, render: (k, l, _v, sr) => renderPartials(spec, k, l, sr) });
export const tines: SampleSource = { id: 'tines', grid: 3, layers: 3, variants: 1, render: (k, l, _v, sr) => renderTines(k, l, sr) };

interface Voice {
  data: Float32Array;
  pos: number;
  note: Note;
  /** Semitones from the computed pitch. */
  shift: number;
  gainL: number;
  gainR: number;
  age: number;
  start: number;
  end: number;
  /** Samples of fade-in. */
  rise: number;
  fade: number;
  tone: number;
  z: number;
}

export class Sampler implements Instrument {
  readonly stereo = false;
  private readonly voices: Voice[] = [];
  private turn = 0;
  private readonly sr: number;
  private readonly spec: SamplerSpec;

  constructor(sr: number, spec: SamplerSpec) {
    this.sr = sr;
    this.spec = spec;
  }

  noteOn(note: Note, at: number): void {
    const { source, poly, release, level, touch = 0.6, rise = 0 } = this.spec;
    const legato = note.legato ? this.voices[this.voices.length - 1] : undefined;
    if (legato && poly === 1 && !rise && legato.fade > 0.999) {
      // Hammer-on: the string keeps ringing, only its length changes.
      const now = legato.note.p + this.bend(legato);
      legato.shift += note.p - legato.note.p;
      legato.note = { ...note, from: now - note.p, glide: note.glide ?? 0.012 };
      legato.end = release === undefined ? Infinity : Math.floor(note.d * this.sr);
      legato.age = 0;
      return;
    }
    while (this.voices.length >= poly) {
      const old = this.voices.find((v) => v.end > v.age) ?? this.voices[0]!;
      if (old.end <= old.age && this.voices.length < poly + 3) break;
      old.end = Math.min(old.end, old.age);
      if (this.voices.length >= poly + 3) this.voices.shift();
      else break;
    }
    const near = source.nearest?.(note.p);
    const key = near?.key ?? Math.round(note.p / source.grid) * source.grid;
    const layer = Math.min(source.layers - 1, Math.floor(note.v * source.layers));
    const variant = this.turn++ % source.variants;
    const gain = level * note.v ** 1.4;
    this.voices.push({
      data: sample(source, near?.index ?? key, layer, variant, this.sr), pos: rise && note.legato ? Math.floor(this.sr * 0.11) : 0, note, shift: note.p - key, gainL: gain, gainR: 0, age: 0, start: at,
      end: release === undefined ? Infinity : Math.floor(note.d * this.sr), fade: 1, tone: 1 - touch * (1 - note.v) ** 1.5, z: 0, rise: Math.floor((note.legato ? 0.025 : rise) * this.sr),
    });
  }

  /** Semitones added by glide, vibrato and trill at the voice's age. */
  private bend(v: Voice): number {
    const t = v.age / this.sr;
    const { from, glide = 0.06, trill, d } = v.note;
    let b = 0;
    if (from && t < glide) b += from * (0.5 + 0.5 * Math.cos((Math.PI * t) / glide));
    if (trill && t < d * 0.8 && (t * 15) % 1 > 0.5) b += trill;
    if (this.spec.vibrato && t > 0.18 && !trill) b += ((this.spec.vibrato / 100) * Math.min(1, (t - 0.18) * 3) * Math.sin(t * 34)) / 1.4;
    return b;
  }

  process(l: Float32Array, _r: Float32Array, n: number): boolean {
    const { voices, sr } = this;
    const release = this.spec.release ?? 0.05;
    let kept = 0;
    for (const v of voices) {
      const { data, gainL: gain, tone } = v;
      const rate = 2 ** ((v.shift + this.bend(v)) / 12);
      const last = data.length - 2;
      let { pos, fade, z } = v;
      const { rise, age } = v;
      const damping = v.age + n > v.end;
      const fall = damping ? Math.exp(-5 / (release * sr)) : 1;
      let i = v.start;
      for (; i < n && pos < last; i++) {
        const k = pos | 0;
        const f = pos - k;
        z += tone * (data[k] * (1 - f) + data[k + 1] * f - z);
        const old = age + i - v.start;
        l[i] += z * gain * fade * (old < rise ? old / rise : 1);
        fade *= fall;
        pos += rate;
      }
      v.age += n - v.start;
      v.start = 0;
      v.pos = pos;
      v.fade = fade;
      v.z = z;
      if (pos < last && fade > 0.001) voices[kept++] = v;
    }
    voices.length = kept;
    return kept > 0;
  }
}

function sample(source: SampleSource, key: number, layer: number, variant: number, sr: number): Float32Array {
  const name = `${source.id}|${key}|${layer}|${variant}|${sr}`;
  let data = cache.get(name);
  if (!data) cache.set(name, (data = source.render(key, layer, variant, sr)));
  return data;
}

/** Where each stroke sits on the stage, -1 left .. 1 right. */
const STAGE: Partial<Record<Stroke, number>> = {
  hat: 0.3, hatOpen: 0.3, ride: -0.4, crash: -0.3, tomHigh: 0.25, tomLow: -0.35, shaker: -0.45, tambourine: 0.45, clap: 0.08, snap: -0.2,
  cowbell: 0.35, spoon: -0.4, zil: 0.5, jingle: 0.35, stick: 0.2, bendirRim: 0.15,
};
/** The right column silences the left one. */
const CHOKE: Partial<Record<Stroke, Stroke>> = { hatOpen: 'hat' };

/** Percussion set: `note.hit` names the stroke. */
export class Kit implements Instrument {
  readonly stereo = true;
  private readonly voices: Voice[] = [];
  private turn = 0;
  private readonly sr: number;
  private readonly level: number;

  constructor(sr: number, level: number) {
    this.sr = sr;
    this.level = level;
  }

  noteOn(note: Note, at: number): void {
    const hit = note.hit as Stroke;
    if (!(hit in STROKES)) throw new Error(`Unknown stroke "${note.hit}"`);
    for (const v of this.voices) {
      const other = v.note.hit as Stroke;
      if (CHOKE[other] === hit || other === hit && (hit === 'hatOpen' || hit === 'dum')) v.end = v.age;
    }
    const variants = STROKES[hit].seconds > 1 ? 1 : 3;
    const variant = this.turn++ % variants;
    const name = `${hit}|${variant}|${this.sr}`;
    let data = cache.get(name);
    if (!data) cache.set(name, (data = renderStroke(hit, variant, this.sr)));
    const angle = ((STAGE[hit] ?? 0) + 1) * (Math.PI / 4);
    const gain = this.level * note.v ** 1.3 * Math.SQRT2;
    // No hand strikes the same spot twice.
    this.voices.push({ data, pos: 0, note, shift: note.p + (hash2(this.turn, hit.length) - 0.5) * 0.3, gainL: gain * Math.cos(angle), gainR: gain * Math.sin(angle), rise: 0, age: 0, start: at, end: Infinity, fade: 1, tone: 1 - 0.55 * (1 - note.v), z: 0 });
  }

  process(l: Float32Array, r: Float32Array, n: number): boolean {
    const { voices, sr } = this;
    let kept = 0;
    for (const v of voices) {
      const { data, gainL, gainR, tone } = v;
      const rate = 2 ** (v.shift / 12);
      const last = data.length - 2;
      const fall = v.age >= v.end ? Math.exp(-1 / (0.008 * sr)) : 1;
      let { pos, fade, z } = v;
      for (let i = v.start; i < n && pos < last; i++) {
        const k = pos | 0;
        const f = pos - k;
        z += tone * (data[k] * (1 - f) + data[k + 1] * f - z);
        const x = z * fade;
        l[i] += x * gainL;
        r[i] += x * gainR;
        fade *= fall;
        pos += rate;
      }
      v.age += n - v.start;
      v.start = 0;
      v.pos = pos;
      v.fade = fade;
      v.z = z;
      if (pos < last && fade > 0.001) voices[kept++] = v;
    }
    voices.length = kept;
    return kept > 0;
  }
}
