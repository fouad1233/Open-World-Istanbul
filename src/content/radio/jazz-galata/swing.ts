/** Medium and up swing: the head twice with a bridge, choruses of solos, four bars for bass, the head again. */
import { composeTheme, perform, type Manner, type SongStyle, type Track } from '@kit/music/index.ts';
import { comp, ride, setChanges, swingEighths, walk } from './combo.ts';

export const swing: SongStyle = {
  id: 'swing',
  weight: 1,
  plan: {
    bpm: [128, 172], meters: { '4/4': 1 }, makams: { nihavent: 3, hicaz: 2, rast: 2, nikriz: 1, karcigar: 1 }, tonic: [55, 60],
    forms: ['I4 V8 V8 B8 V8 S8 S8 C8 S8 S8 S8 C8 S8 N8 V8 B8 V8 O4', 'I8 V8 V8 B8 V8 S8 S8 C8 S8 N8 S8 S8 C8 S8 V8 V8 B8 V8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    setChanges(song);
    const theme = { meter: plan.meter, makam: plan.makam, bars: 8 };
    const chordOf = (kind: 'verse' | 'bridge') => (bar: number) => song.loop(kind)[bar % 8]!;
    const head = composeTheme(song.dice('head'), { ...theme, chord: chordOf('verse'), density: 0.46, centre: 7, range: 8, syncopation: 0.6, breath: 0.3 });
    const middle = composeTheme(song.dice('middle'), { ...theme, chord: chordOf('bridge'), density: 0.38, centre: 8, range: 7, syncopation: 0.4, breath: 0.25 });

    const sax = song.track('sax', { instrument: 'tenorSax', gain: -2, pan: -0.15, reverb: 0.25 });
    const clarinet = song.track('clarinet', { instrument: 'clarinet', gain: -3, pan: 0.2, reverb: 0.25 });
    const vibes = song.track('vibes', { instrument: 'vibraphone', gain: -4, pan: 0.35, reverb: 0.3 });
    const piano = song.track('piano', { instrument: 'piano', gain: -7, pan: 0.3, reverb: 0.22 });
    const low = song.track('bass', { instrument: 'uprightBass', gain: -4, reverb: 0.06 });
    const kit = song.track('kit', { instrument: 'drums', gain: -10, pan: -0.1, reverb: 0.18 });

    const horns: ReadonlyArray<readonly [Track, Manner]> = [[sax, 'wind'], [clarinet, 'clarinet'], [vibes, 'plain'], [piano, 'plain']];
    const order = song.dice('order');
    const leader = order.int(0, 1);
    const soloists = [leader, order.pick([2, 3]), 1 - leader];
    let soloBars = 0;
    for (const s of plan.sections) {
      ride(song, kit, s, s.kind === 'solo' || s.kind === 'chorus' ? 1 : 0.85);
      if (s.kind === 'inter') {
        // The bass takes eight bars while the others only mark the changes.
        const line = composeTheme(song.dice('bass solo'), { ...theme, chord: chordOf('verse'), density: 0.6, centre: 4, range: 11 });
        perform(song, low, s, line, { manner: 'oud', tempered: true, transpose: -24, ornament: 0.4 });
        comp(song, piano, s, 0.5);
        continue;
      }
      walk(song, low, s);
      comp(song, piano, s, s.kind === 'intro' ? 0.95 : 0.7);
      if (s.kind === 'verse' || s.kind === 'bridge') {
        const tune = s.kind === 'verse' ? head : middle;
        const [track, manner] = horns[leader]!;
        perform(song, track, s, tune, { manner, tempered: true, ornament: 0.7, lag: 0.012 });
        if (s.turn >= 3) perform(song, vibes, s, tune, { manner: 'plain', tempered: true, loud: 0.6 });
      } else if (s.kind === 'solo' || s.kind === 'chorus') {
        // A chorus is A A B A: thirty-two bars for one player.
        const who = soloists[Math.floor(soloBars / 32) % soloists.length]!;
        soloBars += s.bars;
        const chord = chordOf(s.kind === 'chorus' ? 'bridge' : 'verse');
        const line = composeTheme(song.dice(`solo:${s.bar}`), { ...theme, chord, density: 0.56 + 0.3 * order.next(), centre: 8, range: 12, syncopation: 0.45, breath: 0.2, pattern: order.pick(['a b a c', 'a as a c', 'a a b c']) });
        const [track, manner] = horns[who]!;
        perform(song, track, s, line, { manner, tempered: true, ornament: 0.8, lag: 0.015 });
      }
    }
    const end = plan.seconds - 0.06;
    for (const p of [0, 4, 7, 10]) piano.notes.push({ t: end, d: 2, p: plan.tonic + plan.makam.tempered[p % 7]!, v: 0.6 });
    kit.notes.push({ t: end, d: 1, p: 0, v: 0.7, hit: 'crash' });
    low.notes.push({ t: end, d: 2, p: plan.tonic - 24, v: 0.9 });
    song.room = { seconds: 1.5, tone: 0.45, preDelay: 0.015 };
    return swingEighths(song.finish(), plan.bpm, plan.bpm > 155 ? 0.7 : 1);
  },
};
