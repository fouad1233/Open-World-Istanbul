/** A slow, wide lament: organ drone, mey and acoustic bağlama, then the fuzz arrives with half-time drums. */
import { bass, chords, composeAnswers, composeTheme, drums, fill, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';
import { band } from '../band.ts';

export const steppe: SongStyle = {
  id: 'steppe',
  weight: 0.5,
  plan: {
    bpm: [66, 78], meters: { '4/4': 1 }, makams: { ussak: 3, huseyni: 3, hicaz: 2, saba: 1, kurdi: 1 }, tonic: [50, 56],
    forms: ['I4 V8 N4 V8 C8 S8 C8 O4', 'I8 V8 C8 S8 V8 S8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    song.room = { seconds: 3, tone: 0.4, preDelay: 0.03 };
    const mey = song.track('mey', { instrument: 'mey', gain: -3, pan: 0.12, reverb: 0.4, echo: 0.2 });
    const drone = song.track('drone', { instrument: 'warmPad', gain: -11, reverb: 0.4, inserts: [{ type: 'phaser', rate: 0.08, depth: 0.7 }, { type: 'ensemble', rate: 0.3, depth: 5 }] });
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const free = composeTheme(song.dice('free'), { ...theme, bars: 4, chord: at('intro'), density: 0.6, centre: 5, range: 8, breath: 0.25 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.5, centre: 3, range: 6, breath: 0.4 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.46, centre: 7, range: 7, pattern: 'a as b c', breath: 0.25 });
    const solos = [0, 1].map((k) => composeTheme(song.dice(`solo${k}`), { ...theme, bars: 8, chord: at('solo'), density: 0.78, centre: 8 + k, range: 10, breath: 0.3 }));
    for (const s of plan.sections) {
      const full = s.kind === 'chorus' || s.kind === 'solo';
      const open = s.kind === 'intro' || (s.kind === 'verse' && s.turn === 0);
      chords(song, drone, s, { pattern: 'x---------------', centre: 55, count: 2 });
      if (open) usul(song, b.hand, s, 'sofyan', HANDS.bendir, 0.3, { loud: 0.8 });
      else {
        drums(song, b.kit, s, { kickLive: full ? 'X.....x...X...x.' : 'X.........x.....', snareLive: '........X......o', ride: 'x...x...x...x...', hat: '..x...x...x...x.' }, { loud: full ? 1 : 0.7, loose: 0.009, lag: 0.008 });
        fill(song, b.kit, s, 'snareLive');
        bass(song, b.bass, s, { patterns: ['r-----r---f-s-a-', 'r-----r-----f-a-'], low: 31 });
        chords(song, b.organ, s, { pattern: 'x---------------', centre: 65, loud: full ? 0.95 : 0.75 });
      }
      if (s.kind === 'verse') {
        perform(song, b.voice, s, verse, { manner: 'voice', loud: 0.92, loose: 0.02, lag: 0.015 });
        perform(song, b.acoustic, s, composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: at('verse'), density: 0.6, centre: 5, range: 7 }, verse, 4, 1), { manner: 'baglama', loud: 0.9 });
      } else if (s.kind === 'chorus') {
        perform(song, b.voice, s, chorus, { manner: 'voice', loose: 0.015 });
        chords(song, b.choir, s, { pattern: 'x---------------', centre: 65 });
        chords(song, b.guitar, s, { pattern: 'x-------x-------', centre: 53, count: 2, loud: 0.85 });
        perform(song, mey, s, chorus.filter((t) => t.len >= 2), { manner: 'wind', loud: 0.6 });
      } else if (s.kind === 'solo') perform(song, b.saz, s, solos[s.turn % 2]!, { manner: 'baglama', ornament: 1.4, loose: 0.018 });
      else {
        for (let bar = 0; bar + 4 <= s.bars; bar += 4) {
          const tones = free.map((t) => ({ ...t, s: t.s + bar * 16 }));
          if (bar) perform(song, b.acoustic, s, tones, { manner: 'baglama', loud: 0.9, ornament: 1.3, loose: 0.025 });
          else perform(song, mey, s, tones, { manner: 'wind', loud: 0.95, ornament: 1.3, loose: 0.03 });
        }
      }
    }
    b.acoustic.notes.push({ t: plan.seconds - 0.02, d: 2.4, p: song.key(plan.sections.at(-1)!), v: 0.8 });
    return song.finish();
  },
};
