/** Belly-dance pop around 100 beats: hicaz, a clarinet or electric bağlama riff, heavy hand percussion, handclaps. */
import { arpeggio, bass, chords, composeAnswers, composeTheme, drums, fill, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';

export const oriental: SongStyle = {
  id: 'oriental',
  weight: 0.9,
  plan: {
    bpm: [94, 108], meters: { '4/4': 1 }, makams: { hicaz: 5, ussak: 2, karcigar: 1, nikriz: 1 }, tonic: [54, 60],
    forms: ['I4 N8 V8 C8 N4 V8 C8 S8 K4 C8 N8 O4', 'I4 N8 V8 P4 C8 N4 V8 P4 C8 S8 C8+1 O4', 'K4 N8 V8 C8 N8 S8 V8 C8 C8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const pick = song.dice('arrangement');
    const theme = { meter: plan.meter, makam: plan.makam };
    const at = (kind: Parameters<typeof song.loop>[0]) => (bar: number) => song.loop(kind)[bar % song.loop(kind).length]!;
    const riff = composeTheme(song.dice('riff'), { ...theme, bars: 4, chord: at('inter'), density: 0.7, centre: 5, range: 7, pattern: pick.pick(['a a b c', 'a as b c', 'a b a c']), breath: 0.1 });
    const verse = composeTheme(song.dice('verse'), { ...theme, bars: 8, chord: at('verse'), density: 0.46, centre: 2, range: 5, breath: 0.45, syncopation: 0.25 });
    const pre = composeTheme(song.dice('pre'), { ...theme, bars: 4, chord: at('pre'), density: 0.38, centre: 5, range: 5, breath: 0.2 });
    const chorus = composeTheme(song.dice('chorus'), { ...theme, bars: 8, chord: at('chorus'), density: 0.5, centre: 6, range: 7, pattern: pick.pick(['a a b c', 'a as ass c']), breath: 0.3, syncopation: 0.2 });
    const solo = composeTheme(song.dice('solo'), { ...theme, bars: 8, chord: at('solo'), density: 0.78, centre: 8, range: 10, breath: 0.3 });

    const kit = song.track('kit', { instrument: 'drums', gain: -6, reverb: 0.06 });
    const hand = song.track('hand', { instrument: 'percussion', gain: -4, reverb: 0.12, inserts: [{ type: 'shelf', hz: 4500, db: 3 }] });
    const davul = song.track('davul', { instrument: 'percussion', gain: -7, pan: -0.2, reverb: 0.2 });
    const lowest = pick.pick(['subBass', 'synthBass', 'electricBass'] as const);
    const low = song.track('bass', { instrument: lowest, gain: lowest === 'subBass' ? -7.5 : -4, duck: 0.35 });
    const pad = song.track('pad', { instrument: 'stringPad', gain: -13, reverb: 0.4, inserts: [{ type: 'ensemble', rate: 0.5, depth: 4 }, { type: 'highpass', hz: 200 }] });
    const pluck = song.track('pluck', { instrument: 'synthPluck', gain: -11, pan: 0.3, reverb: 0.2, echo: 0.3 });
    const strum = song.track('strum', { instrument: pick.pick(['baglamaStrum', 'cumbus', 'nylonGuitar'] as const), gain: -11, pan: -0.4, reverb: 0.15 });
    const lead = song.track('lead', { instrument: 'singer', gain: -2, reverb: 0.22, echo: 0.16, inserts: [{ type: 'highpass', hz: 150 }, { type: 'peak', hz: 3000, q: 0.8, db: 3 }] });
    const [voice, manner] = pick.pick([['clarinet', 'clarinet'], ['electricBaglama', 'baglama'], ['zurna', 'wind'], ['kemence', 'bow']] as const);
    const wind = song.track('wind', { instrument: voice, gain: voice === 'zurna' ? -7 : -3.5, pan: 0.1, reverb: 0.25, echo: 0.15, inserts: voice === 'electricBaglama' ? [{ type: 'amp', drive: 4, tone: 5200 }] : [] });
    const strings = song.track('strings', { instrument: 'strings', gain: -5, pan: -0.1, reverb: 0.35, inserts: [{ type: 'ensemble', rate: 0.7, depth: 5, mix: 0.4 }, { type: 'highpass', hz: 190 }] });
    const kanun = song.track('kanun', { instrument: 'kanun', gain: -8, pan: 0.4, reverb: 0.25 });

    const groove = pick.pick(['ciftetelli', 'duyek', 'malfuf', 'ciftetelli'] as const);
    const bassLine = pick.pick([['r--r--r-r---f-s-'], ['r--r--r---r-r-a-', 'r--r--r-r-r-f-a-'], ['r-----r-r---r---']]);
    for (const s of plan.sections) {
      const e = s.energy;
      const quiet = s.kind === 'break' || s.kind === 'bridge';
      const full = s.kind === 'chorus' || s.kind === 'inter' || s.kind === 'solo';
      usul(song, hand, s, groove, HANDS.darbuka, quiet ? 0.2 : 0.35 + e * 0.6, { loud: 0.6 + 0.4 * e });
      if (!quiet) {
        usul(song, davul, s, groove, HANDS.davul, 0, { loud: full ? 0.95 : 0.6 });
        drums(song, kit, s, { kick: groove === 'malfuf' ? 'X.....x.X.....x.' : 'X.....x.X.......', clap: full ? '....X.......X.oo' : '....x.......x...', hat: 'o.x.o.x.o.x.o.xo' }, { loud: 0.6 + 0.4 * e });
        bass(song, low, s, { patterns: s.kind === 'pre' ? ['r-------r-----a-'] : bassLine, low: 33 });
        chords(song, strum, s, { pattern: full ? 'x.xxx.x.x.xxx.x.' : 'x...x.x.x...x.x.', centre: 60, count: 3, strum: 0.011, loud: 0.7 });
      }
      if (full) drums(song, hand, s, { tambourine: '..x...x...x...x.', zil: 'x.......x.......' }, { loud: 0.6 });
      chords(song, pad, s, { pattern: 'x---------------', centre: 62 });
      if (s.kind === 'verse' || s.kind === 'pre') arpeggio(song, pluck, s, { order: [0, -1, 1, 2, -1, 1, 3, -1], every: 2, centre: 67, loud: 0.8 });

      const every = (bars: number, put: (shift: number, round: number) => void): void => {
        for (let b = 0; b + bars <= s.bars; b += bars) put(b * plan.meter.steps, b / bars);
      };
      if (s.kind === 'inter' || s.kind === 'intro' || s.kind === 'outro') {
        every(4, (shift, round) => {
          const tones = riff.map((t) => ({ ...t, s: t.s + shift }));
          perform(song, wind, s, tones, { manner, loud: 1 });
          if (round || s.kind === 'outro' || s.turn > 0) {
            perform(song, strings, s, tones, { manner: 'section', loud: 0.85 });
            perform(song, kanun, s, tones, { manner: 'kanun', loud: 0.8, transpose: 12, ornament: 0.5 });
          }
        });
      } else if (s.kind === 'verse') {
        perform(song, lead, s, verse, { manner: 'voice', loud: 0.9 });
        const answers = composeAnswers(song.dice(`answers${s.turn}`), { ...theme, bars: 8, chord: at('verse'), density: 0.7, centre: 7, range: 7 }, verse, 5, 0.95);
        if (s.turn % 2) perform(song, strings, s, answers, { manner: 'section', loud: 0.9 });
        else perform(song, kanun, s, answers, { manner: 'kanun', loud: 0.95 });
      } else if (s.kind === 'pre') {
        perform(song, lead, s, pre, { manner: 'voice', loud: 0.95 });
        kit.notes.push({ t: song.time(s, s.bars * 16) - 2.7, d: 2.7, p: 0, v: 0.6, hit: 'riser' });
      } else if (s.kind === 'chorus') {
        perform(song, lead, s, chorus, { manner: 'voice', loud: 1 });
        // The violins play along with the voice, each in their own way.
        perform(song, strings, s, chorus, { manner: 'section', loud: 0.75, ornament: 0.6 });
        perform(song, wind, s, composeAnswers(song.dice('fills'), { ...theme, bars: 8, chord: at('chorus'), density: 0.7, centre: 9, range: 7 }, chorus, 4, 0.8), { manner, loud: 0.85 });
        kit.notes.push({ t: song.time(s, 0), d: 1, p: 0, v: 0.6, hit: 'crash' });
      } else if (s.kind === 'solo') perform(song, wind, s, solo, { manner, loud: 1, ornament: 1.4 });
      else perform(song, lead, s, chorus.filter((t) => t.s < s.bars * 16), { manner: 'voice', loud: 0.75 });
      if (s.kind !== 'outro' && !quiet) fill(song, kit, s, 'snare', false);
    }
    davul.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 1, hit: 'davul' });
    kit.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 0.7, hit: 'crash' });
    song.room = { seconds: 1.5, tone: 0.6 };
    song.echo = { seconds: song.step * 6, feedback: 0.32, tone: 3200 };
    return song.finish();
  },
};
