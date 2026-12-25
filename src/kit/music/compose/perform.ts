/** Turns written tones into played notes: makam intonation, slides, trills, grace notes, plectrum work, breath. */
import type { Rng } from '@contracts';
import { degreePitch, type Makam } from '../theory/makam.ts';
import type { Note, Vowel } from '../instruments/types.ts';
import type { Tone } from './melody.ts';
import type { Section, SongBuilder, Track } from './song.ts';

export type Manner = 'plain' | 'baglama' | 'oud' | 'kanun' | 'wind' | 'clarinet' | 'bow' | 'section' | 'voice' | 'guitar' | 'synth' | 'chop' | 'wail' | 'tambur';

export interface PerformOptions {
  manner: Manner;
  /** Added to every degree's pitch, in semitones. */
  transpose?: number;
  /** Equal temperament, to agree with chords on keyboards. */
  tempered?: boolean;
  /** 0..1 */
  loud?: number;
  /** 0..1: how many ornaments. */
  ornament?: number;
  /** Seconds of human timing error. */
  loose?: number;
  /** Seconds behind (+) or before (-) the beat. */
  lag?: number;
  /** Notes with the vowels of one sung line. */
  vowels?: readonly Vowel[];
}

interface Style {
  /** Share of a note's length that sounds. */
  hold: number;
  /** Chance that a neighbouring step is bound to the note before. */
  bind: number;
  grace: number;
  trill: number;
  /** Tremolo with the plectrum on notes longer than this many sixteenths. */
  tremolo?: number;
  slide: number;
}

const STYLES: Record<Manner, Style> = {
  plain: { hold: 0.92, bind: 0, grace: 0, trill: 0, slide: 0 },
  baglama: { hold: 1, bind: 0.3, grace: 0.24, trill: 0.1, tremolo: 5, slide: 0.12 },
  oud: { hold: 1, bind: 0.18, grace: 0.2, trill: 0.06, tremolo: 6, slide: 0.25 },
  kanun: { hold: 1, bind: 0, grace: 0.3, trill: 0, tremolo: 5, slide: 0 },
  wind: { hold: 1, bind: 0.72, grace: 0.2, trill: 0.1, slide: 0.3 },
  clarinet: { hold: 1, bind: 0.62, grace: 0.26, trill: 0.16, slide: 0.4 },
  bow: { hold: 1, bind: 0.6, grace: 0.22, trill: 0.12, slide: 0.35 },
  section: { hold: 0.97, bind: 0.5, grace: 0.12, trill: 0.06, slide: 0.3 },
  voice: { hold: 0.98, bind: 0.45, grace: 0.16, trill: 0, slide: 0.35 },
  guitar: { hold: 0.98, bind: 0.3, grace: 0.12, trill: 0.03, slide: 0.35 },
  synth: { hold: 0.9, bind: 0.4, grace: 0.05, trill: 0, slide: 0.2 },
  chop: { hold: 0.7, bind: 0.1, grace: 0, trill: 0, slide: 0.2 },
  // A sobbing singer: everything is bound, slid into and turned.
  wail: { hold: 1, bind: 0.6, grace: 0.3, trill: 0.1, slide: 0.55 },
  tambur: { hold: 1, bind: 0.28, grace: 0.24, trill: 0.05, slide: 0.45 },
};

const SUNG: readonly Vowel[] = ['a', 'e', 'a', 'i', 'o', 'a', 'ı', 'e', 'u', 'a', 'ü', 'ö'];

