/** Club pop around 118 beats: verses over pads and bass, a chorus with strings, a string riff in between. */
import { arpeggio, bass, chords, composeAnswers, composeTheme, drums, fill, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';

export const dance: SongStyle = {
  id: 'dance',
  weight: 1,
  plan: {
    bpm: [112, 126], meters: { '4/4': 1 }, makams: { kurdi: 3, nihavent: 3, hicaz: 2, muhayyerKurdi: 2 }, tonic: [55, 61],
    forms: ['I8 V8 P4 C8 N8 V8 P4 C8 S8 B4 C8+2 C8 O4', 'I4 N8 V8 P4 C8 N4 V8 P4 C8 K4 C8+1 C8 O4', 'I8 V8 C8 N8 V8 C8 B8 S8 C8+2 C8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const pick = song.dice('arrangement');
    const theme = { meter: plan.meter, makam: plan.makam, range: 6 };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.5, centre: 3, breath: 0.45, syncopation: 0.35 });
    const pre = composeTheme(song.dice('pre'), { ...theme, bars: 4, chord: at('pre'), density: 0.42, centre: 5, pattern: 'a as b c', breath: 0.2 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.44, centre: 7, range: 7, pattern: pick.pick(['a a b c', 'a as a c', 'a b a c']), breath: 0.35, syncopation: 0.4 });
    const riff = composeTheme(song.dice('riff'), { ...theme, bars: 4, chord: at('inter'), density: 0.66, centre: 7, range: 7, pattern: pick.pick(['a as ass c', 'a a b c', 'a b a c']), breath: 0.12 });
    const solo = composeTheme(song.dice('solo'), { ...theme, bars: 8, chord: at('solo'), density: 0.72, centre: 8, range: 9, breath: 0.25, syncopation: 0.2 });

    const kit = song.track('kit', { instrument: 'drums', gain: -5.5, reverb: 0.05 });
    const hand = song.track('hand', { instrument: 'percussion', gain: -8, reverb: 0.1, inserts: [{ type: 'shelf', hz: 5000, db: 2 }] });
    const low = song.track('bass', { instrument: pick.pick(['synthBass', 'synthBass', 'electricBass'] as const), gain: -4, duck: 0.55 });
    const pad = song.track('pad', { instrument: 'warmPad', gain: -13, reverb: 0.4, duck: 0.5, inserts: [{ type: 'ensemble', rate: 0.5, depth: 3 }, { type: 'highpass', hz: 180 }] });
    const stab = song.track('stab', { instrument: 'synthStab', gain: -13, reverb: 0.25, duck: 0.35, inserts: [{ type: 'ensemble', rate: 0.8, depth: 2 }, { type: 'highpass', hz: 220 }] });
    const arp = song.track('arp', { instrument: pick.pick(['synthPluck', 'kanun', 'marimba'] as const), gain: -12, pan: 0.35, reverb: 0.25, echo: 0.3, duck: 0.3 });
    const guitar = song.track('guitar', { instrument: 'steelGuitar', gain: -13, pan: -0.45, reverb: 0.15, inserts: [{ type: 'highpass', hz: 200 }] });
    const lead = song.track('lead', { instrument: 'singer', gain: -2, reverb: 0.22, echo: 0.14, inserts: [{ type: 'highpass', hz: 150 }, { type: 'peak', hz: 3000, q: 0.8, db: 3 }] });
    const choir = song.track('choir', { instrument: 'choir', gain: -13, reverb: 0.4, inserts: [{ type: 'ensemble', rate: 0.6, depth: 4 }] });
    const strings = song.track('strings', { instrument: 'strings', gain: -5, pan: 0.12, reverb: 0.35, inserts: [{ type: 'ensemble', rate: 0.7, depth: 5, mix: 0.4 }, { type: 'highpass', hz: 190 }] });
    const lowStrings = song.track('lowStrings', { instrument: 'strings', gain: -9, pan: -0.25, reverb: 0.3 });
    const solist = pick.pick([['clarinet', 'clarinet'], ['kanun', 'kanun'], ['electricBaglama', 'baglama'], ['violin', 'bow']] as const);
    const soloist = song.track('solo', { instrument: solist[0], gain: -3.5, pan: -0.1, reverb: 0.28, echo: 0.2, inserts: solist[0] === 'electricBaglama' ? [{ type: 'amp', drive: 5, tone: 5000 }] : [] });
    const chop = song.track('chop', { instrument: 'chop', gain: -11, pan: 0.4, reverb: 0.3, echo: 0.45 });

    const groove = pick.pick(['duyek', 'ciftetelli', 'malfuf'] as const);
    const bassLine = pick.pick([['..r-..r-..r-..r-'], ['r-.rr-.r', 'r-.rr-.a'], ['r-o-r-o-r-o-r-o-'], ['r--r--r-r--r--f-', 'r--r--r-r-o-a-a-']]);
    for (const s of plan.sections) {
      const e = s.energy;
      const full = s.kind === 'chorus' || s.kind === 'inter' || s.kind === 'solo';
      const quiet = s.kind === 'bridge' || s.kind === 'break';
      if (!quiet) {
        const start = s.kind === 'intro' ? s.bars / 2 : 0;
        const stop = s.kind === 'pre' ? s.bars - 1 : s.bars;
        drums(song, kit, s, { kick: 'X...X...X...X...' }, { from: start, to: stop });
        drums(song, kit, s, { hat: full ? 'o.X.o.X.o.X.o.Xo' : '..x...x...x...x.', clap: '....X.......X...' }, { from: start, to: stop, loud: 0.7 + 0.3 * e });
        if (full) drums(song, kit, s, { hatOpen: '..x...x...x...x.', shaker: 'ooxoooxoooxoooxo', snare: '....o.......o...' }, { loud: 0.75 });
        bass(song, low, s, { patterns: s.kind === 'pre' ? ['r-------r-------'] : bassLine, low: 33, from: start });
      }
      if (s.kind !== 'break') usul(song, hand, s, groove, HANDS.darbuka, quiet ? 0.1 : e, { loud: quiet ? 0.55 : 0.6 + 0.4 * e });
      if (full) drums(song, hand, s, { tambourine: '....x.......x..o' }, { loud: 0.7 });
      chords(song, pad, s, { pattern: 'x---------------', centre: 60, count: 3, loud: 0.9 });
      if (full) chords(song, stab, s, { pattern: groove === 'malfuf' ? 'x..x..x.x..x..x.' : '..x-..x-..x-..xx', centre: 66, loud: 0.9 });
      if (!quiet && s.kind !== 'intro') chords(song, guitar, s, { pattern: 'x.x.xxx.x.x.xxx.', centre: 60, count: 4, strum: 0.012, loud: 0.5 + 0.4 * e });
      if (s.kind === 'verse' || s.kind === 'intro' || quiet) arpeggio(song, arp, s, { order: pick.pick([[0, 1, 2, 3], [0, 2, 1, 3, 2, 4], [0, 2, 3, 5, 3, 2]]), every: 2, centre: 69, loud: 0.8 });

      if (s.kind === 'verse') {
        perform(song, lead, s, verse, { manner: 'voice', tempered: true, loud: 0.88, ornament: 0.8 });
        if (s.turn > 0) perform(song, strings, s, composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: at('verse'), density: 0.7, centre: 9 }, verse, 5, 0.8), { manner: 'section', tempered: true, loud: 0.8 });
        else chopsInGaps(verse, (step) => chop.notes.push({ t: song.time(s, step), d: 0.14, p: song.key(s) + 12, v: 0.7, vowel: 'e' }));
      } else if (s.kind === 'pre') {
        perform(song, lead, s, pre, { manner: 'voice', tempered: true, loud: 0.95 });
        chords(song, choir, s, { pattern: 'x---------------', centre: 65, loud: 0.8 });
        for (let k = 0; k < 16; k++) kit.notes.push({ t: song.time(s, (s.bars - 1) * 16 + k), d: 0.1, p: 0, v: 0.3 + k * 0.035, hit: 'snare' });
        kit.notes.push({ t: song.time(s, s.bars * 16) - 2.7, d: 2.7, p: 0, v: 0.7, hit: 'riser' });
      } else if (s.kind === 'chorus') {
        perform(song, lead, s, chorus, { manner: 'voice', tempered: true, loud: 1 });
        chords(song, choir, s, { pattern: 'x---------------', centre: 67 });
        perform(song, strings, s, composeAnswers(song.dice('chorusAnswers'), { ...theme, bars: 8, chord: at('chorus'), density: 0.7, centre: 11 }, chorus, 4, 0.9), { manner: 'section', tempered: true });
        if (s.turn > 0) perform(song, lowStrings, s, chorus, { manner: 'section', tempered: true, loud: 0.8, ornament: 0.3 });
        kit.notes.push({ t: song.time(s, 0), d: 1, p: 0, v: 0.75, hit: 'crash' });
      } else if (s.kind === 'inter' || s.kind === 'intro' || s.kind === 'outro') {
        for (let bar = s.kind === 'intro' ? s.bars - 4 : 0; bar + 4 <= s.bars; bar += 4) {
          const tones = riff.map((t) => ({ ...t, s: t.s + bar * 16 }));
          perform(song, strings, s, tones, { manner: 'section', tempered: true, transpose: 0 });
          perform(song, lowStrings, s, tones, { manner: 'section', tempered: true, transpose: -12, loud: 0.85 });
          if (s.kind === 'inter' && bar > 0) perform(song, soloist, s, tones, { manner: solist[1], loud: 0.8, tempered: solist[1] === 'kanun' });
        }
      } else if (s.kind === 'solo') perform(song, soloist, s, solo, { manner: solist[1], loud: 0.95, ornament: 1.2 });
      else {
        // Bridge and break: the chorus once more, half asleep, over almost nothing.
        perform(song, lead, s, chorus.filter((t) => t.s < s.bars * 16), { manner: 'voice', tempered: true, loud: 0.75, transpose: s.kind === 'break' ? 0 : -12 });
        chords(song, choir, s, { pattern: 'x---------------', centre: 62 });
        kit.notes.push({ t: song.time(s, s.bars * 16) - 2.7, d: 2.7, p: 0, v: 0.8, hit: 'riser' });
      }
      if (!quiet && s.kind !== 'outro' && s.kind !== 'pre') fill(song, kit, s, 'snare', false);
    }
    kit.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 0.9, hit: 'kick' }, { t: plan.seconds - 0.02, d: 1, p: 0, v: 0.7, hit: 'crash' });
    song.room = { seconds: 1.7, tone: 0.6 };
    song.echo = { seconds: song.step * 6, feedback: 0.35, tone: 3500 };
    return song.finish();
  },
};

/** Short vocal cuts where the singer breathes. */
function chopsInGaps(tune: ReadonlyArray<{ s: number; len: number }>, put: (step: number) => void): void {
  for (const [i, t] of tune.entries()) {
    const next = tune[i + 1]?.s ?? 128;
    if (next - t.s >= 8) for (const k of [5, 6]) put(t.s + k);
  }
}
