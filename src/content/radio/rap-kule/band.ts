/** What the three beat makers share: the looped "sample", the hats, the 808 and the voice that flows. */
import { composeTheme, degreePitch, perform, type Note, type Section, type SongBuilder, type Tone, type Track, type Vowel } from '@kit/music/index.ts';

/** A two-bar phrase over a drone, as one would cut it out of an old record. */
export function cutSample(song: SongBuilder, centre: number, density = 0.55): Tone[] {
  return composeTheme(song.dice('sample'), { meter: song.plan.meter, makam: song.plan.makam, bars: 2, chord: () => [0, 'pow'], density, centre, range: 6, pattern: 'a b', breath: 0.15, syncopation: 0.35 });
}

/** Plays the phrase over and over; every fourth time `chopped` repeats its first half bar like a stuttering pad. */
export function loopSample(song: SongBuilder, track: Track, s: Section, tune: readonly Tone[], o: { manner: 'baglama' | 'plain' | 'oud'; chopped?: boolean; loud?: number }): void {
  const bar = song.plan.meter.steps;
  for (let b = 0; b + 2 <= s.bars; b += 2) {
    const stutter = o.chopped && b % 8 === 6;
    const head = tune.filter((t) => t.s < 8);
    const tones = stutter ? [0, 8, 16, 24].flatMap((shift) => head.map((t) => ({ ...t, s: t.s + shift, len: Math.min(t.len, 8 - t.s) }))) : tune;
    perform(song, track, s, tones.map((t) => ({ ...t, s: t.s + b * bar })), { manner: o.manner, ornament: stutter ? 0 : 0.6, loud: o.loud, loose: 0.002 });
  }
}

/** Eighths that break into sixteenths, thirty-seconds or triplets at the end of a beat. */
export function trapHats(song: SongBuilder, track: Track, s: Section, busy: number): void {
  const rng = song.dice(`hats:${s.bar}`);
  for (let step = 0; step < s.bars * 16; step += 4) {
    const kind = rng.chance(busy) ? rng.pick([2, 3, 4, 6]) : 0;
    const hits = kind === 0 ? [0, 2] : Array.from({ length: kind }, (_, i) => (i * 4) / kind);
    for (const [i, h] of hits.entries()) track.notes.push({ t: song.time(s, step + h), d: 0.05, p: 0, v: (i === 0 ? 0.9 : 0.5 + 0.06 * i) * 0.9, hit: 'hat' });
  }
}

/**
 * The 808 follows the kick pattern: each hit holds until the next one. `slides` of the notes glide in from the note
 * before or an octave above.
 */
export function slide808(song: SongBuilder, track: Track, s: Section, kicks: string, low: number, slides: number): void {
  const { plan } = song;
  const rng = song.dice(`808:${s.kind}:${s.turn}`);
  const degrees = song.dice('808line').pick([[0, 0, 0, 1], [0, 0, 5, 6], [0, 3, 1, 0], [0, 0, -2, -1]]);
  const onsets = [...kicks.replace(/\|/g, '')].flatMap((c, i) => (c === '.' ? [] : [i]));
  const span = kicks.replace(/\|/g, '').length;
  let before = 0;
  for (let at = 0; at < s.bars * 16; at += span) {
    for (const [i, onset] of onsets.entries()) {
      if (at + onset >= s.bars * 16) break;
      const degree = degrees[(Math.floor((at + onset) / 16) + (at % 32 ? 0 : 0)) % degrees.length]!;
      const p = low + ((((plan.tonic + s.lift + degreePitch(plan.makam, degree, true) - low) % 12) + 12) % 12);
      const len = (onsets[i + 1] ?? span) - onset;
      const note: Note = { t: song.time(s, at + onset), d: song.step * len * 0.95, p, v: 0.85 };
      if (rng.chance(slides)) Object.assign(note, { from: before && before !== p ? before - p : rng.pick([12, 7, -5]), glide: 0.14 });
      track.notes.push(note);
      before = p;
    }
  }
}

const VOWELS: readonly Vowel[] = ['a', 'e', 'i', 'o', 'u', 'ı', 'ö', 'ü'];

/** A rapper without words: syllables on sixteenths around one pitch, each line falling at its end. */
export function flow(song: SongBuilder, track: Track, s: Section, o: { low: number; every?: number; density?: number; lag?: number }): void {
  const rng = song.dice(`flow:${s.kind}:${s.turn}`);
  const { plan } = song;
  const every = o.every ?? 1;
  const bars = [0, 1].map(() => Array.from({ length: 16 }, (_, i) => i % every === 0 && rng.chance(i % 4 === 0 ? 0.95 : (o.density ?? 0.65))));
  for (let bar = 0; bar < s.bars; bar++) {
    // Couplets: the second bar answers with its own rhythm, the eighth bar takes a breath.
    for (const [i, on] of bars[bar % 2]!.entries()) {
      if (!on || i === 8 || (bar % 2 && i > 12) || (bar % 8 === 7 && i > 8)) continue;
      const degree = bar % 2 && i >= 10 ? -1 : rng.chance(0.18) ? 2 : 0;
      track.notes.push({ t: song.time(s, bar * 16 + i) + (o.lag ?? 0.008), d: song.step * every * 0.62, p: o.low + ((plan.tonic + s.lift) % 12) + degreePitch(plan.makam, degree, true), v: i % 4 === 0 ? 0.85 : 0.6, vowel: rng.pick(VOWELS) });
    }
  }
}
