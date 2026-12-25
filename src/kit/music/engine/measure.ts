/** Ears for people who cannot listen: numbers about a station, for tests and for tuning the mix. */
import type { Score } from '../compose/song.ts';
import { Biquad } from '../dsp/filters.ts';
import { StationRenderer } from './renderer.ts';
import { Programme, type StationProgram } from './programme.ts';

export interface SoundReport {
  /** Loudness in LUFS (BS.1770 weighting, without gating). */
  loudness: number;
  /** dBFS */
  peak: number;
  /** Seconds of silence longer than 50 ms, added up. */
  silence: number;
  finite: boolean;
}

export function measureSound(l: Float32Array, r: Float32Array, sr: number): SoundReport {
  let energy = 0;
  let peak = 0;
  let quiet = 0;
  let silence = 0;
  let finite = true;
  for (const x of [l, r]) {
    const shelf = new Biquad(sr).highshelf(1680, 4);
    const high = new Biquad(sr).highpass(38, 0.5);
    for (let i = 0; i < x.length; i++) {
      const v = x[i]!;
      if (!Number.isFinite(v)) finite = false;
      energy += high.tick(shelf.tick(v)) ** 2;
      peak = Math.max(peak, Math.abs(v));
      if (x !== l) continue;
      quiet = Math.abs(v) < 1e-5 ? quiet + 1 : 0;
      if (quiet === Math.round(sr * 0.05)) silence += 0.05;
      else if (quiet > sr * 0.05) silence += 1 / sr;
    }
  }
  return { loudness: -0.691 + 10 * Math.log10(energy / l.length + 1e-12), peak: 20 * Math.log10(peak + 1e-12), silence, finite };
}

/** Start of the first composed song from the second one on; recordings are silent in the renderer. */
export function composedStart(program: StationProgram, seed: number): number {
  const programme = new Programme(program, seed);
  let i = 2;
  while (programme.item(i).file) i += 2;
  return programme.item(i).start;
}

/** Renders `seconds` of a programme from second `from`. */
export function renderExcerpt(program: StationProgram, seed: number, from: number, seconds: number, sr = 48000): { left: Float32Array; right: Float32Array } {
  const n = Math.floor((seconds * sr) / 128) * 128;
  const left = new Float32Array(n);
  const right = new Float32Array(n);
  const renderer = new StationRenderer(program, seed, sr);
  renderer.seek(from);
  renderer.render(left, right);
  return { left, right };
}

/** Onsets and pitches of the melodic tracks as text: equal texts are equal songs. */
export const fingerprint = (score: Score): string =>
  score.tracks.flatMap((t) => t.notes.filter((n) => !n.hit).slice(0, 40).map((n) => `${n.t.toFixed(2)}:${n.p.toFixed(1)}`)).join(' ');
