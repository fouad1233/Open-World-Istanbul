/** Station sound: finger snaps, a walking bass down the cellar stairs, a soft piano chord and a saxophone sigh. */
import { drums, MAKAMS, METERS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('galata-caz', { bpm: [112, 112], meters: { '4/4': 1 }, makams: { nihavent: 1 }, forms: ['I2'], tonic: [55, 55] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam: MAKAMS.nihavent, seconds });
  const s = song.plan.sections[0]!;
  const beat = 60 / 112;
  const bars = Math.max(1, Math.floor(seconds / (beat * 4)));
  const kit = song.track('kit', { instrument: 'drums', gain: -9, reverb: 0.3 });
  drums(song, kit, s, { snap: '....x.......x...', brush: 'o...o...o...o...' }, { from: 0, to: bars });
  const low = song.track('bass', { instrument: 'uprightBass', gain: -4 });
  for (let k = 0; k < bars * 4; k++) low.notes.push({ t: k * beat, d: beat * 0.9, p: [43, 41, 39, 38][k % 4]!, v: 0.7 });
  const piano = song.track('piano', { instrument: 'piano', gain: -6, reverb: 0.4 });
  for (const [i, p] of [58, 62, 65, 69].entries()) piano.notes.push({ t: beat * 1.66 + i * 0.03, d: 2.5, p, v: 0.6 });
  const sax = song.track('sax', { instrument: 'tenorSax', gain: -4, reverb: 0.45 });
  const top = rng.pick([74, 72, 70]);
  sax.notes.push({ t: 0, d: beat * 0.66, p: 62, v: 0.6 }, { t: beat * 0.66, d: beat * 0.34, p: 66, v: 0.7, legato: true }, { t: beat, d: beat * 2.4, p: top, v: 0.8, from: -2, glide: 0.2 });
  song.room = { seconds: 1.8, tone: 0.4 };
  return { ...song.finish(), kicks: [], tail: 2.5 };
}
