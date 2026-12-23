/** Station sound: a fuzzed bağlama lick with too much echo, answered by a davul. */
import { METERS, MAKAMS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';
import { band } from './band.ts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('radyo-bozkir', { bpm: [100, 100], meters: { '4/4': 1 }, makams: { huseyni: 1 }, forms: ['I4'], tonic: [57, 57] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam: MAKAMS.huseyni, seconds });
  const b = band(song);
  for (const [i, [p, d]] of ([[69, 0.15], [67, 0.15], [66, 0.15], [64, 0.3], [62, 0.15], [60, 0.15], [57, 1.4]] as const).entries()) {
    b.saz.notes.push({ t: 0.1 + i * 0.15 + (i > 3 ? 0.15 : 0), d, p, v: 0.95, legato: i % 3 === 1 });
  }
  const loop = Math.max(0, Math.floor((seconds - 3) / 1.2));
  for (let k = 0; k < loop; k++) {
    const t = 1.8 + k * 1.2;
    for (const [at, hit, v] of [[0, 'davul', 0.8], [0.45, 'stick', 0.5], [0.6, 'davul', 0.6], [0.9, 'stick', 0.6]] as const) b.hand.notes.push({ t: t + at, d: 0.1, p: 0, v, hit });
    b.organ.notes.push({ t, d: 1.15, p: 57, v: 0.5 }, { t, d: 1.15, p: 64, v: 0.5 });
  }
  const end = 1.8 + loop * 1.2;
  b.hand.notes.push({ t: end, d: 0.1, p: 0, v: 1, hit: 'davul' }, { t: end, d: 1, p: 0, v: rng.range(0.4, 0.6), hit: 'crash' });
  b.saz.notes.push({ t: end, d: 1.6, p: 57, v: 0.9 }, { t: end + 0.01, d: 1.6, p: 45, v: 0.8 });
  return { ...song.finish(), tail: 2.5 };
}
