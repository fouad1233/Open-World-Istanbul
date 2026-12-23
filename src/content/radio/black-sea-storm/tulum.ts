/** Tulum horonu: the bagpipe of the high pastures. It cannot stop or breathe, so neither do the dancers. */
import { drums, HANDS, perform, usul, type SongStyle, type UsulId } from '@kit/music/index.ts';
import { band, shout } from './band.ts';
import { cell, turn } from './motif.ts';

export const tulum: SongStyle = {
  id: 'tulum',
  weight: 0.5,
  plan: {
    bpm: [210, 244], meters: { '7/8b': 2, '5/8': 1 }, makams: { huseyni: 3, ussak: 3, kurdi: 2 }, tonic: [57, 62],
    forms: ['I8 N16 N16 S16 N16 S16 S16 N16 S16 N16 O8', 'I8 N16 S16 N16 S16 K8 N16 S16 S16 N16 O8'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const { meter } = plan;
    const dice = song.dice('cells');
    const main = cell(dice, meter, 0, 4, 2);
    const other = cell(dice, meter, 1, 5, 4);
    const step: UsulId = meter.id === '5/8' ? 'turkAksagi' : 'laz';
    for (const s of plan.sections) {
      usul(song, b.davul, s, step, HANDS.davul, s.kind === 'intro' || s.kind === 'break' ? 0.3 : 0.85, { loose: 0.003 });
      if (s.kind !== 'intro' && s.kind !== 'break') drums(song, b.feet, s, { stomp: meter.id === '5/8' ? 'X...x.....' : 'X...X...X.....' }, { loose: 0.006 });
      if (s.kind === 'solo') shout(song, b, s, 0);
      const base = s.kind === 'solo' ? other : main;
      for (let bar = 0; bar + 2 <= s.bars; bar += 2) {
        const tones = turn(dice, meter, base, 0, 6).map((t) => ({ ...t, s: t.s + bar * meter.steps }));
        perform(song, b.tulum, s, tones, { manner: 'wind', ornament: 1.4, loose: 0.003 });
        // The second chanter holds the resting tone and follows only on the main counts.
        const under = s.kind === 'solo' ? tones.filter((t) => t.v > 0.8).map((t) => ({ ...t, deg: t.deg - 2 })) : [{ s: bar * meter.steps, len: 2 * meter.steps, deg: 0, v: 0.8 }];
        perform(song, b.chanter, s, under, { manner: 'plain', loose: 0.003 });
      }
    }
    b.davul.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 1, hit: 'davul' });
    song.room = { seconds: 2, tone: 0.45 };
    return song.finish();
  },
};
