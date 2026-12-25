/** Peşrev: four hane, each answered by the same teslim, on a slow cycle of eight beats. */
import { composeTheme, usul, type SongStyle } from '@kit/music/index.ts';
import { band, close, KUDUM, ring, together, type Player } from './band.ts';

export const pesrev: SongStyle = {
  id: 'pesrev',
  weight: 0.8,
  plan: {
    bpm: [50, 60], meters: { '8/4': 1 }, makams: { rast: 2, hicaz: 2, ussak: 2, nihavent: 2, segah: 1, mahur: 1, huseyni: 1 }, tonic: [52, 57],
    forms: ['V2 C2 V2 C2 V2 C2 V2 C2'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const theme = { meter: plan.meter, makam: plan.makam, chord: () => [0, 'pow'] as const, bars: 2, pattern: 'a b' };
    // The makam unfolds: the second hane climbs, the third (meyan) stands on the upper octave.
    const hane = [1.5, 4.5, 8.5, 3.5].map((centre, k) => composeTheme(song.dice(`hane${k}`), { ...theme, density: 0.46 + (k === 2 ? 0.08 : 0), centre, range: 7, breath: 0.1 }));
    const teslim = composeTheme(song.dice('teslim'), { ...theme, density: 0.44, centre: 4, range: 7, breath: 0.2 });
    const lead = song.dice('arrangement').pick<Player[]>([['ney', 'tambur'], ['kemence', 'tambur'], ['kanun', 'ney']]);
    for (const s of plan.sections) {
      const refrain = s.kind === 'chorus';
      usul(song, b.kudum, s, 'agirDuyek', KUDUM, refrain ? 0.55 : 0.3, { loose: 0.008 });
      ring(song, b, s);
      together(song, b, s, refrain ? teslim : hane[s.turn % 4]!, refrain ? ['ney', 'tambur', 'kanun', 'kemence', 'oud'] : [...lead, 'oud'], refrain ? 1 : 0.95);
    }
    close(song, b, plan.sections.at(-1)!);
    song.room = { seconds: 3.2, tone: 0.4, preDelay: 0.03 };
    return song.finish();
  },
};
