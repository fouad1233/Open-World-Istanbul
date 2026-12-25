/** Atma türkü: two singers tease each other verse for verse, the kemençe runs between them. */
import { composeTheme, drums, HANDS, perform, usul, type SongStyle, type UsulId } from '@kit/music/index.ts';
import { band, shout } from './band.ts';
import { cell, turn } from './motif.ts';

export const atma: SongStyle = {
  id: 'atma',
  weight: 0.5,
  plan: {
    bpm: [150, 172], meters: { '7/8b': 2, '5/8': 1 }, makams: { huseyni: 3, ussak: 2, kurdi: 2, hicaz: 1 }, tonic: [55, 60],
    forms: ['I8 V8 V8 N8 V8 V8 N8 V8 V8 N8 V8 V8 N8 O4', 'I8 V8 V8 N8 V8 V8 S8 V8 V8 N8 V8 V8 S8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const { meter } = plan;
    const dice = song.dice('cells');
    const run = cell(dice, meter, 0, 4, 3);
    const climb = cell(dice, meter, 2, 7, 5);
    const verse = composeTheme(song.dice('verse'), { meter, makam: plan.makam, bars: 8, chord: () => [0, 'pow'], density: 0.3, centre: 4, range: 5, pattern: 'a a b c', breath: 0.2 });
    const step: UsulId = meter.id === '5/8' ? 'turkAksagi' : 'laz';
    for (const s of plan.sections) {
      const sung = s.kind === 'verse';
      usul(song, b.davul, s, step, HANDS.davul, sung ? 0.35 : 0.85, { loud: sung ? 0.6 : 1 });
      if (sung) {
        perform(song, s.turn % 2 ? b.reply : b.voice, s, verse, { manner: 'voice', loose: 0.012 });
        for (let bar = 0; bar < s.bars; bar++) b.second.notes.push({ t: song.time(s, bar * meter.steps), d: meter.steps * song.step, p: song.key(s) - 5, v: 0.45 });
        continue;
      }
      drums(song, b.feet, s, { clap: meter.id === '5/8' ? 'x...x.....' : 'x...x...x.....' }, { loose: 0.012 });
      shout(song, b, s, 0);
      for (let bar = 0; bar + 2 <= s.bars; bar += 2) {
        const tones = turn(dice, meter, s.kind === 'solo' ? climb : run, 0, 7).map((t) => ({ ...t, s: t.s + bar * meter.steps }));
        perform(song, b.kemence, s, tones, { manner: 'plain', loose: 0.005 });
        perform(song, b.second, s, tones.map((t) => ({ ...t, deg: t.deg - 3 })), { manner: 'plain', loud: 0.85, loose: 0.007 });
      }
    }
    b.davul.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 1, hit: 'davul' });
    b.kemence.notes.push({ t: plan.seconds - 0.02, d: 1.2, p: song.key(plan.sections.at(-1)!), v: 0.9 });
    song.room = { seconds: 1.4, tone: 0.5 };
    return song.finish();
  },
};
