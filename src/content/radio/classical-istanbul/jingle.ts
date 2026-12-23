/** Station sound: a sweep over the kanun, two kudüm strokes and a falling phrase of the ney. */
import { degreePitch, MAKAMS, METERS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';
import { band } from './band.ts';

export function jingle(rng: Rng, seconds: number): Score {
  const makam = MAKAMS.rast;
  const plan = planSong('radyo-dersaadet', { bpm: [60, 60], meters: { '4/4': 1 }, makams: { rast: 1 }, forms: ['I4'], tonic: [55, 55] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam, seconds });
  const b = band(song);
  const at = (deg: number): number => 55 + degreePitch(makam, deg);
  for (let d = 0; d < 15; d++) b.kanun.notes.push({ t: 0.1 + d * 0.055, d: 1.5, p: at(d), v: 0.5 + d * 0.025 });
  b.kudum.notes.push({ t: 1, d: 1, p: 0, v: 1, hit: 'kudumDum' }, { t: 1.5, d: 1, p: 0, v: 0.7, hit: 'kudumTek' });
  for (const [i, d] of [11, 12, 11, 10, 9, 8, 7].entries()) b.ney.notes.push({ t: 1.1 + i * 0.36, d: i === 6 ? 2.4 : 0.4, p: at(d), v: 0.8, legato: i > 0 });
  for (let t = 3.4; t < seconds - 0.5; t += 2.4) b.tambur.notes.push({ t, d: 2.3, p: at(rng.pick([0, 4, -3])), v: 0.7 });
  song.room = { seconds: 3.2, tone: 0.4 };
  return { ...song.finish(), tail: 3, fadeOut: 0.8 };
}
