/** The bride leaves her father's house: two zurnas and a davul in the street, halay step, all of the mahalle behind. */
import { composeTheme, drums, fill, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';
import { every4, guests, shout } from './band.ts';

export const gelin: SongStyle = {
  id: 'gelin',
  weight: 0.4,
  plan: {
    bpm: [104, 122], meters: { '4/4': 1 }, makams: { huseyni: 3, hicaz: 2, ussak: 2 }, tonic: [62, 66],
    forms: ['I4 V16 N8 C16 N8 V16 N8+2 C16 O4', 'K4 N8 V16 C16 N8 V16 C16 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const theme = { meter: plan.meter, makam: plan.makam, chord: () => [0, 'pow'] as const };
    const call = composeTheme(song.dice('call'), { ...theme, bars: 4, density: 0.6, centre: 5, range: 6, pattern: 'a a b c', breath: 0.1 });
    const high = composeTheme(song.dice('high'), { ...theme, bars: 4, density: 0.55, centre: 8, range: 5, pattern: 'a as a c', breath: 0.1 });

    const zurna = song.track('zurna', { instrument: 'zurna', gain: -3, pan: -0.15, reverb: 0.2, echo: 0.1 });
    const second = song.track('zurna2', { instrument: 'zurna', gain: -9, pan: 0.3, reverb: 0.25 });
    const davul = song.track('davul', { instrument: 'percussion', gain: -3, reverb: 0.2 });
    const claps = song.track('claps', { instrument: 'drums', gain: -10, pan: -0.3, reverb: 0.3 });
    const men = song.track('shouts', { instrument: 'unisonMen', gain: -7, reverb: 0.35, inserts: [{ type: 'highpass', hz: 180 }] });

    for (const s of plan.sections) {
      usul(song, davul, s, 'halay', HANDS.davul, 0.3 + 0.6 * s.energy);
      guests(song, claps, s, '....x.......x...', 0.3 + 0.4 * s.energy);
      if (s.kind === 'break') continue;
      // The second player holds the tonic with circular breathing.
      if (s.kind !== 'intro') for (let bar = 0; bar < s.bars; bar++) second.notes.push({ t: song.time(s, bar * 16), d: song.step * 16, p: plan.tonic + s.lift - 12, v: 0.55, legato: bar > 0 });
      every4(s, 16, s.kind === 'chorus' ? high : call, (tones, round) => perform(song, zurna, s, tones, { manner: 'wind', ornament: 1.5 + 0.3 * (round % 2) }));
      if (s.kind === 'chorus' || s.kind === 'inter') shout(song, men, s, s.bars * 16 - 4);
      if (s.kind !== 'outro') fill(song, davul, s, 'stick', false);
    }
    drums(song, davul, plan.sections[plan.sections.length - 1]!, { davul: 'X.......X.......' });
    song.room = { seconds: 1.8, tone: 0.7 };
    song.echo = { seconds: 0.19, feedback: 0.25, tone: 3000 };
    return song.finish();
  },
};
