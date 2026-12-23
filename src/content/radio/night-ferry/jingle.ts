/** Station sound: three bell tones over the water, a ferry horn in the same key, one held piano chord. */
import { METERS, MAKAMS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('gece-vapuru', { bpm: [60, 60], meters: { '4/4': 1 }, makams: { nihavent: 1 }, forms: ['I2'], tonic: [57, 57] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam: MAKAMS.nihavent, seconds });
  song.track('sea', { instrument: 'sea', gain: -11 }).notes.push({ t: 0, d: seconds, p: 0, v: 1 });
  const bells = song.track('bells', { instrument: 'vibraphone', gain: -4, reverb: 0.6, echo: 0.3 });
  for (const [i, p] of [76, 72, 81].entries()) bells.notes.push({ t: 0.15 + i * 0.42, d: 2, p, v: 0.75 });
  const keys = song.track('keys', { instrument: 'rhodes', gain: -5, reverb: 0.4, inserts: [{ type: 'ensemble', rate: 0.7, depth: 2, tremolo: 0.3 }] });
  for (let t = 1.2; t < seconds; t += 3.4) for (const [k, p] of rng.pick([[45, 60, 64, 67, 71], [41, 60, 64, 67, 69]]).entries()) keys.notes.push({ t: t + k * 0.04, d: 3.2, p, v: 0.65 });
  const horn = song.track('horn', { instrument: 'horn', gain: -13, pan: -0.4, reverb: 1.2, inserts: [{ type: 'lowpass', hz: 800 }] });
  horn.notes.push({ t: 1.6, d: 1.8, p: 45, v: 0.8 });
  song.room = { seconds: 3, tone: 0.4 };
  song.echo = { seconds: 0.42, feedback: 0.4, tone: 2000 };
  return { ...song.finish(), tail: 3, fadeOut: 0.8 };
}
