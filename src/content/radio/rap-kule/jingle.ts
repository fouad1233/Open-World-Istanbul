/** Station sound: air horn three times, a falling 808, scratched-up shouts. Under links a slow beat keeps nodding. */
import { drums, MAKAMS, METERS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('kule', { bpm: [90, 90], meters: { '4/4': 1 }, makams: { hicaz: 1 }, forms: ['I3'], tonic: [55, 55] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam: MAKAMS.hicaz, seconds });
  const s = song.plan.sections[0]!;
  const bars = Math.max(1, Math.floor(seconds / (240 / 90)));
  const kit = song.track('kit', { instrument: 'drums', gain: -8 });
  drums(song, kit, s, { kickDeep: 'X.........x.....', snap: '....x.......x...', hat: '..o...o...o...o.' }, { from: 0, to: bars, loud: 0.8 });
  const horn = song.track('horn', { instrument: 'airhorn', gain: -7, reverb: 0.25, echo: 0.2 });
  for (const [i, t] of [0, 0.16, 0.32].entries()) horn.notes.push({ t, d: i === 2 ? 0.55 : 0.09, p: 70, v: 0.9 });
  const sub = song.track('808', { instrument: 'bass808', gain: -5 });
  sub.notes.push({ t: 0.9, d: 1.2, p: 31, v: 0.95, from: 12, glide: 0.5 });
  const shout = song.track('shout', { instrument: 'chop', gain: -6, reverb: 0.3, echo: 0.4 });
  for (let k = 0; k < 3; k++) shout.notes.push({ t: 1 + k * 0.11, d: 0.09, p: 55 + (k % 2) * 5, v: 0.9, vowel: 'e' });
  shout.notes.push({ t: 1.4, d: 0.35, p: 55, v: 0.95, vowel: rng.pick(['a', 'o'] as const) });
  song.room = { seconds: 1.4, tone: 0.6 };
  song.echo = { seconds: 0.25, feedback: 0.4, tone: 3000 };
  return { ...song.finish(), kicks: [], tail: 2 };
}
