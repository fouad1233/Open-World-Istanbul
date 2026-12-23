/** Station sound: davul rolls, a clarinet shoots up, "hey!". Under links the darbuka keeps nine softly. */
import { MAKAMS, METERS, planSong, SongBuilder, usul, HANDS, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('dokuz-sekiz', { bpm: [124, 124], meters: { '9/8': 1 }, makams: { hicaz: 1 }, forms: ['I4'], tonic: [57, 57] });
  const song = new SongBuilder({ ...plan, meter: METERS['9/8'], makam: MAKAMS.hicaz, seconds });
  const s = song.plan.sections[0]!;
  const bar = song.step * 18;
  const bars = Math.max(1, Math.floor(seconds / bar) - 1);
  const hand = song.track('hand', { instrument: 'percussion', gain: -7, reverb: 0.2 });
  usul(song, hand, s, 'roman', HANDS.darbuka, 0.5, { to: bars });
  for (let k = 0; k < 16; k++) hand.notes.push({ t: k * 0.045, d: 0.05, p: 0, v: 0.3 + k * 0.045, hit: k % 3 ? 'stick' : 'davul' });
  const clarinet = song.track('clarinet', { instrument: 'clarinet', gain: -3, reverb: 0.3, echo: 0.3 });
  const lift = rng.pick([62, 64, 65]);
  clarinet.notes.push({ t: 0.75, d: 0.5, p: 69, v: 0.9, from: -12, glide: 0.45 });
  [70, 73, 74, 76, 77].forEach((p, i) => clarinet.notes.push({ t: 1.25 + i * 0.08, d: 0.08, p, v: 0.8, legato: i > 0 }));
  clarinet.notes.push({ t: 1.66, d: 0.9, p: 81, v: 1, legato: true, trill: 1.3 }, { t: bars * bar, d: 0.7, p: lift + 7, v: 0.9, from: 5, glide: 0.2 });
  const men = song.track('men', { instrument: 'unisonMen', gain: -5, reverb: 0.35 });
  for (const p of [52, 57]) men.notes.push({ t: bars * bar, d: 0.3, p, v: 0.95, from: -2, glide: 0.08, vowel: 'e' });
  hand.notes.push({ t: bars * bar, d: 0.5, p: 0, v: 1, hit: 'davul' }, { t: bars * bar, d: 1, p: 0, v: 0.6, hit: 'crash' });
  song.room = { seconds: 1.5, tone: 0.65 };
  song.echo = { seconds: 0.24, feedback: 0.3, tone: 3500 };
  return { ...song.finish(), kicks: [], tail: 2 };
}
