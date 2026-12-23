/** Free improvisation over a drone and the sea: ney, oud or kemençe, then a slow bendir joins. */
import { bass, chords, composeAnswers, composeTheme, HANDS, perform, usul, type SongStyle, type Tone } from '@kit/music/index.ts';
import type { Rng } from '@contracts';
import { shore } from '../shore.ts';

/** Speech rhythm: some tones wait, some hurry; the grid disappears. */
function free(rng: Rng, tones: readonly Tone[]): Tone[] {
  let push = 0;
  return tones.map((t) => {
    push = push * 0.7 + rng.range(-0.8, 0.8);
    return { ...t, s: Math.max(0, t.s + push), len: t.len * rng.range(0.9, 1.25) };
  }).sort((a, b) => a.s - b.s);
}

export const taksim: SongStyle = {
  id: 'taksim',
  weight: 0.4,
  plan: {
    bpm: [56, 64], meters: { '4/4': 1 }, makams: { ussak: 3, segah: 2, hicaz: 2, rast: 2, saba: 1, huseyni: 2 }, tonic: [50, 57],
    forms: ['I4 S8 V8 S8 C8 O4', 'I4 S8 N4 V8 C8 S8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const pick = song.dice('arrangement');
    const theme = { meter: plan.meter, makam: plan.makam };
    const drone = [[0, 'pow']] as const;
    for (const k of ['intro', 'solo', 'outro'] as const) song.loop(k, drone);
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    // The makam unfolds as it should: low register first, then higher.
    const solos = [0, 1].map((k) => composeTheme(song.dice(`solo${k}`), { ...theme, bars: 8, chord: at('solo'), density: 0.62 + k * 0.1, centre: 6 + k * 4, range: 8, breath: 0.4 }));
    const tune = composeTheme(song.dice('tune'), { ...theme, bars: 8, chord: at('verse'), density: 0.42, centre: 7, range: 7, breath: 0.3 });
    const high = composeTheme(song.dice('high'), { ...theme, bars: 8, chord: at('chorus'), density: 0.4, centre: 9, range: 7, breath: 0.3 });

    const pad = song.track('pad', { instrument: 'stringPad', gain: -16, reverb: 0.6, inserts: [{ type: 'ensemble', rate: 0.25, depth: 5 }, { type: 'lowpass', hz: 3000 }] });
    const bowed = song.track('low', { instrument: 'warmPad', gain: -19, reverb: 0.4 });
    const hand = song.track('hand', { instrument: 'percussion', gain: -9, reverb: 0.4 });
    const low = song.track('bass', { instrument: 'uprightBass', gain: -4, reverb: 0.1 });
    const [a, b] = pick.pick([[['ney', 'wind'], ['oud', 'oud']], [['oud', 'oud'], ['ney', 'wind']], [['kemence', 'bow'], ['kanun', 'kanun']], [['ney', 'wind'], ['kanun', 'kanun']]] as const);
    const first = song.track('first', { instrument: a[0], gain: -1.5, pan: 0.15, reverb: 0.55, echo: 0.15 });
    const second = song.track('second', { instrument: b[0], gain: -2, pan: -0.25, reverb: 0.5, echo: 0.15 });
    shore(song, 1.3);

    for (const s of plan.sections) {
      chords(song, pad, s, { pattern: 'x---------------', centre: 57, count: 3 });
      chords(song, bowed, s, { pattern: 'x---------------', centre: 45, count: 2 });
      if (s.kind === 'verse' || s.kind === 'chorus') {
        usul(song, hand, s, 'sofyan', HANDS.bendir, 0.35, { loud: 0.8, loose: 0.01 });
        bass(song, low, s, { patterns: ['r-------r---f---', 'r-------r-----a-'], low: 33 });
        perform(song, s.kind === 'verse' ? first : second, s, s.kind === 'verse' ? tune : high, { manner: s.kind === 'verse' ? a[1] : b[1], loud: 0.9, loose: 0.02 });
        const other = s.kind === 'verse' ? second : first;
        perform(song, other, s, composeAnswers(song.dice(`answers:${s.kind}`), { ...theme, bars: 8, chord: at(s.kind), density: 0.5, centre: 4, range: 7 }, s.kind === 'verse' ? tune : high, 5, 0.9), { manner: s.kind === 'verse' ? b[1] : a[1], loud: 0.7, loose: 0.02 });
      } else if (s.kind === 'solo') perform(song, s.turn % 2 ? second : first, s, free(song.dice(`free${s.turn}`), solos[s.turn % 2]!), { manner: s.turn % 2 ? b[1] : a[1], ornament: 1.3, loose: 0.03, loud: 0.95 });
    }
    song.room = { seconds: 3.6, tone: 0.35, preDelay: 0.04 };
    song.echo = { seconds: song.step * 5, feedback: 0.3, tone: 1700 };
    return song.finish({ fadeOut: 7 });
  },
};
