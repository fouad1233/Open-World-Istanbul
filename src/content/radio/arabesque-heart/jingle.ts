/** Station sound: a blow of the kettle drum, the violins sighing downwards, one long sob from the bağlama. */
import { MAKAMS, METERS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';
import { band } from './band.ts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('radyo-efkar', { bpm: [70, 70], meters: { '4/4': 1 }, makams: { kurdi: 1 }, forms: ['I4'], tonic: [52, 52] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam: MAKAMS.kurdi, seconds });
  const b = band(song);
  b.hand.notes.push({ t: 0.05, d: 2, p: 0, v: 1, hit: 'kettle' });
  for (const [i, p] of [76, 77, 76, 74, 72, 71, 69, 71, 69].entries()) {
    const t = 0.15 + i * 0.16 + (i > 5 ? 0.2 : 0);
    const d = i === 8 ? 2.2 : 0.2;
    b.violins.notes.push({ t, d, p: p - 12, v: 0.9, legato: i > 0 });
    b.cellos.notes.push({ t, d, p: p - 24, v: 0.8, legato: i > 0 });
  }
  b.saz.notes.push({ t: 2.3, d: 1.6, p: rng.pick([64, 69, 71]), v: 0.9, from: -2, glide: 0.25 });
  for (let t = 2.4; t < seconds - 0.6; t += 3.4) {
    for (const p of [40, 52, 59, 64, 67]) b.pad.notes.push({ t, d: 3.3, p, v: 0.55 });
    for (const [at, hit, v] of [[0, 'dum', 0.8], [0.43, 'tek', 0.5], [1.29, 'tek', 0.5], [1.71, 'dum', 0.7], [2.57, 'tek', 0.6]] as const) b.hand.notes.push({ t: t + at, d: 0.1, p: 0, v, hit });
  }
  song.room = { seconds: 2.8, tone: 0.45 };
  song.echo = { seconds: 0.43, feedback: 0.34, tone: 2200 };
  return { ...song.finish(), tail: 3, fadeOut: 0.8 };
}
