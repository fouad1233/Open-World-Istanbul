/** Drill: stumbling hats in three-three-two, a late snare in every second bar, the 808 always sliding, a cold piano. */
import { composeTheme, drums, perform, type SongStyle } from '@kit/music/index.ts';
import { flow, slide808 } from './band.ts';

export const drill: SongStyle = {
  id: 'drill',
  weight: 0.6,
  plan: { bpm: [140, 146], meters: { '4/4': 1 }, makams: { kurdi: 2, hicaz: 2, saba: 1 }, tonic: [53, 58], forms: ['I8 V16 C8 V16 C8 O8', 'I4 C8 V16 C8 B8 C8 O4'] },
  arrange(song) {
    const { plan } = song;
    const kit = song.track('kit', { instrument: 'drums', gain: -6 });
    const hats = song.track('hats', { instrument: 'drums', gain: -9, pan: -0.2 });
    const sub = song.track('808', { instrument: 'bass808', gain: -6.5 });
    const piano = song.track('piano', { instrument: 'piano', gain: -5, reverb: 0.4, echo: 0.2 });
    const dark = song.track('strings', { instrument: 'stringPad', gain: -13, reverb: 0.5 });
    const saz = song.track('saz', { instrument: 'oud', gain: -7, pan: 0.25, reverb: 0.3 });
    const mc = song.track('mc', { instrument: 'chop', gain: -8, reverb: 0.12, inserts: [{ type: 'highpass', hz: 180 }] });

    const tune = composeTheme(song.dice('piano'), { meter: plan.meter, makam: plan.makam, bars: 4, chord: () => [0, 'pow'], density: 0.34, centre: 8, range: 7, breath: 0.2 });
    const kicks = song.dice('kick').pick(['X.....x...x.....|...x......x..x..', 'X..x......x.....|.x....x.....x...']);
    for (const s of plan.sections) {
      const beat = s.kind === 'verse' || s.kind === 'chorus';
      perform(song, piano, s, tune, { manner: 'plain', loud: s.kind === 'verse' ? 0.65 : 0.9 });
      for (let bar = 0; bar < s.bars; bar += 4) for (const p of [0, 7]) dark.notes.push({ t: song.time(s, bar * 16), d: song.step * 62, p: plan.tonic - 12 + p, v: 0.6 });
      if (beat) {
        drums(song, kit, s, { kick: kicks, snare: '........X.......|............X...', rim: '...........x....|.......x........' }, { loose: 0.001 });
        drums(song, hats, s, { hat: 'x..x..x.x..x..xo' }, { loose: 0.001 });
        slide808(song, sub, s, kicks, 29, 0.55);
      }
      if (s.kind === 'chorus') perform(song, saz, s, tune.map((t) => ({ ...t, deg: t.deg - 7 })), { manner: 'oud', tempered: true });
      if (s.kind === 'verse') flow(song, mc, s, { low: 48, density: 0.55 });
    }
    song.room = { seconds: 2.4, tone: 0.45 };
    song.echo = { seconds: song.step * 6, feedback: 0.3, tone: 2200 };
    return song.finish();
  },
};
