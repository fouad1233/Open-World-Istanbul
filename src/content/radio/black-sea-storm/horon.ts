/** Horon on the kemençe: seven fast counts, two strings at once a fourth apart, the davul underneath. */
import { drums, HANDS, perform, roll, usul, type SongStyle, type Tone } from '@kit/music/index.ts';
import { band, shout } from './band.ts';
import { cell, turn } from './motif.ts';

export const horon: SongStyle = {
  id: 'horon',
  weight: 1,
  plan: {
    bpm: [224, 262], meters: { '7/8b': 1 }, makams: { huseyni: 3, ussak: 3, kurdi: 2, hicaz: 1 }, tonic: [59, 64],
    forms: ['I8 N16 N16 V16 N16 S16 S16 V16 N16 K8 S16+2 N16+0 O4', 'I8 N16 V16 N16 S16 N16 K8 N16 V16 S16+2 S16 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const { meter } = plan;
    const dice = song.dice('cells');
    // Three registers: the tune, the singer's answer, and the climb (yenlik).
    const main = [cell(dice, meter, 0, 4, 2), cell(dice, meter, 0, 4, 3)];
    const sung = cell(dice, meter, 0, 4, 4);
    const high = [cell(dice, meter, 3, 7, 5), cell(dice, meter, 2, 7, 4)];
    for (const s of plan.sections) {
      const length = s.bars * meter.steps;
      const calm = s.kind === 'intro' || s.kind === 'break';
      usul(song, b.davul, s, 'laz', HANDS.davul, s.kind === 'intro' ? 0.2 : 0.9, { loose: 0.003, loud: s.kind === 'verse' || s.kind === 'break' ? 0.7 : 1 });
      if (!calm) drums(song, b.feet, s, { stomp: s.kind === 'solo' ? 'X...X...X.x.x.' : 'X...X...X.....' }, { loose: 0.006 });
      if (s.kind === 'break') drums(song, b.feet, s, { clap: 'x...x...x..x..' }, { loose: 0.012 });
      if (s.kind !== 'intro' && s.kind !== 'outro') shout(song, b, s, 0);
      if (s.kind === 'solo') for (let bar = 3; bar < s.bars; bar += 4) shout(song, b, s, bar * meter.steps + 8);
      const source = s.kind === 'solo' ? high : main;
      for (let bar = 0; bar + 2 <= s.bars; bar += 2) {
        const base = source[Math.floor(bar / 8) % 2]!;
        const tones: Tone[] = turn(dice, meter, base, s.kind === 'solo' ? 2 : 0, 7).map((t) => ({ ...t, s: t.s + bar * meter.steps }));
        const lead = s.kind === 'verse' && bar % 4 === 0;
        perform(song, b.kemence, s, tones, { manner: 'plain', loud: lead ? 0.55 : 1, loose: 0.004 });
        // The second string of the bow: the same line a fourth below.
        perform(song, b.second, s, tones.map((t) => ({ ...t, deg: t.deg - 3 })), { manner: 'plain', loud: lead ? 0.45 : s.kind === 'intro' ? 0.6 : 0.95, loose: 0.006 });
      }
      if (s.kind === 'verse') {
        // Sung over every other pair of bars, the kemençe answers in between.
        for (let bar = 0; bar + 2 <= s.bars; bar += 4) perform(song, b.voice, s, sung.map((t) => ({ ...t, s: t.s + bar * meter.steps })), { manner: 'voice', loose: 0.008 });
      }
      if (s.kind === 'intro' || s.kind === 'break') roll(song, b.davul, s, length - 8, 8, HANDS.davul, {}, song.dice(`roll${s.bar}`));
    }
    const last = plan.sections.at(-1)!;
    shout(song, b, last, last.bars * meter.steps);
    b.davul.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 1, hit: 'davul' });
    song.room = { seconds: 1.1, tone: 0.5 };
    return song.finish();
  },
};
