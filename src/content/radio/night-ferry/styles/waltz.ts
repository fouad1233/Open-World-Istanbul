/** Slow waltz on an empty deck: nylon guitar, piano or vibraphone, clarinet in the low register. */
import { arpeggio, bass, chords, composeTheme, drums, perform, type SongStyle } from '@kit/music/index.ts';
import { shore } from '../shore.ts';

export const waltz: SongStyle = {
  id: 'waltz',
  weight: 0.5,
  plan: {
    bpm: [76, 96], meters: { '3/4': 3, '6/8': 1 }, makams: { nihavent: 4, hicaz: 1, kurdi: 2, mahur: 1 }, tonic: [50, 57], swing: 0.08,
    forms: ['I8 V16 C16 V16 S16 C16 O8', 'I4 V16 C16 N8 S16 C16 V8 O8'],
  },
  arrange(song) {
    const { plan } = song;
    const pick = song.dice('arrangement');
    const { steps } = plan.meter;
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 16, chord: at('verse'), density: 0.38, centre: 8, range: 7, breath: 0.6 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 16, chord: at('chorus'), density: 0.32, centre: 11, range: 7, pattern: 'a as b c', breath: 0.5 });
    const solo = composeTheme(song.dice('solo'), { ...theme, bars: 16, chord: at('solo'), density: 0.55, centre: 10, range: 9, breath: 0.5 });

    const guitar = song.track('guitar', { instrument: 'nylonGuitar', gain: -4, pan: -0.25, reverb: 0.3 });
    const keys = song.track('keys', { instrument: pick.pick(['piano', 'rhodes', 'vibraphone'] as const), gain: -6, pan: 0.25, reverb: 0.35 });
    const low = song.track('bass', { instrument: 'uprightBass', gain: -2.5, reverb: 0.05 });
    const kit = song.track('kit', { instrument: 'drums', gain: -5, reverb: 0.2 });
    const pad = song.track('pad', { instrument: 'stringPad', gain: -13, reverb: 0.5, inserts: [{ type: 'ensemble', rate: 0.3, depth: 4 }] });
    const [leader, manner] = pick.pick([['clarinet', 'clarinet'], ['ney', 'wind'], ['accordion', 'plain']] as const);
    const lead = song.track('lead', { instrument: leader, gain: -4, reverb: 0.45, echo: 0.15, inserts: [{ type: 'lowpass', hz: 6500 }] });
    shore(song);

    const beat = steps / 3;
    const hold = '-'.repeat(beat - 1);
    for (const s of plan.sections) {
      const still = s.kind === 'intro' || s.kind === 'outro';
      arpeggio(song, guitar, s, { order: steps === 12 && plan.meter.groups.length === 3 ? [0, 2, 3, 2, 3, 2] : [0, 1, 2, 3, 2, 1], every: 2, centre: 57, count: 3, rich: false, loud: 0.8, length: 2.4 });
      chords(song, keys, s, { pattern: still ? `x${'-'.repeat(steps - 1)}` : `.${'.'.repeat(beat - 1)}x${hold}x${hold}`, centre: 62, count: 3, rich: true, strum: 0.02, loud: 0.65, loose: 0.012 });
      if (!still) {
        bass(song, low, s, { patterns: [`r${'-'.repeat(steps - 1)}`, `r${'-'.repeat(steps - beat - 1)}a${hold}`], low: 33 });
        drums(song, kit, s, { kickSoft: `x${'.'.repeat(steps - 1)}`, brush: `${'.'.repeat(beat)}x${'.'.repeat(beat - 1)}x${'.'.repeat(beat - 1)}` }, { loud: 0.8, loose: 0.01 });
        drums(song, kit, s, { ride: `x${'.'.repeat(beat - 1)}x${'.'.repeat(beat - 3)}o.x${'.'.repeat(beat - 1)}` }, { loud: 0.5, loose: 0.01 });
      }
      if (s.kind === 'chorus' || still) chords(song, pad, s, { pattern: `x${'-'.repeat(steps - 1)}`, centre: 62 });
      if (s.kind === 'verse') perform(song, lead, s, verse.filter((t) => t.s < s.bars * steps), { manner, loud: 0.85, loose: 0.025, lag: 0.02, ornament: 0.8 });
      else if (s.kind === 'chorus') perform(song, lead, s, chorus, { manner, loud: 0.9, loose: 0.02, lag: 0.02 });
      else if (s.kind === 'solo') perform(song, keys, s, solo, { manner: 'plain', loud: 0.95, loose: 0.02, transpose: 0 });
    }
    song.room = { seconds: 2.8, tone: 0.4, preDelay: 0.03 };
    song.echo = { seconds: song.step * 4, feedback: 0.3, tone: 1900 };
    return song.finish({ fadeOut: 5 });
  },
};
