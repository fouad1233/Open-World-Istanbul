/** Station sound: a gust of kemençe in fourths, two davul blows and a "hey!". */
import { MAKAMS, METERS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';
import { band, shout } from './band.ts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('firtina-fm', { bpm: [240, 240], meters: { '7/8b': 1 }, makams: { huseyni: 1 }, forms: ['I8'], tonic: [62, 62] });
  const song = new SongBuilder({ ...plan, meter: METERS['7/8b'], makam: MAKAMS.huseyni, seconds });
  const b = band(song);
  const run = [62, 64, 65, 67, 69, 67, 65, 64, 62, 64, 65, 64, 62, 62];
  const put = (t: number, p: number, d: number, v: number) => {
    b.kemence.notes.push({ t, d, p, v });
    b.second.notes.push({ t: t + 0.006, d, p: p - 5, v: v * 0.9 });
  };
  for (const [i, p] of run.entries()) put(0.1 + i * 0.115, p + 5, 0.11, i % 3 ? 0.75 : 0.95);
  for (let i = 0; i * 0.125 + 1.8 < seconds - 0.6; i++) put(1.8 + i * 0.125, rng.pick([62, 64, 65, 67]), 0.11, i % 7 === 0 || i % 7 === 2 ? 0.9 : 0.65);
  for (let t = 1.8; t < seconds - 0.6; t += 0.875) for (const [at, v] of [[0, 1], [0.25, 0.7], [0.5, 0.85]] as const) b.davul.notes.push({ t: t + at, d: 0.1, p: 0, v, hit: at === 0 ? 'davul' : 'stick' });
  shout(song, b, plan.sections[0]!, 26);
  song.room = { seconds: 1.3, tone: 0.5 };
  return { ...song.finish(), tail: 2, fadeOut: 0.6 };
}
