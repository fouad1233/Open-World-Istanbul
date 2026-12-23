/** The slow one: free violin, a verse of complaint, a chorus that breaks down, and one key higher at the end. */
import { bass, chords, composeAnswers, composeFree, composeTheme, HANDS, perform, roll, usul, type Section, type SongStyle, type Tone } from '@kit/music/index.ts';
import { band, blow, tutti } from './band.ts';

export const sitem: SongStyle = {
  id: 'sitem',
  weight: 1,
  plan: {
    bpm: [64, 76], meters: { '4/4': 1 }, makams: { kurdi: 3, muhayyerKurdi: 3, hicaz: 3, nihavent: 2, ussak: 1 }, tonic: [50, 56],
    forms: ['B4 N8 V8 C8 N4 V8 C8 K2 C8+1 O4', 'N8 V8 V8 C8 N4 B4 V8 C8 C8+2 O4', 'B4 V8 C8 N8 V8 C8 K2 C8+1 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const { steps } = plan.meter;
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Section['kind']) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const riff = composeTheme(song.dice('riff'), { ...theme, bars: 4, chord: at('inter'), density: 0.66, centre: 8, range: 8, pattern: 'a as a c', breath: 0.15 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.4, centre: 3, range: 6, breath: 0.45, syncopation: 0.3 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.36, centre: 7, range: 6, pattern: 'a as b c', breath: 0.35, syncopation: 0.2 });
    const at4 = (tones: readonly Tone[], bar: number): Tone[] => tones.map((t) => ({ ...t, s: t.s + bar * steps }));

    for (const s of plan.sections) {
      const length = s.bars * steps;
      if (s.kind === 'bridge') {
        // Unmetred: the violin, or later the singer, over held strings.
        const free = composeFree(song.dice(`free${s.turn}${s.bar}`), { makam: plan.makam, steps: length - 4, goals: s.bar === 0 ? [4, 7, 0] : [7, 4, 0], flow: 0.4 });
        const sung = s.bar > 0;
        perform(song, sung ? b.voice : b.solo, s, free, { manner: sung ? 'wail' : 'bow', tempered: true, ornament: 1.4, loose: 0.02 });
        chords(song, b.pad, s, { pattern: 'x---------------', centre: 58 });
        chords(song, b.cellos, s, { pattern: 'x---------------', centre: 45, count: 1, loud: 0.6 });
        roll(song, b.hand, s, length - 8, 8, HANDS.darbuka, { loud: 0.9 }, song.dice(`roll${s.bar}`));
        continue;
      }
      if (s.kind === 'break') {
        // Everything stops; only the voice and a trembling chord.
        blow(song, b, s, 0, 0.8);
        perform(song, b.voice, s, composeFree(song.dice('cry'), { makam: plan.makam, steps: length - 2, goals: [7], flow: 0.3 }), { manner: 'wail', tempered: true, ornament: 1.5 });
        chords(song, b.pad, s, { pattern: 'x-x-x-x-x-x-x-x-', centre: 62, loud: 0.5 });
        roll(song, b.hand, s, length - 4, 4, HANDS.darbuka, { loud: 1 }, song.dice('into'));
        continue;
      }
      const full = s.kind === 'chorus' || s.kind === 'inter';
      chords(song, b.pad, s, { pattern: 'x-------x-------', centre: 60, loud: full ? 0.9 : 0.7 });
      bass(song, b.bass, s, { patterns: full ? ['r-----r-f---s-a-', 'r-----r-f---o-f-'] : ['r---------f-s---', 'r-------f-----a-'], low: 31, loose: 0.008 });
      usul(song, b.hand, s, full ? 'maksum' : 'wahde', HANDS.darbuka, full ? 0.55 + s.turn * 0.15 : 0.3, { loud: full ? 1 : 0.7, loose: 0.006 });
      if (full) usul(song, b.def, s, 'sofyan', HANDS.def, 0.6, { loud: 0.8 });
      if (s.turn === 0 && s.kind === 'chorus') blow(song, b, s, 0);
      if (s.kind === 'inter') {
        blow(song, b, s, 0, 0.9);
        for (let bar = 0; bar + 4 <= s.bars; bar += 4) {
          const tones = at4(riff, bar);
          tutti(song, b, s, tones, 1);
          perform(song, b.kanun, s, composeAnswers(song.dice(`kanun${bar}`), { ...theme, bars: 4, chord: at('inter'), density: 0.6, centre: 9, range: 8 }, riff, 4, 0.9).map((t) => ({ ...t, s: t.s + bar * steps })), { manner: 'kanun', tempered: true });
        }
      } else if (s.kind === 'verse') {
        perform(song, b.voice, s, verse, { manner: 'wail', tempered: true, loose: 0.018, lag: 0.02 });
        const answers = composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: at('verse'), density: 0.62, centre: 8, range: 8 }, verse, 6, 0.95);
        if (s.turn) tutti(song, b, s, answers, 0.7);
        else perform(song, b.saz, s, answers, { manner: 'baglama', tempered: true, loud: 0.9 });
        chords(song, b.organ, s, { pattern: 'x---------------', centre: 57 });
      } else if (s.kind === 'chorus') {
        perform(song, b.voice, s, chorus, { manner: 'wail', tempered: true, loose: 0.014 });
        // The violins shadow the singer above and pour into every gap.
        perform(song, b.violins, s, chorus, { manner: 'section', tempered: true, transpose: 12, loud: 0.42, loose: 0.02 });
        perform(song, b.cellos, s, composeAnswers(song.dice(`low${s.turn}`), { ...theme, bars: 8, chord: at('chorus'), density: 0.55, centre: 4, range: 7 }, chorus, 5, 0.9), { manner: 'section', tempered: true, transpose: -12 });
        perform(song, b.kanun, s, composeAnswers(song.dice(`high${s.turn}`), { ...theme, bars: 8, chord: at('chorus'), density: 0.66, centre: 9, range: 8 }, chorus, 5, 0.8), { manner: 'kanun', tempered: true, loud: 0.85 });
        chords(song, b.organ, s, { pattern: '..x...x...x...x.', centre: 64 });
      } else {
        // Outro (and intro): the riff once more, then the last chord stays in the air.
        tutti(song, b, s, riff.filter((t) => t.s < length - steps), 0.9);
        blow(song, b, s, length - steps);
        for (const [track, octave] of [[b.violins, 0], [b.cellos, -12]] as const) track.notes.push({ t: song.time(s, length - steps), d: song.step * steps * 1.3, p: song.key(s) + octave, v: 0.85 });
      }
    }
    song.room = { seconds: 2.8, tone: 0.45, preDelay: 0.03 };
    song.echo = { seconds: song.step * 6, feedback: 0.34, tone: 2200 };
    return song.finish({ fadeOut: 2.5 });
  },
};
