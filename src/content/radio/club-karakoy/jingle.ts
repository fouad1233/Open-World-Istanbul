/** Station sound: a muffled kick behind the door, the door opens (riser), one minor stab. Under links the kick goes on. */
import { MAKAMS, METERS, planSong, SongBuilder, type Score } from '@kit/music/index.ts';
import type { Rng } from '@contracts';

export function jingle(rng: Rng, seconds: number): Score {
  const plan = planSong('bodrum-kat', { bpm: [128, 128], meters: { '4/4': 1 }, makams: { kurdi: 1 }, forms: ['I3'], tonic: [53, 53] });
  const song = new SongBuilder({ ...plan, meter: METERS['4/4'], makam: MAKAMS.kurdi, seconds });
  const beat = 60 / 128;
  const beats = Math.max(4, Math.floor(seconds / beat) - 1);
  // Through the wall: everything above the thump is filtered away.
  const wall = song.track('wall', { instrument: 'drums', gain: -5, inserts: [{ type: 'lowpass', hz: 220 }] });
  for (let k = 0; k < beats; k++) wall.notes.push({ t: k * beat, d: 0.1, p: 0, v: 0.9, hit: 'kickDeep' });
  const open = beats * beat;
  const fx = song.track('fx', { instrument: 'drums', gain: -10, reverb: 0.4 });
  fx.notes.push({ t: Math.max(0, open - 2.7), d: 2.7, p: 0, v: 0.8, hit: 'riser' }, { t: open, d: 1, p: 0, v: 0.8, hit: 'crash' }, { t: open, d: 1, p: 0, v: 0.9, hit: 'boom' });
  const stab = song.track('stab', { instrument: 'synthStab', gain: -6, reverb: 0.45, echo: 0.5 });
  for (const p of [53, 60, 65, 68]) stab.notes.push({ t: open, d: 0.4, p, v: 0.9 });
  const vox = song.track('vox', { instrument: 'chop', gain: -8, reverb: 0.35, echo: 0.5 });
  vox.notes.push({ t: 0.1, d: 0.2, p: 65, v: 0.8, vowel: rng.pick(['o', 'u'] as const) }, { t: 0.1 + beat * 0.75, d: 0.3, p: 60, v: 0.75, vowel: 'a' });
  song.room = { seconds: 2, tone: 0.5 };
  song.echo = { seconds: beat * 0.75, feedback: 0.45, tone: 2500 };
  return { ...song.finish(), kicks: [], tail: 2 };
}
