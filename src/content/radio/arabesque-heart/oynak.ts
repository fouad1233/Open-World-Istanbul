/** The dancing one, still full of complaint: fast maksum, hand claps, electric bağlama and string hooks. */
import { bass, chords, composeAnswers, composeTheme, drums, HANDS, perform, roll, usul, type Section, type SongStyle } from '@kit/music/index.ts';
import { band, blow, tutti } from './band.ts';

export const oynak: SongStyle = {
  id: 'oynak',
  weight: 0.7,
  plan: {
    bpm: [96, 114], meters: { '4/4': 1 }, makams: { hicaz: 4, kurdi: 3, nihavent: 2, muhayyerKurdi: 2 }, tonic: [50, 57],
    forms: ['I4 N8 V8 C8 N8 V8 C8 S8 N4 C8+1 N8 O4', 'N8 V8 C8 N8 S8 V8 C8 N8 C8+2 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const { steps } = plan.meter;
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Section['kind']) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const hook = composeTheme(song.dice('hook'), { ...theme, bars: 4, chord: at('inter'), density: 0.62, centre: 8, range: 7, pattern: 'a a b c', breath: 0.1, syncopation: 0.35 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.46, centre: 3, range: 6, breath: 0.4, syncopation: 0.25 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.44, centre: 7, range: 6, pattern: 'a a b c', breath: 0.3, syncopation: 0.25 });
    const solo = composeTheme(song.dice('solo'), { ...theme, bars: 8, chord: at('solo'), density: 0.72, centre: 7, range: 9, breath: 0.2 });

    for (const s of plan.sections) {
      usul(song, b.hand, s, 'maksum', HANDS.darbuka, s.kind === 'verse' ? 0.45 : 0.85, { loose: 0.005 });
      if (s.kind === 'intro') {
        // The violins state the hook at once: the station is known within seconds.
        tutti(song, b, s, hook, 0.95);
        roll(song, b.hand, s, s.bars * steps - 8, 8, HANDS.darbuka, {}, song.dice('in'));
        continue;
      }
      bass(song, b.bass, s, { patterns: ['r--r--r-f--f--s-', 'r--r--r-o--f-a--'], low: 31, loose: 0.006 });
      chords(song, b.organ, s, { pattern: '..x...x...x...x.', centre: 63, loud: 1 });
      drums(song, b.def, s, { jingle: 'x.o.x.o.x.o.x.o.' }, { loud: 0.7 });
      if (s.kind === 'chorus') drums(song, b.def, s, { clap: '....x.......x...' }, { loud: 0.9 });
      if (s.kind === 'inter') {
        blow(song, b, s, 0, 0.7);
        for (let bar = 0; bar + 4 <= s.bars; bar += 4) {
          const tones = hook.map((t) => ({ ...t, s: t.s + bar * steps }));
          tutti(song, b, s, tones, 1);
          if (bar) perform(song, b.kanun, s, tones, { manner: 'kanun', tempered: true, loud: 0.8 });
        }
      } else if (s.kind === 'verse') {
        perform(song, b.voice, s, verse, { manner: 'wail', tempered: true, loose: 0.012 });
        perform(song, b.saz, s, composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: at('verse'), density: 0.7, centre: 7, range: 7 }, verse, 4, 0.95), { manner: 'baglama', tempered: true });
        chords(song, b.pad, s, { pattern: 'x---------------', centre: 60, loud: 0.6 });
      } else if (s.kind === 'chorus') {
        perform(song, b.voice, s, chorus, { manner: 'wail', tempered: true });
        chords(song, b.pad, s, { pattern: 'x-------x-------', centre: 64 });
        tutti(song, b, s, composeAnswers(song.dice(`fillers${s.turn}`), { ...theme, bars: 8, chord: at('chorus'), density: 0.66, centre: 8, range: 8 }, chorus, 4, 0.95), 0.8);
      } else if (s.kind === 'solo') {
        perform(song, b.saz, s, solo, { manner: 'baglama', tempered: true, ornament: 1.4 });
        chords(song, b.pad, s, { pattern: 'x---------------', centre: 60 });
      } else {
        tutti(song, b, s, hook, 1);
      }
    }
    blow(song, b, plan.sections.at(-1)!, plan.sections.at(-1)!.bars * steps, 1);
    song.room = { seconds: 2, tone: 0.45 };
    song.echo = { seconds: song.step * 3, feedback: 0.3, tone: 2400 };
    return song.finish();
  },
};
