/** Station sound: two davul strokes, a falling bağlama lick and the open strings. */
import { MAKAMS, METERS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';
import { band } from './band.ts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('radyo-cesme', { bpm: [100, 100], meters: { '4/4': 1 }, makams: { huseyni: 1 }, forms: ['I4'], tonic: [57, 57] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam: MAKAMS.huseyni, seconds });
  const b = band(song);
  b.davul.notes.push({ t: 0.05, d: 0.5, p: 0, v: 1, hit: 'davul' }, { t: 0.35, d: 0.5, p: 0, v: 0.9, hit: 'davul' });
  for (const [i, p] of [69, 71, 69, 67, 66, 64, 62, 60, 62, 57].entries()) b.saz.notes.push({ t: 0.55 + i * 0.13, d: i === 9 ? 1.2 : 0.13, p, v: i % 3 ? 0.75 : 0.95 });
  for (let t = 1.85; t < seconds - 0.5; t += 0.3) {
    const v = rng.range(0.4, 0.65);
    for (const [k, p] of [45, 52, 57].entries()) b.drone.notes.push({ t: t + k * 0.008, d: 0.6, p, v });
    b.hand.notes.push({ t, d: 0.1, p: 0, v: v + 0.2, hit: 'spoon' });
  }
  song.room = { seconds: 1.6 };
  return { ...song.finish(), tail: 2.5, fadeOut: 0.8 };
}
