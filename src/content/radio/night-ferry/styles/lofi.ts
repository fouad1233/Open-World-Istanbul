/** Lazy hip-hop beat, electric piano with rich chords, upright bass; the ney or an oud tells a short story. */
import { arpeggio, bass, chords, composeAnswers, composeTheme, drums, perform, type SongStyle } from '@kit/music/index.ts';
import { shore } from '../shore.ts';

export const lofi: SongStyle = {
  id: 'lofi',
  weight: 1,
  plan: {
    bpm: [68, 82], meters: { '4/4': 1 }, makams: { nihavent: 4, kurdi: 3, huseyni: 2, hicaz: 1 }, tonic: [50, 57], swing: 0.3,
    forms: ['I4 V8 C8 V8 S8 C8 O4', 'I4 V8 C8 N4 V8 S8 K4 C8 O4', 'I4 C8 V8 S8 C8 V8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const pick = song.dice('arrangement');
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.36, centre: 10, range: 7, breath: 0.55, syncopation: 0.35 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.3, centre: 12, range: 6, pattern: 'a a b c', breath: 0.45, syncopation: 0.3 });
    const solo = composeTheme(song.dice('solo'), { ...theme, bars: 8, chord: at('solo'), density: 0.58, centre: 7, range: 9, breath: 0.4 });

    const kit = song.track('kit', { instrument: 'drums', gain: -3, reverb: 0.12, inserts: [{ type: 'shelf', hz: 5000, db: 4 }] });
    const keys = song.track('keys', { instrument: 'rhodes', gain: -3, reverb: 0.25, inserts: [{ type: 'ensemble', rate: 0.75, depth: 2.2, tremolo: 0.3 }] });
    const low = song.track('bass', { instrument: 'uprightBass', gain: -2 });
    const pad = song.track('pad', { instrument: 'warmPad', gain: -15, reverb: 0.5, inserts: [{ type: 'ensemble', rate: 0.3, depth: 5 }] });
    const ney = song.track('ney', { instrument: 'ney', gain: -3.5, pan: 0.12, reverb: 0.5, echo: 0.25 });
    const [second, manner] = pick.pick([['oud', 'oud'], ['nylonGuitar', 'plain'], ['vibraphone', 'plain'], ['oud', 'oud']] as const);
    const plucked = song.track('plucked', { instrument: second, gain: -2.5, pan: -0.3, reverb: 0.35, echo: 0.2 });
    const bells = song.track('bells', { instrument: 'vibraphone', gain: -9, pan: 0.45, reverb: 0.5, echo: 0.3 });
    const comp = pick.pick(['x-----x---x-----', 'x---------x-----', 'x-------..x---x-', '..x-----x-----x-']);
    const beat = pick.pick([
      { kickSoft: 'X......x..X.....', snareSoft: '....X.......X...' }, { kickSoft: 'X.........x.....', snareSoft: '....X.......X..o' }, { kickSoft: 'X..x......X..x..', rim: '....X.......X...' },
    ]);
    shore(song);

    for (const s of plan.sections) {
      const quiet = s.kind === 'break' || s.kind === 'intro' || s.kind === 'outro';
      chords(song, keys, s, { pattern: quiet ? 'x---------------' : comp, centre: 59, count: 4, rich: true, strum: quiet ? 0.035 : 0.014, loud: 0.8, loose: 0.012, lag: 0.012 });
      if (!quiet) {
        drums(song, kit, s, beat, { loud: 0.85, loose: 0.006, lag: 0.018 });
        drums(song, kit, s, { hat: 'x.o.x.oox.o.x.o.', shaker: s.kind === 'chorus' ? '..x...x...x...x.' : '................' }, { loud: 0.9, loose: 0.008, lag: 0.008 });
        bass(song, low, s, { patterns: ['r-----r---f---a-', 'r-------r-..s-a-'], low: 33, loose: 0.01, lag: 0.012 });
      } else if (s.kind !== 'intro') bass(song, low, s, { patterns: ['r---------------'], low: 33 });
      if (s.kind === 'chorus' || quiet) chords(song, pad, s, { pattern: 'x---------------', centre: 60, count: 3 });
      if (s.kind === 'chorus' || s.kind === 'outro') arpeggio(song, bells, s, { order: [2, -1, 1, -1, 3, -1, -1, -1], every: 2, centre: 72, rich: true, loud: 0.8, length: 3 });

      if (s.kind === 'verse') {
        perform(song, ney, s, verse, { manner: 'wind', loud: 0.85, loose: 0.02, lag: 0.03, ornament: 0.8 });
        if (s.turn) perform(song, plucked, s, composeAnswers(song.dice('answers'), { ...theme, bars: 8, chord: at('verse'), density: 0.5, centre: 5, range: 6 }, verse, 6, 0.7), { manner, loud: 0.75, loose: 0.015 });
      } else if (s.kind === 'chorus') perform(song, s.turn % 2 ? plucked : ney, s, chorus, { manner: s.turn % 2 ? manner : 'wind', loud: 0.9, loose: 0.02, lag: 0.025, transpose: s.turn % 2 ? -12 : 0 });
      else if (s.kind === 'solo') perform(song, plucked, s, solo, { manner, loud: 0.9, loose: 0.02, ornament: 1.2 });
      else if (s.kind === 'break') perform(song, ney, s, solo.filter((t) => t.s < s.bars * 16), { manner: 'wind', loud: 0.8, loose: 0.03 });
    }
    song.room = { seconds: 2.4, tone: 0.35, preDelay: 0.025 };
    song.echo = { seconds: song.step * 6, feedback: 0.4, tone: 1800 };
    return song.finish({ fadeOut: 5 });
  },
};
