/** Wedding dances: wooden spoons of Konya in four, the karşılama of Thrace in nine. */
import { beatSteps, composeTheme, drums, HANDS, perform, usul, type SongStyle, type Tone } from '@kit/music/index.ts';
import { band, tezene } from './band.ts';

export const kasik: SongStyle = {
  id: 'kasik',
  weight: 0.55,
  plan: {
    bpm: [108, 126], meters: { '4/4': 3, '9/8': 2 }, makams: { huseyni: 3, rast: 2, ussak: 2, hicaz: 1 }, tonic: [55, 60],
    forms: ['I4 N8 V8 N8 V8 S8 S8 N8 V8 N8 O4', 'N8 V8 N8 S8 V8 C8 N8 V8 N8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const { steps } = plan.meter;
    const nine = plan.meter.id === '9/8';
    const theme = { meter: plan.meter, makam: plan.makam, chord: () => [0, 'pow'] as const };
    const tune = composeTheme(song.dice('tune'), { ...theme, bars: 4, density: 0.68, centre: 5, range: 7, pattern: 'a a b c', breath: 0.05 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, density: 0.5, centre: 4, range: 6, pattern: 'a a b c', breath: 0.2 });
    const high = composeTheme(song.dice('high'), { ...theme, bars: 8, density: 0.66, centre: 8, range: 7, breath: 0.1 });
    // Spoons click on every beat and double just before the next one.
    const beats = beatSteps(plan.meter);
    const spoons = Array.from({ length: steps }, (_, k) => (beats.includes(k) ? 'X' : beats.includes(k + 1) || beats.includes(k - 2) ? 'x' : '.')).join('');
    const strum = Array.from({ length: steps }, (_, k) => (beats.includes(k) ? 'x' : k % 2 ? '.' : 'o')).join('');
    for (const s of plan.sections) {
      drums(song, b.hand, s, { spoon: spoons }, { loose: 0.004, loud: s.kind === 'verse' ? 0.7 : 1 });
      tezene(song, b.drone, s, strum, 0.9);
      if (s.kind === 'intro') continue;
      usul(song, b.davul, s, nine ? 'roman' : 'sofyan', HANDS.darbuka, s.kind === 'verse' ? 0.4 : 0.8);
      const rounds = (put: (t: Tone[]) => void) => {
        for (let bar = 0; bar + 4 <= s.bars; bar += 4) put(tune.map((t) => ({ ...t, s: t.s + bar * steps })));
      };
      if (s.kind === 'verse') {
        perform(song, b.voice, s, verse, { manner: 'voice', loose: 0.012 });
        perform(song, b.saz, s, verse, { manner: 'baglama', loud: 0.7 });
      } else if (s.kind === 'chorus' || s.kind === 'solo') {
        perform(song, b.saz, s, high, { manner: 'baglama', ornament: 1.2 });
        perform(song, b.kaval, s, high, { manner: 'wind', loud: 0.7 });
      } else {
        rounds((tones) => {
          perform(song, b.saz, s, tones, { manner: 'baglama' });
          perform(song, b.cura, s, tones, { manner: 'baglama', transpose: 12, loud: 0.7 });
        });
      }
    }
    b.saz.notes.push({ t: plan.seconds - 0.05, d: 1.6, p: song.key(plan.sections.at(-1)!), v: 0.95 });
    song.room = { seconds: 1.2, tone: 0.5 };
    return song.finish();
  },
};
