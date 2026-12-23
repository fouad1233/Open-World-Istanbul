/** Slow heartbreak: piano and voice first, strings and drums later, the last chorus a step higher. */
import { arpeggio, bass, chords, composeAnswers, composeTheme, drums, fill, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';

export const ballad: SongStyle = {
  id: 'ballad',
  weight: 0.45,
  plan: {
    bpm: [74, 86], meters: { '4/4': 1 }, makams: { nihavent: 5, kurdi: 3, hicaz: 1 }, tonic: [54, 60],
    forms: ['I4 V8 C8 N4 V8 C8 S4 C8+2 O4', 'I4 V8 P4 C8 V8 P4 C8 B4 C8+1 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const pick = song.dice('arrangement');
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.56, centre: 3, range: 6, breath: 0.4, syncopation: 0.3 });
    const pre = composeTheme(song.dice('pre'), { ...theme, bars: 4, chord: at('pre'), density: 0.5, centre: 5, range: 5, breath: 0.25 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.5, centre: 7, range: 7, pattern: 'a as b c', breath: 0.3, syncopation: 0.3 });
    const interlude = composeTheme(song.dice('interlude'), { ...theme, bars: 4, chord: at('inter'), density: 0.6, centre: 7, range: 8, breath: 0.15 });

    const kit = song.track('kit', { instrument: 'drums', gain: -5, reverb: 0.16 });
    const hand = song.track('hand', { instrument: 'percussion', gain: -11, reverb: 0.2 });
    const piano = song.track('piano', { instrument: 'piano', gain: -5, reverb: 0.25 });
    const guitar = song.track('guitar', { instrument: 'nylonGuitar', gain: -8, pan: -0.35, reverb: 0.25 });
    const low = song.track('bass', { instrument: 'electricBass', gain: -5 });
    const pad = song.track('pad', { instrument: 'stringPad', gain: -10, reverb: 0.4, inserts: [{ type: 'ensemble', rate: 0.4, depth: 4 }, { type: 'highpass', hz: 170 }] });
    const lead = song.track('lead', { instrument: 'singer', gain: -1.5, reverb: 0.32, echo: 0.12, inserts: [{ type: 'highpass', hz: 140 }, { type: 'peak', hz: 3000, q: 0.8, db: 2 }] });
    const strings = song.track('strings', { instrument: 'strings', gain: -4.5, pan: 0.1, reverb: 0.4, inserts: [{ type: 'ensemble', rate: 0.6, depth: 5, mix: 0.4 }, { type: 'highpass', hz: 190 }] });
    const [solist, manner] = pick.pick([['clarinet', 'clarinet'], ['violin', 'bow'], ['kemence', 'bow'], ['mey', 'wind']] as const);
    const solo = song.track('solo', { instrument: solist, gain: -3.5, reverb: 0.35, echo: 0.2 });
    const choir = song.track('choir', { instrument: 'choir', gain: -13, reverb: 0.5 });
    const broken = pick.pick([[0, 1, 2, 3, 2, 1, 2, 1], [0, 2, 1, 2, 3, 2, 1, 2]]);

    for (const s of plan.sections) {
      const late = s.turn > 0 || s.kind === 'chorus';
      arpeggio(song, piano, s, { order: broken, every: 2, centre: 60, length: 1.6, loud: 0.7 + 0.3 * s.energy });
      chords(song, piano, s, { pattern: 'x-------x-------', centre: 50, count: 2, loud: 0.8 });
      if (late && s.kind !== 'bridge') {
        const chorusBeat = s.kind === 'chorus' || s.kind === 'solo';
        drums(song, kit, s, { kickLive: chorusBeat ? 'X.....x.x.X.....' : 'X.......x.x.....', snareLive: '....X.......X...', hat: 'x.x.x.x.x.x.x.xo' }, { loud: 0.65 + 0.3 * s.energy });
        if (chorusBeat) drums(song, kit, s, { ride: 'x...x...x...x...', tambourine: '....x.......x...' }, { loud: 0.5 });
        usul(song, hand, s, 'sofyan', HANDS.darbuka, 0.6);
        fill(song, kit, s, 'snareLive', s.kind !== 'outro');
      }
      if (s.kind !== 'intro' && s.kind !== 'bridge') bass(song, low, s, { patterns: late ? ['r-----r-r---f-a-'] : ['r---------------'], low: 33 });
      if (late) {
        chords(song, pad, s, { pattern: 'x---------------', centre: 63 });
        arpeggio(song, guitar, s, { order: [0, 2, 3, 2], every: 2, centre: 64, count: 3, length: 1.8, loud: 0.8 });
      }
      if (s.kind === 'verse') {
        perform(song, lead, s, verse, { manner: 'voice', tempered: true, loud: 0.85, loose: 0.018, lag: 0.02 });
        if (s.turn) perform(song, strings, s, composeAnswers(song.dice('answers'), { ...theme, bars: 8, chord: at('verse'), density: 0.6, centre: 8, range: 7 }, verse, 5, 0.85), { manner: 'section', tempered: true, loud: 0.8 });
      } else if (s.kind === 'pre') perform(song, lead, s, pre, { manner: 'voice', tempered: true, loud: 0.92, loose: 0.015 });
      else if (s.kind === 'chorus') {
        perform(song, lead, s, chorus, { manner: 'voice', tempered: true, loud: 1, loose: 0.015 });
        chords(song, choir, s, { pattern: 'x---------------', centre: 67 });
        perform(song, strings, s, chorus.filter((t) => t.len >= 2), { manner: 'section', tempered: true, loud: 0.7, transpose: s.turn > 1 ? 12 : 0 });
        perform(song, solo, s, composeAnswers(song.dice('fills'), { ...theme, bars: 8, chord: at('chorus'), density: 0.6, centre: 10, range: 6 }, chorus, 5, s.turn ? 0.9 : 0.3), { manner, tempered: true, loud: 0.8 });
      } else if (s.kind === 'bridge') perform(song, lead, s, chorus.filter((t) => t.s < s.bars * 16), { manner: 'voice', tempered: true, loud: 0.7, transpose: -12, loose: 0.02 });
      else {
        perform(song, solo, s, interlude, { manner, tempered: true, loud: s.kind === 'intro' ? 0.8 : 0.95, loose: 0.02 });
        if (s.kind !== 'intro') perform(song, strings, s, interlude, { manner: 'section', tempered: true, loud: 0.6 });
      }
    }
    song.room = { seconds: 2.6, tone: 0.5, preDelay: 0.03 };
    song.echo = { seconds: song.step * 6, feedback: 0.35, tone: 2600 };
    return song.finish();
  },
};
