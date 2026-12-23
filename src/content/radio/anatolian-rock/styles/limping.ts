/** Dances that limp: nine, seven, five and ten eighths, loud drums and a bağlama that never rests. */
import { bass, beatSteps, chords, composeAnswers, composeTheme, drums, fill, HANDS, perform, usul, type DrumPattern, type MeterId, type SongStyle, type UsulId } from '@kit/music/index.ts';
import { band } from '../band.ts';

const GROOVE: Partial<Record<MeterId, { usul: UsulId; kit: DrumPattern; bass: string[] }>> = {
  '9/8': { usul: 'aksak', kit: { kickLive: 'X.......X.....x...', snareLive: '....X.......X...o.', hat: 'x.o.x.o.x.o.x.o.x.' }, bass: ['r---f---r---s-r-a-', 'r---f---r---r-f-s-'] },
  '7/8': { usul: 'devriHindi', kit: { kickLive: 'X.....X.....x.', snareLive: '....o.....X...', hat: 'x.x.x.x.o.x.o.' }, bass: ['r---f-r---s---', 'r---f-r---f-a-'] },
  '7/8b': { usul: 'laz', kit: { kickLive: 'X...X...X.....', snareLive: '....x.....X.X.', hat: 'x.x.x.x.x.x.x.' }, bass: ['r---f---r-s-r-', 'r---f---r-f-a-'] },
  '5/8': { usul: 'turkAksagi', kit: { kickLive: 'X.......x.', snareLive: '....X.....', hat: 'x.x.x.x.x.' }, bass: ['r---f---s-', 'r---f-r-a-'] },
  '10/8': { usul: 'curcuna', kit: { kickLive: 'X.....X...x.........', snareLive: '....o.....X...X..o..', hat: 'x.x.x.x.x.x.x.x.x.x.' }, bass: ['r---f-r---s---r---f-', 'r---f-r---f---s---a-'] },
};

export const limping: SongStyle = {
  id: 'limping',
  weight: 1,
  plan: {
    bpm: [98, 122], meters: { '9/8': 4, '7/8': 3, '7/8b': 1, '5/8': 1, '10/8': 2 }, makams: { huseyni: 4, ussak: 3, karcigar: 2, hicaz: 2, segah: 1, rast: 1 }, tonic: [52, 58],
    forms: ['N8 V8 N8 V8 C8 S8 S8 N8 V8 C8 S8 N8 O4', 'I4 N8 V8 C8 N8 V8 C8 S8 K8 S8 C8 N8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const g = GROOVE[plan.meter.id as MeterId]!;
    const { steps } = plan.meter;
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    song.loop('inter', [[0, 'pow'], [0, 'pow'], [10, 'pow'], [0, 'pow']]);
    const riff = composeTheme(song.dice('riff'), { ...theme, bars: 4, chord: at('inter'), density: 0.66, centre: 4, range: 7, pattern: 'a a b c', breath: 0.05 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.44, centre: 3, range: 6, breath: 0.3 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.42, centre: 7, range: 6, pattern: 'a as b c', breath: 0.25 });
    const solos = [0, 1, 2].map((k) => composeTheme(song.dice(`solo${k}`), { ...theme, bars: 8, chord: at('solo'), density: 0.66 + 0.08 * k, centre: 8 + 2 * k, range: 9, breath: 0.25 }));
    // Chords fall on the beats of the limping metre.
    const beats = beatSteps(plan.meter);
    const offbeat = Array.from({ length: steps }, (_, s) => (beats.includes(s - 2) ? 'x' : '.')).join('');
    const onbeat = Array.from({ length: steps }, (_, s) => (beats.includes(s) ? 'x' : '-')).join('');

    for (const s of plan.sections) {
      const quiet = s.kind === 'break' || s.kind === 'intro';
      const strong = s.kind === 'inter' || s.kind === 'solo' || s.kind === 'chorus';
      if (!quiet) {
        drums(song, b.kit, s, g.kit, { loose: 0.006, loud: strong ? 1 : 0.8 });
        if (strong) drums(song, b.kit, s, { ride: onbeat.replaceAll('-', '.') }, { loud: 0.9 });
        fill(song, b.kit, s, 'snareLive');
        bass(song, b.bass, s, { patterns: g.bass, low: 31, loose: 0.006 });
        chords(song, b.organ, s, { pattern: strong ? onbeat : 'x'.padEnd(steps, '-'), centre: 62, loud: 0.8 });
        chords(song, b.wah, s, { pattern: offbeat, centre: 63, strum: 0.006, loud: 0.8 });
      }
      usul(song, b.hand, s, g.usul, quiet ? HANDS.davul : HANDS.darbuka, quiet ? 0.7 : 0.5, { loud: quiet ? 1 : 0.7 });
      if (s.kind === 'verse') {
        perform(song, b.voice, s, verse, { manner: 'voice', loud: 0.95 });
        perform(song, b.acoustic, s, verse, { manner: 'baglama', loud: 0.7 });
        perform(song, b.saz, s, composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: at('verse'), density: 0.6, centre: 7, range: 7 }, verse, 4, 0.8), { manner: 'baglama', loud: 0.75 });
      } else if (s.kind === 'chorus') {
        perform(song, b.voice, s, chorus, { manner: 'voice' });
        perform(song, b.saz, s, chorus, { manner: 'baglama', loud: 0.75 });
        chords(song, b.choir, s, { pattern: 'x'.padEnd(steps, '-'), centre: 64 });
      } else if (s.kind === 'solo') {
        const who = s.turn % 2 ? b.synth : b.saz;
        perform(song, who, s, solos[s.turn % 3]!, { manner: who === b.synth ? 'synth' : 'baglama', ornament: 1.2 });
      } else {
        for (let bar = 0; bar + 4 <= s.bars; bar += 4) {
          const tones = riff.map((t) => ({ ...t, s: t.s + bar * steps }));
          perform(song, s.kind === 'break' ? b.acoustic : b.saz, s, tones, { manner: 'baglama', ornament: 0.8 });
          if (strong && (bar || s.turn)) perform(song, b.organ, s, tones, { manner: 'plain', tempered: true, transpose: 12, loud: 0.75 });
          if (strong && s.turn > 1) perform(song, b.synth, s, tones, { manner: 'synth', loud: 0.7 });
        }
      }
    }
    b.kit.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 1, hit: 'kickLive' }, { t: plan.seconds - 0.02, d: 1, p: 0, v: 0.8, hit: 'crash' });
    b.saz.notes.push({ t: plan.seconds - 0.02, d: 2.4, p: song.key(plan.sections.at(-1)!), v: 0.9 });
    return song.finish();
  },
};
