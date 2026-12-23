/** Nine and seven: a piano ostinato that limps on purpose, darbuka beside the ride, clarinet and saxophone in makam. */
import { bass, chords, composeTheme, drums, HANDS, perform, usul, type SongStyle, type UsulId } from '@kit/music/index.ts';
import { setChanges } from './combo.ts';

export const aksak: SongStyle = {
  id: 'aksak',
  weight: 0.55,
  plan: {
    bpm: [96, 118], meters: { '9/8': 2, '7/8': 1 }, makams: { karcigar: 3, hicaz: 2, nikriz: 2 }, tonic: [55, 59],
    forms: ['I8 V8 V8 B8 S8 S8 S8 B8 V8 V8 O4', 'I4 V8 B8 S8 S8 S8 S8 K4 V8 B8 O8'],
  },
  arrange(song) {
    const { plan } = song;
    setChanges(song);
    const nine = plan.meter.id === '9/8';
    const cycle: UsulId = nine ? 'aksak' : 'devriHindi';
    const vamp = nine ? 'x...x.....x.x.....' : 'x.....x...x...';
    const line = nine ? ['r---f---r---o-f---', 'r---f---r---s-r---'] : ['r-----f---o---', 'r-----s---f---'];
    const theme = { meter: plan.meter, makam: plan.makam, bars: 8 };
    const chordOf = (kind: 'verse' | 'bridge') => (bar: number) => song.loop(kind)[bar % 8]!;
    const head = composeTheme(song.dice('head'), { ...theme, chord: chordOf('verse'), density: 0.48, centre: 7, range: 8, breath: 0.25 });
    const middle = composeTheme(song.dice('middle'), { ...theme, chord: chordOf('bridge'), density: 0.42, centre: 9, range: 7 });

    const clarinet = song.track('clarinet', { instrument: 'clarinet', gain: -3, pan: 0.2, reverb: 0.25 });
    const sax = song.track('sax', { instrument: 'tenorSax', gain: -3, pan: -0.2, reverb: 0.25 });
    const piano = song.track('piano', { instrument: 'piano', gain: -8, pan: 0.3, reverb: 0.2 });
    const low = song.track('bass', { instrument: 'uprightBass', gain: -4 });
    const kit = song.track('kit', { instrument: 'drums', gain: -10, reverb: 0.15 });
    const hand = song.track('darbuka', { instrument: 'percussion', gain: -8, pan: -0.35, reverb: 0.2 });

    for (const s of plan.sections) {
      usul(song, hand, s, cycle, HANDS.darbuka, 0.25 + 0.4 * s.energy, { loud: 0.85 });
      drums(song, kit, s, { ride: 'x.x.', hat: nine ? '....x.......x.....' : '......x...x...', rim: nine ? '................x.' : '............x.' }, { loud: 0.65 });
      if (s.kind !== 'break') {
        bass(song, low, s, { patterns: line, low: 31 });
        chords(song, piano, s, { pattern: vamp, centre: 60, count: 4, loud: 0.7 });
      }
      if (s.kind === 'verse') {
        perform(song, clarinet, s, head, { manner: 'clarinet', tempered: true });
        if (s.turn) perform(song, sax, s, head.map((t) => ({ ...t, deg: t.deg - 7 })), { manner: 'wind', tempered: true, loud: 0.75 });
      } else if (s.kind === 'bridge') perform(song, sax, s, middle, { manner: 'wind', tempered: true });
      else if (s.kind === 'solo') {
        const solo = composeTheme(song.dice(`solo${s.turn}`), { ...theme, chord: chordOf('verse'), density: 0.6 + 0.08 * s.turn, centre: 8, range: 12, syncopation: 0.3 });
        const first = s.turn < 2;
        perform(song, first ? sax : clarinet, s, solo, { manner: first ? 'wind' : 'clarinet', tempered: true, ornament: 1.2 });
      }
    }
    song.room = { seconds: 1.5, tone: 0.45 };
    return song.finish({ fadeOut: 2 });
  },
};
