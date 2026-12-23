/** Wedding party in nine: clarinet, darbuka solo, accordion and brass, everybody claps. */
import { bass, chords, composeAnswers, composeTheme, drums, fill, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';

export const roman: SongStyle = {
  id: 'roman',
  weight: 0.5,
  plan: {
    // The quarter is counted; the eighth of the nine runs at 210 to 250.
    bpm: [108, 126], meters: { '9/8': 1 }, makams: { hicaz: 3, nihavent: 2, karcigar: 1, rast: 2, nikriz: 1 }, tonic: [55, 61],
    forms: ['K2 N8 V8 C8 N8 V8 C8 S8 K4 N8 C8 C8 O4', 'N8 V8 C8 N4 S8 K4 V8 C8 N8 S8 C8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const pick = song.dice('arrangement');
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const riff = composeTheme(song.dice('riff'), { ...theme, bars: 4, chord: at('inter'), density: 0.6, centre: 6, range: 7, pattern: pick.pick(['a a b c', 'a as a c']), breath: 0.1 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.42, centre: 3, range: 6, breath: 0.35 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.46, centre: 7, range: 7, pattern: 'a a b c', breath: 0.25 });
    const solos = [0, 1].map((k) => composeTheme(song.dice(`solo${k}`), { ...theme, bars: 8, chord: at('solo'), density: 0.8, centre: 9, range: 11, breath: 0.25 }));

    const hand = song.track('hand', { instrument: 'percussion', gain: -3, reverb: 0.12, inserts: [{ type: 'shelf', hz: 4500, db: 3 }] });
    const kit = song.track('kit', { instrument: 'drums', gain: -7, reverb: 0.08 });
    const low = song.track('bass', { instrument: 'electricBass', gain: -4 });
    const clarinet = song.track('clarinet', { instrument: 'clarinet', gain: -2, reverb: 0.2, echo: 0.12 });
    const lead = song.track('lead', { instrument: 'singer', gain: -2.5, reverb: 0.2, inserts: [{ type: 'highpass', hz: 150 }, { type: 'peak', hz: 3000, q: 0.8, db: 3 }] });
    const box = song.track('accordion', { instrument: 'accordion', gain: -11, pan: -0.35, reverb: 0.18 });
    const brass = song.track('brass', { instrument: 'brass', gain: -9, pan: 0.3, reverb: 0.22 });
    const cumbus = song.track('cumbus', { instrument: 'cumbus', gain: -8, pan: 0.45, reverb: 0.12 });
    const violin = song.track('violin', { instrument: 'violin', gain: -6, pan: -0.2, reverb: 0.25 });

    for (const s of plan.sections) {
      const e = s.energy;
      const alone = s.kind === 'break';
      usul(song, hand, s, 'roman', HANDS.darbuka, alone ? 1 : 0.4 + 0.5 * e, { loud: alone ? 1 : 0.65 + 0.35 * e });
      drums(song, kit, s, { clap: 'x...x...x...x.....', tambourine: 'o.x.o.x.o.x.o.x.o.' }, { loud: alone ? 0.8 : 0.5 + 0.4 * e });
      if (alone) continue;
      drums(song, kit, s, { kick: 'X.......X...x.....', hat: '..x...x...x...x.x.' }, { loud: 0.8 });
      bass(song, low, s, { patterns: ['r---f---r---f---a-', 'r---f---r---r-f-a-'], low: 33 });
      chords(song, box, s, { pattern: '..x...x...x...x.x.', centre: 64, loud: 0.8 });
      const twice = (put: (shift: number, round: number) => void): void => {
        for (let b = 0; b + 4 <= s.bars; b += 4) put(b * plan.meter.steps, b / 4);
      };
      if (s.kind === 'inter' || s.kind === 'intro' || s.kind === 'outro') {
        twice((shift, round) => {
          const tones = riff.map((t) => ({ ...t, s: t.s + shift }));
          perform(song, clarinet, s, tones, { manner: 'clarinet' });
          perform(song, violin, s, tones, { manner: 'bow', loud: 0.8 });
          if (round || s.turn) perform(song, cumbus, s, tones, { manner: 'baglama', loud: 0.9, ornament: 0.6 });
        });
      } else if (s.kind === 'verse') {
        perform(song, lead, s, verse, { manner: 'voice', loud: 0.9 });
        perform(song, clarinet, s, composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: at('verse'), density: 0.7, centre: 9, range: 7 }, verse, 5, 1), { manner: 'clarinet', loud: 0.85 });
      } else if (s.kind === 'chorus') {
        perform(song, lead, s, chorus, { manner: 'voice' });
        perform(song, violin, s, chorus, { manner: 'bow', loud: 0.75 });
        chords(song, brass, s, { pattern: 'x.....x.x...x-x...', centre: 64, loud: 0.95 });
      } else {
        perform(song, clarinet, s, solos[s.turn % 2]!, { manner: 'clarinet', loud: 1, ornament: 1.6 });
        chords(song, brass, s, { pattern: 'x.................', centre: 64, loud: 0.8 });
      }
      if (s.kind !== 'outro') fill(song, kit, s, 'snare', false);
    }
    hand.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 1, hit: 'dum' }, { t: plan.seconds - 0.02, d: 1, p: 0, v: 0.7, hit: 'crash' });
    song.room = { seconds: 1.3, tone: 0.65 };
    song.echo = { seconds: song.step * 4, feedback: 0.25, tone: 3500 };
    return song.finish();
  },
};
