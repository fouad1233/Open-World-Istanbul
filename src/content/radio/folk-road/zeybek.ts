/** Ağır zeybek of the Aegean: nine slow beats, a heavy davul and a dancer who takes his time. */
import { composeTheme, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';
import { band, hold, tezene } from './band.ts';

export const zeybek: SongStyle = {
  id: 'zeybek',
  weight: 0.45,
  plan: {
    bpm: [58, 68], meters: { '9/4': 1 }, makams: { huseyni: 3, rast: 2, ussak: 2, karcigar: 2 }, tonic: [55, 59],
    forms: ['I2 N4 V4 N4 V4 N4 O1', 'I2 N4 V4 S4 V4 N4 O1'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const theme = { meter: plan.meter, makam: plan.makam, chord: () => [0, 'pow'] as const, bars: 4 };
    const tune = composeTheme(song.dice('tune'), { ...theme, density: 0.42, centre: 6, range: 7, pattern: 'a as b c', breath: 0.2 });
    const verse = composeTheme(song.dice('verse'), { ...theme, density: 0.34, centre: 3, range: 6, pattern: 'a a b c', breath: 0.3 });
    const solo = composeTheme(song.dice('solo'), { ...theme, density: 0.52, centre: 8, range: 8, breath: 0.2 });
    for (const s of plan.sections) {
      usul(song, b.davul, s, 'zeybek', HANDS.davul, s.kind === 'verse' ? 0.2 : 0.65, { loud: s.kind === 'verse' ? 0.6 : 1 });
      if (s.kind === 'inter') {
        hold(song, b.dem, s, song.key(s), 0.6);
        perform(song, b.zurna, s, tune, { manner: 'clarinet', ornament: 1.2, loose: 0.015 });
      } else if (s.kind === 'verse') {
        tezene(song, b.drone, s, 'x.......x...x...x.......x...x...x...', 0.9);
        perform(song, b.voice, s, verse, { manner: 'voice', loose: 0.02 });
        perform(song, b.saz, s, verse, { manner: 'baglama', loud: 0.75 });
      } else if (s.kind === 'solo') {
        tezene(song, b.drone, s, 'x...o...x...x...', 0.8);
        perform(song, b.saz, s, solo, { manner: 'baglama', ornament: 1.4 });
      } else if (s.kind === 'intro') {
        hold(song, b.dem, s, song.key(s), 0.55);
        perform(song, b.zurna, s, tune.filter((t) => t.s < s.bars * plan.meter.steps), { manner: 'clarinet', loud: 0.8 });
      } else {
        hold(song, b.dem, s, song.key(s), 0.6);
        b.zurna.notes.push({ t: song.time(s, 0), d: 3, p: song.key(s) + 12, v: 0.85 });
      }
    }
    b.davul.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 1, hit: 'davul' });
    song.room = { seconds: 1.8, tone: 0.45 };
    return song.finish();
  },
};
