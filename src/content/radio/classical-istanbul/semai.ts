/** Saz semaisi: aksak semai in ten, four hane and teslim, lighter and with solo turns. */
import { composeAnswers, composeTheme, usul, type SongStyle } from '@kit/music/index.ts';
import { band, close, KUDUM, ring, together, type Player } from './band.ts';

export const semai: SongStyle = {
  id: 'saz-semaisi',
  weight: 0.8,
  plan: {
    bpm: [66, 82], meters: { '10/8': 1 }, makams: { nihavent: 2, hicaz: 2, kurdi: 2, ussak: 2, rast: 1, saba: 1 }, tonic: [52, 57],
    forms: ['V4 C4 V4 C4 V4 C4 V4 C4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const theme = { meter: plan.meter, makam: plan.makam, chord: () => [0, 'pow'] as const, bars: 4 };
    const hane = [2.5, 5, 9, 6].map((centre, k) => composeTheme(song.dice(`hane${k}`), { ...theme, density: 0.5 + k * 0.05, centre, range: 7, breath: 0.15 }));
    const teslim = composeTheme(song.dice('teslim'), { ...theme, density: 0.52, centre: 4, range: 7, pattern: 'a as b c', breath: 0.2 });
    const soloists = song.dice('arrangement').pick<Player[]>([['kanun', 'ney', 'tambur', 'kemence'], ['ney', 'oud', 'kemence', 'kanun'], ['tambur', 'kemence', 'ney', 'oud']]);
    for (const s of plan.sections) {
      const refrain = s.kind === 'chorus';
      usul(song, b.kudum, s, 'aksakSemai', KUDUM, refrain ? 0.6 : 0.35, { loose: 0.008 });
      ring(song, b, s);
      if (refrain) together(song, b, s, teslim, ['ney', 'tambur', 'kanun', 'kemence', 'oud']);
      else {
        const who = soloists[s.turn % 4]!;
        together(song, b, s, hane[s.turn % 4]!, [who], 1.05);
        // The others only fill the breaths of the soloist.
        const answers = composeAnswers(song.dice(`answers${s.turn}`), { ...theme, density: 0.5, centre: 3, range: 6 }, hane[s.turn % 4]!, 4, 0.9);
        together(song, b, s, answers, [who === 'tambur' ? 'oud' : 'tambur'], 0.75);
      }
    }
    close(song, b, plan.sections.at(-1)!);
    song.room = { seconds: 3, tone: 0.4, preDelay: 0.03 };
    return song.finish();
  },
};
