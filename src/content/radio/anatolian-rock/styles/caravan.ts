/** Mid-tempo psychedelia in four: one riff that bass, bağlama and organ play together, then a long solo. */
import { bass, chords, composeAnswers, composeTheme, drums, fill, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';
import { band } from '../band.ts';

export const caravan: SongStyle = {
  id: 'caravan',
  weight: 1,
  plan: {
    bpm: [88, 112], meters: { '4/4': 1 }, makams: { huseyni: 4, ussak: 3, karcigar: 1, hicaz: 2, kurdi: 1 }, tonic: [52, 58], swing: 0.06,
    forms: ['I4 N8 V8 N4 V8 C8 S8 S8 K4 V8 C8 N8 O4', 'K4 N8 V8 C8 N4 V8 C8 S8 B8 S8 N8 O4', 'I4 N8 V8 C8 S8 V8 C8 S8 N8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const pick = song.dice('arrangement');
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    // Riffs stand on the tonic; the other sections move.
    song.loop('inter', [[0, 'pow'], [0, 'pow'], [0, 'pow'], [10, 'pow']]);
    song.loop('solo', pick.pick([[[0, 'min'], [0, 'min'], [10, 'maj'], [0, 'min']], [[0, 'pow'], [0, 'pow'], [0, 'pow'], [0, 'pow']]]));
    const riff = composeTheme(song.dice('riff'), { ...theme, bars: 2, chord: at('inter'), density: 0.55, centre: 1.5, range: 6, pattern: pick.pick(['a c', 'a b']), breath: 0.05, syncopation: 0.3 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.44, centre: 3, range: 6, breath: 0.45, syncopation: 0.15 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.38, centre: 7, range: 6, pattern: 'a a b c', breath: 0.3 });
    const solos = [0, 1, 2].map((k) => composeTheme(song.dice(`solo${k}`), { ...theme, bars: 8, chord: at('solo'), density: 0.62 + k * 0.1, centre: 8 + k * 2, range: 9, breath: 0.35, syncopation: 0.2 }));
    const beat = pick.pick([
      { kickLive: 'X..x..x.X.x...x.', snareLive: '....X..o.o..X...' },
      { kickLive: 'X.....x.x.X.....', snareLive: '....X.......X..o' },
      { kickLive: 'X..x..X...x.x...', snareLive: '....X..o....X.o.' },
    ]);
    const soloists = pick.pick([[b.saz, b.synth], [b.saz, b.saz], [b.synth, b.saz]]);

    for (const s of plan.sections) {
      const quiet = s.kind === 'break' || s.kind === 'bridge';
      const strong = s.kind === 'inter' || s.kind === 'solo' || s.kind === 'chorus';
      if (!quiet) {
        const from = s.kind === 'intro' ? 2 : 0;
        drums(song, b.kit, s, beat, { from, loose: 0.007, lag: 0.006, loud: strong ? 1 : 0.85 });
        drums(song, b.kit, s, strong ? { ride: 'x.x.x.x.x.x.x.x.', hatOpen: '..............x.' } : { hat: 'x.o.x.o.x.o.x.o.' }, { from, loose: 0.006 });
        fill(song, b.kit, s, 'snareLive');
      }
      usul(song, b.hand, s, s.kind === 'break' ? 'ciftetelli' : 'duyek', s.kind === 'break' ? HANDS.darbuka : HANDS.spoons, 0.6, { loud: quiet ? 0.9 : 0.6 });
      drums(song, b.hand, s, { tambourine: '....x..o....x..o' }, { loud: 0.7 });

      const riffs = (put: (tones: typeof riff, round: number) => void): void => {
        for (let bar = 0; bar + 2 <= s.bars; bar += 2) put(riff.map((t) => ({ ...t, s: t.s + bar * plan.meter.steps })), bar / 2);
      };
      if (s.kind === 'inter' || s.kind === 'intro' || s.kind === 'outro' || s.kind === 'break') {
        riffs((tones, round) => {
          perform(song, b.saz, s, tones, { manner: 'baglama', loud: 1, ornament: 0.7 });
          if (s.kind === 'break') return;
          if (s.kind !== 'intro' || round) perform(song, b.bass, s, tones, { manner: 'plain', tempered: true, transpose: -12, loud: 0.95 });
          if (round > 0 && s.kind === 'inter') perform(song, b.organ, s, tones, { manner: 'plain', tempered: true, transpose: 12, loud: 0.8 });
          if (s.turn > 0) perform(song, b.guitar, s, tones, { manner: 'guitar', tempered: true, loud: 0.8 });
        });
      } else {
        bass(song, b.bass, s, { patterns: strong ? ['r-.rs-r-r-.ro-f-', 'r-.rs-r-f-s-r-a-'] : ['r--r--r-..r-f-s-', 'r--r--r-r-s-f-a-'], low: 31, loose: 0.007 });
        chords(song, b.organ, s, { pattern: s.kind === 'solo' ? 'x-----x-..x-..x-' : 'x---------------', centre: 62, loud: 0.8 });
        if (!quiet) chords(song, b.wah, s, { pattern: pick.pick(['..x.xx.x..x.xx.x', 'x.xx..x.x.xx..x.']), centre: 64, strum: 0.006, loud: 0.75, loose: 0.007 });
      }
      if (s.kind === 'verse') {
        // Voice and bağlama tell the same melody, each with its own ornaments.
        perform(song, b.voice, s, verse, { manner: 'voice', loud: 0.95, loose: 0.014 });
        if (s.turn) perform(song, b.acoustic, s, verse, { manner: 'baglama', loud: 0.75 });
        perform(song, b.saz, s, composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: at('verse'), density: 0.6, centre: 7, range: 7 }, verse, 5, 0.9), { manner: 'baglama', loud: 0.8 });
      } else if (s.kind === 'chorus') {
        perform(song, b.voice, s, chorus, { manner: 'voice', loud: 1, loose: 0.012 });
        chords(song, b.choir, s, { pattern: 'x---------------', centre: 64 });
        chords(song, b.guitar, s, { pattern: 'x-------x---x---', centre: 55, count: 2, loud: 0.7 });
        perform(song, b.saz, s, chorus, { manner: 'baglama', loud: 0.7, transpose: 0 });
      } else if (s.kind === 'solo') {
        const who = soloists[s.turn % 2]!;
        perform(song, who, s, solos[s.turn % 3]!, { manner: who === b.synth ? 'synth' : 'baglama', loud: 1, ornament: 1.3, loose: 0.012 });
      } else if (s.kind === 'bridge') {
        perform(song, b.acoustic, s, solos[2]!.filter((t) => t.s < s.bars * 16), { manner: 'baglama', loud: 0.85, ornament: 1.4, loose: 0.02 });
        chords(song, b.choir, s, { pattern: 'x---------------', centre: 60 });
      }
    }
    b.kit.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 1, hit: 'kickLive' }, { t: plan.seconds - 0.02, d: 1, p: 0, v: 0.8, hit: 'crash' });
    b.saz.notes.push({ t: plan.seconds - 0.02, d: 2.4, p: song.key(plan.sections.at(-1)!), v: 0.9 });
    return song.finish();
  },
};
