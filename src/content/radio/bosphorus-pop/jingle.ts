/** Station sound: four synth notes, a darbuka roll and a boom; under links the beat keeps ticking. */
import { drums, METERS, MAKAMS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('simit-fm', { bpm: [120, 120], meters: { '4/4': 1 }, makams: { hicaz: 1 }, forms: ['I3'], tonic: [57, 57] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam: MAKAMS.hicaz, seconds });
  const s = song.plan.sections[0]!;
  const bars = Math.max(1, Math.floor(seconds / 2) - 1);
  const kit = song.track('kit', { instrument: 'drums', gain: -5, reverb: 0.1 });
  drums(song, kit, s, { kick: 'X...x...X...x...', clap: '....x.......x...', hat: '..x...x...x...x.', shaker: 'o.o.o.o.o.o.o.o.' }, { from: 0, to: bars, loud: 0.8 });
  const logo = song.track('logo', { instrument: 'synthStab', gain: -5, reverb: 0.35, echo: 0.3 });
  const last = bars * 2;
  for (const [i, p] of [69, 73, 70, 76].entries()) {
    logo.notes.push({ t: i * 0.25, d: 0.22, p, v: 0.9 }, { t: last + i * 0.125, d: i === 3 ? 1.2 : 0.12, p, v: 0.95 });
  }
  const pad = song.track('pad', { instrument: 'warmPad', gain: -8, reverb: 0.4 });
  for (const p of [57, 61, 64]) pad.notes.push({ t: 0, d: last, p, v: 0.7 });
  const chop = song.track('chop', { instrument: 'chop', gain: -6, reverb: 0.3, echo: 0.4 });
  for (const [i, v] of (['i', 'i'] as const).entries()) chop.notes.push({ t: last + 0.5 + i * 0.25, d: 0.18, p: 69 + i * 4, v: 0.9, vowel: v });
  const hand = song.track('hand', { instrument: 'percussion', gain: -5, reverb: 0.15 });
  for (let k = 0; k < 8; k++) hand.notes.push({ t: last - 0.5 + k / 16, d: 0.1, p: 0, v: 0.4 + k * 0.06, hit: k % 2 ? 'ka' : 'tek' });
  hand.notes.push({ t: last, d: 0.1, p: 0, v: 1, hit: 'dum' }, { t: last, d: 1, p: 0, v: rng.range(0.6, 0.8), hit: 'crash' });
  song.room = { seconds: 1.6, tone: 0.7 };
  song.echo = { seconds: 0.375, feedback: 0.45, tone: 4000 };
  return { ...song.finish(), kicks: [], tail: 2 };
}
