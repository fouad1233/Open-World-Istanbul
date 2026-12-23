/** Late-night ballad: brushes, a breathy tenor saxophone, the vibraphone answering in the gaps. */
import { chords, composeAnswers, composeTheme, drums, perform, type SongStyle } from '@kit/music/index.ts';
import { setChanges, swingEighths } from './combo.ts';

export const ballad: SongStyle = {
  id: 'ballad',
  weight: 0.55,
  plan: {
    bpm: [64, 78], meters: { '4/4': 1 }, makams: { nihavent: 3, hicaz: 2, rast: 1 }, tonic: [53, 58],
    forms: ['I4 V8 V8 B8 V8 S8 B8 V8 O4', 'I8 V8 B8 V8 S8 S8 V8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    setChanges(song);
    const theme = { meter: plan.meter, makam: plan.makam, bars: 8 };
    const a = { ...theme, chord: (b: number) => song.loop('verse')[b % 8]! };
    const b = { ...theme, chord: (x: number) => song.loop('bridge')[x % 8]! };
    const head = composeTheme(song.dice('head'), { ...a, density: 0.28, centre: 5, range: 8, breath: 0.4 });
    const middle = composeTheme(song.dice('middle'), { ...b, density: 0.32, centre: 7, range: 7, breath: 0.35 });

    const sax = song.track('sax', { instrument: 'tenorSax', gain: -1, pan: -0.1, reverb: 0.4, echo: 0.08 });
    const vibes = song.track('vibes', { instrument: 'vibraphone', gain: -6, pan: 0.4, reverb: 0.4 });
    const piano = song.track('piano', { instrument: 'piano', gain: -8, pan: 0.25, reverb: 0.3 });
    const low = song.track('bass', { instrument: 'uprightBass', gain: -4, reverb: 0.1 });
    const kit = song.track('kit', { instrument: 'drums', gain: -9, reverb: 0.25 });

    for (const s of plan.sections) {
      drums(song, kit, s, { brush: 'o...x...o...x.o.', hat: '....o.......o...', kickSoft: 'o.......o.......' }, { loud: 0.8, loose: 0.012 });
      chords(song, piano, s, { pattern: 'x-------x-----x-', centre: 60, count: 4, strum: 0.035, loud: 0.75 });
      for (let bar = 0; bar < s.bars; bar++) {
        const [root] = song.chord(s, bar);
        const p = 31 + ((((song.key(s) + root - 31) % 12) + 12) % 12);
        low.notes.push({ t: song.time(s, bar * 16), d: song.step * 9, p, v: 0.8 }, { t: song.time(s, bar * 16 + 10), d: song.step * 5, p: p + 7 > 45 ? p - 5 : p + 7, v: 0.65 });
      }
      if (s.kind === 'intro' || s.kind === 'outro') continue;
      const tune = s.kind === 'bridge' ? middle : head;
      if (s.kind === 'solo') {
        const line = composeTheme(song.dice(`solo${s.turn}`), { ...a, density: 0.55, centre: 9, range: 11, syncopation: 0.3 });
        perform(song, s.turn % 2 ? vibes : piano, s, line, { manner: 'plain', tempered: true, loud: 1 });
      } else {
        perform(song, sax, s, tune, { manner: 'wind', tempered: true, lag: 0.03, loose: 0.02 });
        perform(song, vibes, s, composeAnswers(song.dice(`answers${s.bar}`), { ...(s.kind === 'bridge' ? b : a), density: 0.5, centre: 10, range: 6 }, tune, 6, 0.7), { manner: 'plain', tempered: true, loud: 0.75 });
      }
    }
    for (const p of [0, 2, 4]) vibes.notes.push({ t: plan.seconds - 1.2, d: 2.5, p: plan.tonic + 12 + plan.makam.tempered[p]!, v: 0.6 });
    song.room = { seconds: 2.4, tone: 0.4, preDelay: 0.03 };
    song.echo = { seconds: song.step * 3, feedback: 0.2, tone: 2000 };
    return swingEighths(song.finish({ fadeOut: 2 }), plan.bpm, 1);
  },
};
