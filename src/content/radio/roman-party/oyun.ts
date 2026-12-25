/** Oyun havası in 9/8: a riff that everybody knows after once, clarinet solos that climb, a break for the darbuka. */
import { bass, chords, composeAnswers, composeTheme, drums, HANDS, perform, usul, type SectionKind, type SongStyle } from '@kit/music/index.ts';
import { every4, guests, shout } from './band.ts';

export const oyun: SongStyle = {
  id: 'oyun',
  weight: 1,
  plan: {
    // The eighths of the nine run at 230 to 270 a minute.
    bpm: [116, 134], meters: { '9/8': 1 }, makams: { hicaz: 3, karcigar: 2, nikriz: 2, nihavent: 1, huseyni: 1 }, tonic: [55, 60],
    forms: ['K4 N8 V8 N8 S8 S8 K4 N8 V8 S8 N8 O4', 'N8 V8 C8 N8 S8 K4 S8 C8 N8 N8+2 O4', 'K2 N8 S8 V8 N8 S8 K4 C8 S8 N8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: SectionKind) => (bar: number) => song.loop(kind)[bar % 4]!;
    const riff = composeTheme(song.dice('riff'), { ...theme, bars: 4, chord: at('inter'), density: 0.62, centre: 6, range: 7, pattern: song.dice('form').pick(['a a b c', 'a as a c']), breath: 0.1 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.45, centre: 4, range: 7, breath: 0.3 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.55, centre: 9, range: 7, pattern: 'a a b c', breath: 0.2 });

    const clarinet = song.track('clarinet', { instrument: 'clarinet', gain: -1, reverb: 0.2, echo: 0.14, inserts: [{ type: 'peak', hz: 2600, q: 0.9, db: 3 }] });
    const violin = song.track('violin', { instrument: 'violin', gain: -5, pan: -0.35, reverb: 0.25 });
    const cumbus = song.track('cumbus', { instrument: 'cumbus', gain: -9, pan: 0.45, reverb: 0.1 });
    const keys = song.track('keys', { instrument: 'comboOrgan', gain: -13, pan: -0.2, reverb: 0.15 });
    const low = song.track('bass', { instrument: 'electricBass', gain: -5 });
    const hand = song.track('darbuka', { instrument: 'percussion', gain: -4, pan: 0.15, reverb: 0.12 });
    const davul = song.track('davul', { instrument: 'percussion', gain: -7, reverb: 0.15 });
    const claps = song.track('claps', { instrument: 'drums', gain: -10, pan: -0.25, reverb: 0.3 });
    const men = song.track('shouts', { instrument: 'unisonMen', gain: -7, reverb: 0.35, inserts: [{ type: 'highpass', hz: 180 }] });

    for (const s of plan.sections) {
      const alone = s.kind === 'break';
      usul(song, hand, s, 'roman', HANDS.darbuka, alone ? 1 : 0.35 + 0.55 * s.energy, { loud: alone ? 1 : 0.9 });
      guests(song, claps, s, 'x...x...x...x..x..', alone ? 1 : 0.5 + 0.4 * s.energy);
      if (alone) {
        shout(song, men, s, s.bars * 18 - 6);
        continue;
      }
      drums(song, davul, s, { davul: 'X.......x...X.....', stick: '....x.........x.x.' }, { loud: 0.85 });
      bass(song, low, s, { patterns: ['r---f---r---f---a-', 'r---o---r---r-f-a-'], low: 33, short: 0.7 });
      chords(song, keys, s, { pattern: '..x...x...x...x.x.', centre: 64, loud: 0.8 });
      chords(song, cumbus, s, { pattern: '..x...x...x.x.x.x.', centre: 60, strum: 0.012, loud: 0.8 });
      if (s.kind === 'inter' || s.kind === 'intro' || s.kind === 'outro') {
        every4(s, 18, riff, (tones, round) => {
          perform(song, clarinet, s, tones, { manner: 'clarinet' });
          if (round || s.turn) perform(song, violin, s, tones, { manner: 'bow', loud: 0.85 });
        });
      } else if (s.kind === 'verse') {
        perform(song, violin, s, verse, { manner: 'bow', loud: 0.95 });
        perform(song, clarinet, s, composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: at('verse'), density: 0.8, centre: 9, range: 7 }, verse, 5, 1), { manner: 'clarinet' });
      } else if (s.kind === 'chorus') {
        perform(song, clarinet, s, chorus, { manner: 'clarinet', ornament: 1.4 });
        perform(song, violin, s, chorus.map((t) => ({ ...t, deg: t.deg - 7 })), { manner: 'bow', loud: 0.7 });
      } else {
        // The clarinettist stands up: each solo sits higher and runs more.
        const solo = composeTheme(song.dice(`solo${s.turn}`), { ...theme, bars: 8, chord: at('solo'), density: Math.min(0.95, 0.74 + 0.07 * s.turn), centre: 8 + Math.min(3, s.turn), range: 12, breath: 0.2, syncopation: 0.3 });
        perform(song, clarinet, s, solo, { manner: 'clarinet', ornament: 2 });
        if (s.turn % 2) shout(song, men, s, s.bars * 18 - 6);
      }
    }
    const end = plan.seconds - 0.05;
    davul.notes.push({ t: end, d: 1, p: 0, v: 1, hit: 'davul' });
    hand.notes.push({ t: end, d: 1, p: 0, v: 1, hit: 'dum' }, { t: end, d: 1, p: 0, v: 0.7, hit: 'crash' });
    song.room = { seconds: 1.3, tone: 0.65 };
    song.echo = { seconds: song.step * 4, feedback: 0.25, tone: 3500 };
    return song.finish();
  },
};