export function perform(song: SongBuilder, track: Track, section: Section, tones: readonly Tone[], o: PerformOptions): void {
  const st = STYLES[o.manner];
  const rng = song.dice(`perform:${track.instrument}:${section.kind}:${section.turn}:${o.manner}`);
  const makam: Makam = song.plan.makam;
  const base = song.key(section) + (o.transpose ?? 0);
  const pitch = (deg: number): number => base + degreePitch(makam, deg, o.tempered);
  const loose = o.loose ?? 0.008;
  const amount = o.ornament ?? 1;
  let last: { end: number; deg: number } | null = null;
  // One line, one set of vowels: the chorus sings the same "words" every time.
  const vowels = o.vowels ?? shuffle(song.dice(`vowels:${section.kind}`), SUNG);
  for (const [i, t] of tones.entries()) {
    const p = pitch(t.deg);
    const start = Math.max(0, song.time(section, t.s) + (o.lag ?? 0) + (rng.next() - 0.5) * 2 * loose);
    const end = song.time(section, t.s + t.len * st.hold);
    const d = Math.max(0.05, end - start);
    const v = Math.min(1, t.v * (o.loud ?? 1) * (0.94 + 0.12 * rng.next()));
    const touching = last !== null && start - last.end < song.step * 1.2;
    const near = last !== null && Math.abs(t.deg - last.deg) <= 2 && t.deg !== last.deg;
    const note: Note = { t: start, d, p, v };
    if (o.manner === 'voice' || o.manner === 'chop' || o.manner === 'wail') note.vowel = vowels[i % vowels.length];
    if (touching && near && rng.chance(st.bind)) note.legato = true;
    else if (last && rng.chance(st.slide * amount * 0.6) && t.len >= 2) {
      note.from = pitch(t.deg - 1) - p;
      note.glide = 0.09;
    }
    if (st.tremolo && t.len >= st.tremolo && rng.chance(0.75)) {
      tremolo(track, note, song.step, rng);
    } else if (t.len >= 3 && rng.chance(st.trill * amount)) {
      note.trill = pitch(t.deg + 1) - p;
      track.notes.push(note);
    } else if (t.len >= 2 && rng.chance(st.grace * amount)) {
      // Çarpma: a quick upper neighbour, then the tone itself bound to it.
      const g = Math.min(0.055, song.step * 0.45);
      track.notes.push({ ...note, d: g, p: pitch(t.deg + 1), v: v * 0.9 }, { ...note, t: start + g, d: d - g, legato: true, from: undefined, glide: 0.02 });
    } else track.notes.push(note);
    if (o.manner === 'voice' && t.len >= 7) melisma(track, song, t, pitch, end, v);
    if (o.manner === 'wail' && t.len >= 5) melisma(track, song, t, pitch, end, v, [2, 1, 0, -1, 0]);
    last = { end, deg: t.deg };
  }
}

/** Repeated plectrum strokes that swell: how a plucked string holds a tone. */
function tremolo(track: Track, note: Note, step: number, rng: Rng): void {
  const pace = step > 0.13 ? step / 2 : step;
  const n = Math.max(1, Math.floor(note.d / pace));
  for (let k = 0; k < n; k++) {
    const swell = k === 0 ? 1 : 0.5 + (0.35 * k) / n;
    track.notes.push({ ...note, t: note.t + k * pace, d: k === n - 1 ? note.d - k * pace : pace, v: note.v * swell * (k % 2 ? 0.86 : 1) * (0.95 + 0.1 * rng.next()), from: k ? undefined : note.from });
  }
}

/** The turn with which a singer leaves a long tone. */
function melisma(track: Track, song: SongBuilder, t: Tone, pitch: (d: number) => number, end: number, v: number, turn: readonly number[] = [1, 0, -1]): void {
  const main = track.notes[track.notes.length - 1]!;
  const g = song.step * 0.75;
  const at = end - g * turn.length;
  if (at - main.t < 0.35) return;
  main.d = at - main.t;
  for (const [k, d] of turn.entries()) track.notes.push({ t: at + k * g, d: g, p: pitch(t.deg + d), v: v * 0.85, legato: true, vowel: main.vowel, glide: 0.04 });
}

function shuffle<T>(rng: Rng, list: readonly T[]): T[] {
  return list.map((x) => [rng.next(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
}
