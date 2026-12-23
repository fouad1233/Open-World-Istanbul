/** Deep house: swinging sixteenths, electric piano chords with a seventh off the beat, a round bass and a looped vocal chop. */
import { bass, chords, composeTheme, drums, perform, type SongStyle, type Vowel } from '@kit/music/index.ts';

export const house: SongStyle = {
  id: 'house',
  weight: 0.8,
  plan: {
    bpm: [120, 124], meters: { '4/4': 1 }, makams: { nihavent: 3, kurdi: 2, rast: 1 }, tonic: [54, 60], swing: 0.14,
    forms: ['I8 V16 C16 K8 V8 C16 O8', 'I8 V8 P8 C16 B8 C16 C8 O8'],
  },
  arrange(song) {
    const { plan } = song;
    const kit = song.track('kit', { instrument: 'drums', gain: -6, reverb: 0.05 });
    const tops = song.track('tops', { instrument: 'drums', gain: -10, pan: -0.2, reverb: 0.12 });
    const low = song.track('bass', { instrument: 'synthBass', gain: -7, duck: 0.55 });
    const keys = song.track('rhodes', { instrument: 'rhodes', gain: -6, pan: -0.15, reverb: 0.3, echo: 0.2, duck: 0.5 });
    const piano = song.track('piano', { instrument: 'piano', gain: -8, pan: 0.2, reverb: 0.3, duck: 0.4 });
    const vox = song.track('vox', { instrument: 'chop', gain: -9, reverb: 0.3, echo: 0.45, duck: 0.3 });
    const strings = song.track('strings', { instrument: 'stringPad', gain: -12, reverb: 0.45, duck: 0.7 });

    const pick = song.dice('parts');
    const comp = pick.pick(['...x..x....x..x.', '..x...x...x..x..', 'x..x..x...x.....']);
    const line = pick.pick([['..r...r...r..o..', '..r...r.r...f.a.'], ['r..r..o...r..f..', '..r...r...rr..a.']]);
    const hook = composeTheme(song.dice('hook'), { meter: plan.meter, makam: plan.makam, bars: 2, chord: (b) => song.loop('chorus')[b]!, density: 0.4, centre: 7, range: 5, pattern: 'a b', breath: 0.3, syncopation: 0.5 });
    const sing = song.dice('vowels');
    const vowels: Vowel[] = Array.from({ length: 6 }, () => sing.pick<Vowel>(['a', 'o', 'e', 'u', 'i']));
    song.loop('verse');
    for (const kind of ['intro', 'pre', 'chorus', 'break', 'bridge', 'outro'] as const) song.loop(kind, song.loop('verse'));

    for (const s of plan.sections) {
      const full = s.kind === 'chorus';
      const thin = s.kind === 'break' || s.kind === 'bridge';
      if (!thin) {
        drums(song, kit, s, { kick: 'X...X...X...X...', clap: s.kind === 'intro' ? '................' : '....x.......x...' }, { loose: 0.002 });
        drums(song, tops, s, { hat: 'xo.oxo.oxo.oxo.o', hatOpen: full || s.kind === 'pre' ? '..x...x...x...x.' : '................', shaker: full ? 'ooxoooxoooxoooxo' : '................' }, { loud: 0.55 + 0.45 * s.energy });
      } else drums(song, tops, s, { snap: '....x.......x...', shaker: '..o...o...o...o.' }, { loud: 0.8 });
      if (s.kind !== 'intro' && !thin) bass(song, low, s, { patterns: line, low: 33, short: 0.75 });
      chords(song, keys, s, { pattern: thin ? 'x---------------' : comp, centre: 64, count: 4, rich: true, loud: thin ? 0.75 : 0.9 });
      if (full) chords(song, piano, s, { pattern: 'x..x..x...x..x..', centre: 72, loud: 0.7 });
      if (thin || full) chords(song, strings, s, { pattern: 'x---------------', centre: 67, rich: true, loud: 0.7 });
      if (full || s.kind === 'pre' || thin) {
        for (let b = 0; b + 2 <= s.bars; b += 2) {
          if (thin && b % 4) continue;
          perform(song, vox, s, hook.map((t) => ({ ...t, s: t.s + b * 16 })), { manner: 'chop', tempered: true, vowels });
        }
      }
    }
    song.room = { seconds: 1.9, tone: 0.6 };
    song.echo = { seconds: song.step * 3, feedback: 0.36, tone: 3000 };
    return song.finish({ fadeOut: 4 });
  },
};
