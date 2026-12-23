/** Fasıl at the long table: clarinet and violin over kanun, oud and darbuka. Nobody sings, the guests do. */
import { bass, composeAnswers, composeTheme, drums, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';

export const fasil: SongStyle = {
  id: 'fasil',
  weight: 1,
  plan: {
    bpm: [84, 104], meters: { '9/8': 2, '4/4': 3 }, makams: { nihavent: 3, hicaz: 3, ussak: 2, rast: 1, huseyni: 1 }, tonic: [55, 60],
    forms: ['I4 N4 V8 C8 N4 V8 C8 S8 C8 O4', 'S8 N4 V8 C8 N4 V8 C8 C8 O4'],
  },
  arrange(song) {
    const { plan } = song, nine = plan.meter.steps === 18, theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const riff = composeTheme(song.dice('riff'), { ...theme, bars: 4, chord: at('inter'), density: 0.55, centre: 6, range: 7, pattern: 'a a b c', breath: 0.1 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.42, centre: 4, range: 6, breath: 0.3 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.45, centre: 8, range: 7, pattern: 'a a b c', breath: 0.25 });
    const solo = composeTheme(song.dice('solo'), { ...theme, bars: 8, chord: at('solo'), density: 0.75, centre: 9, range: 10, breath: 0.3 });
    const answers = composeAnswers(song.dice('answers'), { ...theme, bars: 8, chord: at('verse'), density: 0.6, centre: 9, range: 7 }, verse, 4, 1);

    const hand = song.track('hand', { instrument: 'percussion', gain: -5, pan: 0.2, reverb: 0.12 });
    const kit = song.track('kit', { instrument: 'drums', gain: -13, reverb: 0.1 });
    const low = song.track('bass', { instrument: 'uprightBass', gain: -5 });
    const clarinet = song.track('clarinet', { instrument: 'clarinet', gain: -2, pan: -0.15, reverb: 0.2 });
    const violin = song.track('violin', { instrument: 'violin', gain: -5, pan: 0.3, reverb: 0.2 });
    const kanun = song.track('kanun', { instrument: 'kanun', gain: -5, pan: -0.35, reverb: 0.2 });
    const oud = song.track('oud', { instrument: 'oud', gain: -4, pan: 0.1, reverb: 0.15 });

    for (const s of plan.sections) {
      usul(song, hand, s, nine ? 'roman' : 'duyek', HANDS.darbuka, 0.3 + 0.5 * s.energy, { loud: 0.6 + 0.35 * s.energy });
      drums(song, kit, s, { tambourine: nine ? 'o.x.o.x.o.x.o.x.o.' : 'o.x.o.x.o.x.o.x.' }, { loud: 0.7 });
      bass(song, low, s, { patterns: nine ? ['r---f---r---f---a-'] : ['r-----f-r---f---', 'r-----f-r-----a-'], low: 33 });
      if (s.kind === 'verse') {
        perform(song, clarinet, s, verse, { manner: 'clarinet', loud: 0.9 });
        perform(song, oud, s, verse, { manner: 'oud', loud: 0.75 });
        perform(song, kanun, s, answers, { manner: 'kanun', loud: 0.85 });
      } else if (s.kind === 'chorus') {
        perform(song, clarinet, s, chorus, { manner: 'clarinet' });
        perform(song, violin, s, chorus, { manner: 'bow', loud: 0.85 });
        perform(song, kanun, s, chorus, { manner: 'kanun', loud: 0.7 });
      } else if (s.kind === 'solo') perform(song, s.turn % 2 ? violin : clarinet, s, solo, { manner: s.turn % 2 ? 'bow' : 'clarinet', ornament: 1.5 });
      else for (let shift = 0; shift + 4 <= s.bars; shift += 4) {
        const tones = riff.map((t) => ({ ...t, s: t.s + shift * plan.meter.steps }));
        perform(song, violin, s, tones, { manner: 'bow', loud: 0.85 });
        perform(song, kanun, s, tones, { manner: 'kanun' });
        perform(song, oud, s, tones, { manner: 'oud', loud: 0.8 });
      }
    }
    song.room = { seconds: 0.9, tone: 0.5 };
    return song.finish();
  },
};
