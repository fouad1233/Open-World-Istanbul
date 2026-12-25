/** Türkü: the bağlama opens alone, the singer tells the story, the same tune comes back between the verses. */
import { composeAnswers, composeTheme, HANDS, METERS, perform, usul, type MeterId, type Section, type SongStyle, type UsulId } from '@kit/music/index.ts';
import { band, tezene } from './band.ts';

const HAND: Partial<Record<MeterId, { usul: UsulId; strum: string }>> = {
  '4/4': { usul: 'duyek', strum: 'x.ooxo..x.ooxoxo' },
  '7/8': { usul: 'devriHindi', strum: 'x.oxoox.ooxo..' },
  '5/8': { usul: 'turkAksagi', strum: 'x.ooxox.oo' },
  '10/8': { usul: 'curcuna', strum: 'x.ooxox.x.ooxo..xoox' },
};

export const turku: SongStyle = {
  id: 'turku',
  weight: 1,
  plan: {
    bpm: [80, 102], meters: { '4/4': 2, '7/8': 2, '5/8': 1, '10/8': 1 }, makams: { huseyni: 4, ussak: 4, muhayyerKurdi: 2, karcigar: 1 }, tonic: [55, 60],
    forms: ['I4 N8 V8 C4 N8 V8 C4 S8 V8 C4 N8 O4', 'N8 V8 N4 V8 C4 N4 S8 V8 C4 N8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const { steps, id } = plan.meter;
    const g = HAND[id as MeterId]!;
    const theme = { meter: METERS[id as MeterId], makam: plan.makam };
    const drone = () => [0, 'pow'] as const;
    const tune = composeTheme(song.dice('tune'), { ...theme, bars: 4, chord: drone, density: 0.62, centre: 4, range: 7, pattern: 'a a b c', breath: 0.1 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: drone, density: 0.42, centre: 4, range: 6, pattern: 'a a b c', breath: 0.3 });
    const refrain = composeTheme(song.dice('refrain'), { ...theme, bars: 4, chord: drone, density: 0.45, centre: 6, range: 6, breath: 0.3 });
    const solo = composeTheme(song.dice('solo'), { ...theme, bars: 8, chord: drone, density: 0.75, centre: 8, range: 9, breath: 0.15 });
    const rounds = (s: Section) => Array.from({ length: Math.floor(s.bars / 4) }, (_, i) => tune.map((t) => ({ ...t, s: t.s + i * 4 * steps })));

    for (const s of plan.sections) {
      const alone = s.kind === 'intro';
      tezene(song, b.drone, s, g.strum, alone ? 0.8 : 1);
      if (!alone) {
        usul(song, b.hand, s, g.usul, HANDS.bendir, s.kind === 'verse' ? 0.3 : 0.7);
        if (s.kind === 'inter' || s.kind === 'solo') usul(song, b.davul, s, g.usul, HANDS.def, 0.6, { loud: 0.6 });
      }
      if (s.kind === 'verse') {
        perform(song, b.voice, s, verse, { manner: 'voice', loose: 0.016 });
        perform(song, b.saz, s, composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: drone, density: 0.7, centre: 4, range: 6 }, verse, 4, 0.95), { manner: 'baglama', loud: 0.9 });
        if (s.turn) perform(song, b.kaval, s, verse, { manner: 'wind', loud: 0.6, loose: 0.02 });
      } else if (s.kind === 'chorus') {
        perform(song, b.voice, s, refrain, { manner: 'voice' });
        perform(song, b.saz, s, refrain, { manner: 'baglama', loud: 0.85 });
        perform(song, b.cura, s, refrain, { manner: 'baglama', transpose: 12, loud: 0.7 });
      } else if (s.kind === 'solo') {
        perform(song, b.saz, s, solo, { manner: 'baglama', ornament: 1.5 });
      } else {
        for (const [i, tones] of rounds(s).entries()) {
          perform(song, b.saz, s, tones, { manner: 'baglama', ornament: alone ? 1.3 : 1 });
          if (!alone && (i || s.turn)) perform(song, b.cura, s, tones, { manner: 'baglama', transpose: 12, loud: 0.65 });
        }
      }
    }
    b.saz.notes.push({ t: plan.seconds - 0.05, d: 2.2, p: song.key(plan.sections.at(-1)!), v: 0.9 });
    song.room = { seconds: 1.6, tone: 0.45 };
    song.echo = { seconds: song.step * 4, feedback: 0.2, tone: 2000 };
    return song.finish();
  },
};
