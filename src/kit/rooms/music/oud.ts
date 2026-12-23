/** One oud, now and then a ney from the back of the garden, a soft bendir. */
import { bass, composeAnswers, composeTheme, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';

export const oud: SongStyle = {
  id: 'oud',
  weight: 1,
  plan: {
    bpm: [62, 76], meters: { '4/4': 1 }, makams: { ussak: 2, hicaz: 2, rast: 2, huseyni: 2, nihavent: 1 }, tonic: [50, 56],
    forms: ['S8 V8 C8 N4 V8 S8 O4', 'S8 V8 S8 C8 V8 O4'],
  },
  arrange(song) {
    const { plan } = song, theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const tune = composeTheme(song.dice('tune'), { ...theme, bars: 8, chord: at('verse'), density: 0.42, centre: 5, range: 7, breath: 0.3 });
    const high = composeTheme(song.dice('high'), { ...theme, bars: 8, chord: at('chorus'), density: 0.42, centre: 8, range: 7, breath: 0.3 });
    const solos = [0, 1].map((k) => composeTheme(song.dice(`solo${k}`), { ...theme, bars: 8, chord: at('solo'), density: 0.6, centre: 5 + k * 3, range: 9, breath: 0.4 }));
    const hand = song.track('hand', { instrument: 'percussion', gain: -11, reverb: 0.3 });
    const low = song.track('bass', { instrument: 'uprightBass', gain: -8, reverb: 0.1 });
    const lute = song.track('oud', { instrument: 'oud', gain: -1, reverb: 0.3 });
    const reed = song.track('ney', { instrument: 'ney', gain: -8, pan: 0.4, reverb: 0.6 });
    for (const s of plan.sections) {
      if (s.kind === 'solo' || s.kind === 'intro' || s.kind === 'outro') {
        perform(song, lute, s, solos[s.turn % 2]!.filter((t) => t.s < s.bars * plan.meter.steps), { manner: 'oud', ornament: 1.3, loose: 0.03 });
        continue;
      }
      const notes = s.kind === 'verse' ? tune : high;
      usul(song, hand, s, 'sofyan', HANDS.bendir, 0.3, { loud: 0.7, loose: 0.01 });
      bass(song, low, s, { patterns: ['r-------r---f---'], low: 33 });
      perform(song, lute, s, notes.filter((t) => t.s < s.bars * plan.meter.steps), { manner: 'oud', loose: 0.02 });
      if (s.bars === 8) perform(song, reed, s, composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: at(s.kind), density: 0.4, centre: 9, range: 6 }, notes, 5, 0.8), { manner: 'wind', loud: 0.7, loose: 0.02 });
    }
    song.room = { seconds: 1.6, tone: 0.4 };
    return song.finish({ fadeOut: 4 });
  },
};
