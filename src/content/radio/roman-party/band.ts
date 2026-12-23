/** The wedding band's hands: clapping guests, the clarinet's runs, the men who shout when it gets good. */
import { drums, type Section, type SongBuilder, type Track, type Tone } from '@kit/music/index.ts';

/** "Hey!" on the last beat before something starts. */
export function shout(song: SongBuilder, track: Track, s: Section, step: number): void {
  const t = song.time(s, step);
  for (const [i, p] of [song.plan.tonic - 5, song.plan.tonic].entries()) track.notes.push({ t: Math.max(0, t + i * 0.012), d: 0.22, p, v: 0.9, from: -2, glide: 0.08, vowel: 'e' });
}

/** Guests: claps on the beats, jingles between; `loud` follows the excitement. */
export function guests(song: SongBuilder, track: Track, s: Section, claps: string, loud: number): void {
  drums(song, track, s, { clap: claps, tambourine: 'o.x.o.x.o.x.o.x.o.' }, { loud, loose: 0.012 });
}

/** Repeats a four-bar tune through a section. */
export const every4 = (s: Section, steps: number, tune: readonly Tone[], put: (tones: Tone[], round: number) => void): void => {
  for (let b = 0; b + 4 <= s.bars; b += 4) put(tune.map((t) => ({ ...t, s: t.s + b * steps })), b / 4);
};
