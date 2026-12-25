/** Melodic house for the roof at sunrise: a dotted arpeggio with echo, long pads, a ney in makam and a soft darbuka. */
import { arpeggio, bass, chords, composeTheme, drums, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';

export const rooftop: SongStyle = {
  id: 'rooftop',
  weight: 0.6,
  plan: {
    bpm: [121, 125], meters: { '4/4': 1 }, makams: { hicaz: 3, ussak: 2, huseyni: 2 }, tonic: [54, 58],
    forms: ['I8 V16 C16 K8 S8 C16 O8', 'I8 N8 V8 C16 B8 C16 O8'],
  },
  arrange(song) {
    const { plan } = song;
    const kit = song.track('kit', { instrument: 'drums', gain: -7 });
    const tops = song.track('tops', { instrument: 'drums', gain: -11, pan: 0.2, reverb: 0.15 });
    const hand = song.track('hand', { instrument: 'percussion', gain: -8, pan: -0.25, reverb: 0.25 });
    const low = song.track('bass', { instrument: 'subBass', gain: -7, duck: 0.6 });
    const arp = song.track('arp', { instrument: 'synthPluck', gain: -7, pan: 0.25, reverb: 0.3, echo: 0.5, duck: 0.4 });
    const pad = song.track('pad', { instrument: 'warmPad', gain: -11, reverb: 0.5, duck: 0.65 });
    const ney = song.track('ney', { instrument: 'ney', gain: -3, reverb: 0.5, echo: 0.3 });

    const order = song.dice('arp').pick([[0, 2, 1, 3, 2, 4], [0, 1, 2, 4, 2, 1], [3, 2, 0, 2, 1, 4]]);
    const tune = composeTheme(song.dice('ney'), { meter: plan.meter, makam: plan.makam, bars: 8, chord: (b) => song.loop('chorus')[b % 4]!, density: 0.22, centre: 7, range: 7, breath: 0.35 });
    song.loop('verse');
    for (const kind of ['intro', 'inter', 'chorus', 'break', 'bridge', 'solo', 'outro'] as const) song.loop(kind, song.loop('verse'));

    for (const s of plan.sections) {
      const thin = s.kind === 'break' || s.kind === 'bridge';
      if (!thin) {
        drums(song, kit, s, { kickSoft: 'X...X...X...X...', rim: s.kind === 'intro' ? '................' : '....x.......x...' }, { loose: 0.002 });
        drums(song, tops, s, { shaker: 'o.x.o.x.o.x.o.x.', hat: s.kind === 'chorus' ? '..x...x...x...x.' : '................' });
      }
      if (s.kind !== 'intro') usul(song, hand, s, 'maksum', HANDS.darbuka, 0.2 + 0.4 * s.energy, { loud: 0.7 });
      if (s.kind !== 'intro' && !thin) bass(song, low, s, { patterns: ['r-------r---r-f-'], low: 33 });
      arpeggio(song, arp, s, { order, every: 3, centre: 67, loud: thin ? 0.6 : 0.55 + 0.4 * s.energy, length: 0.6 });
      chords(song, pad, s, { pattern: 'x---------------', centre: 57, loud: 0.8 });
      if (s.kind === 'chorus' || s.kind === 'solo' || s.kind === 'break') perform(song, ney, s, tune, { manner: 'wind', tempered: true });
    }
    song.room = { seconds: 2.8, tone: 0.55, preDelay: 0.03 };
    song.echo = { seconds: song.step * 3, feedback: 0.45, tone: 3200 };
    return song.finish({ fadeOut: 5 });
  },
};
