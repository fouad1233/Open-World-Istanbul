/** Station sound: three time pips, a brass fanfare on a fourth and a fifth; under links the newsroom ticks. */
import { MAKAMS, METERS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('haber-34', { bpm: [104, 104], meters: { '4/4': 1 }, makams: { mahur: 1 }, forms: ['I3'], tonic: [57, 57] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam: MAKAMS.mahur, seconds });
  const pips = song.track('pips', { instrument: 'organ', gain: -8, reverb: 0.1 });
  for (const i of [0, 1, 2]) pips.notes.push({ t: i * 0.3, d: i === 2 ? 0.45 : 0.1, p: i === 2 ? 93 : 81, v: 0.8 });
  const brass = song.track('brass', { instrument: 'brass', gain: -6, reverb: 0.35 });
  const top = rng.pick([73, 76]);
  for (const [t, d, ps] of [[1.25, 0.2, [57, 64, 69]], [1.55, 0.14, [57, 64, 69]], [1.75, 0.9, [62, 69, top]]] as const) for (const p of ps) brass.notes.push({ t, d, p, v: 0.9 });
  const bells = song.track('bells', { instrument: 'bells', gain: -9, reverb: 0.4 });
  bells.notes.push({ t: 1.75, d: 2, p: 81, v: 0.7 });
  const drum = song.track('drum', { instrument: 'percussion', gain: -7, reverb: 0.4 });
  drum.notes.push({ t: 1.75, d: 1, p: 0, v: 0.9, hit: 'kettle' });
  const tick = song.track('tick', { instrument: 'marimba', gain: -8, reverb: 0.2 });
  for (let k = 0; 2.7 + k * 0.288 < seconds; k++) tick.notes.push({ t: 2.7 + k * 0.288, d: 0.15, p: [69, 76, 74, 76][k % 4]!, v: 0.5 });
  song.room = { seconds: 1.6, tone: 0.6 };
  return { ...song.finish(), kicks: [], tail: 2 };
}
