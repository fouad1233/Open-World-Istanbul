/** Trap: half-time clap, long 808s that slide, hats that rattle, a bağlama loop. */
import { drums, perform, composeTheme, type SongStyle } from '@kit/music/index.ts';
import { cutSample, flow, loopSample, slide808, trapHats } from './band.ts';

export const trap: SongStyle = {
  id: 'trap',
  weight: 1,
  plan: { bpm: [134, 146], meters: { '4/4': 1 }, makams: { hicaz: 3, kurdi: 3, ussak: 1 }, tonic: [55, 60], forms: ['I4 V16 C8 V16 C8 B8 C8 O4', 'I8 C8 V16 C8 K4 V8 C8 O4'] },
  arrange(song) {
    const { plan } = song;
    const kit = song.track('kit', { instrument: 'drums', gain: -5, reverb: 0.05 });
    const clap = song.track('clap', { instrument: 'drums', gain: -6, reverb: 0.22 });
    const hats = song.track('hats', { instrument: 'drums', gain: -9, pan: 0.2 });
    const sub = song.track('808', { instrument: 'bass808', gain: -6.5 });
    const saz = song.track('sample', { instrument: 'baglama', gain: -4, pan: -0.15, reverb: 0.25, echo: 0.18, inserts: [{ type: 'highpass', hz: 260 }, { type: 'lowpass', hz: 4200 }] });
    const bell = song.track('bell', { instrument: 'santur', gain: -11, pan: 0.35, reverb: 0.35, echo: 0.25 });
    const mc = song.track('mc', { instrument: 'chop', gain: -8, reverb: 0.1, inserts: [{ type: 'highpass', hz: 180 }, { type: 'peak', hz: 2200, q: 0.9, db: 3 }] });
    const hook = song.track('hook', { instrument: 'singer', gain: -6, reverb: 0.3, echo: 0.35 });
    const horn = song.track('horn', { instrument: 'airhorn', gain: -12, reverb: 0.2 });

    const tune = cutSample(song, 6);
    const kicks = song.dice('kick').pick(['X......x..x.....|..x...x...x.....', 'X.........x..x..|X.x.......x.....', 'X..x......x.....|.......x..x...x.']);
    const sung = composeTheme(song.dice('hook'), { meter: plan.meter, makam: plan.makam, bars: 4, chord: () => [0, 'pow'], density: 0.3, centre: 4, range: 5, breath: 0.3 });

    for (const s of plan.sections) {
      const beat = s.kind === 'verse' || s.kind === 'chorus';
      loopSample(song, saz, s, tune, { manner: 'baglama', chopped: s.kind !== 'intro', loud: s.kind === 'verse' ? 0.7 : 0.95 });
      if (beat) {
        drums(song, kit, s, { kick: kicks }, { loose: 0.001 });
        drums(song, clap, s, { clap: '........X.......', snare: '........x.......' }, { loose: 0.001 });
        trapHats(song, hats, s, s.kind === 'chorus' ? 0.22 : 0.3);
        slide808(song, sub, s, kicks, 29, 0.18);
      } else if (s.kind !== 'outro') trapHats(song, hats, s, 0.05);
      if (s.kind === 'verse') flow(song, mc, s, { low: 48, density: 0.68 });
      if (s.kind === 'chorus') {
        perform(song, hook, s, sung, { manner: 'synth', tempered: true });
        perform(song, bell, s, sung.map((t) => ({ ...t, deg: t.deg + 7 })), { manner: 'plain', tempered: true, loud: 0.7 });
        if (s.turn === 0) for (const [i, at] of [0, 3, 6].entries()) horn.notes.push({ t: song.time(s, at), d: i === 2 ? 0.5 : 0.1, p: 70, v: 0.85 });
      }
      if (s.kind === 'bridge') flow(song, mc, s, { low: 48, every: 2, density: 0.8 });
    }
    song.room = { seconds: 1.4, tone: 0.55 };
    song.echo = { seconds: song.step * 6, feedback: 0.32, tone: 2800 };
    return song.finish();
  },
};
