/** Uzun hava (bozlak): no beat. The bağlama sets the place, the voice starts high and comes slowly down. */
import { composeFree, perform, type SongStyle } from '@kit/music/index.ts';
import { band, openStrings } from './band.ts';

export const uzunHava: SongStyle = {
  id: 'uzun-hava',
  weight: 0.4,
  plan: {
    bpm: [60, 64], meters: { '4/4': 1 }, makams: { muhayyerKurdi: 3, huseyni: 3, ussak: 2 }, tonic: [55, 59],
    forms: ['I6 V10 N4 V10 O4', 'I4 V10 N6 V12 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const reed = song.dice('reed').chance(0.5);
    for (const s of plan.sections) {
      const steps = s.bars * plan.meter.steps;
      const dice = song.dice(`free:${s.kind}:${s.turn}`);
      const sung = s.kind === 'verse';
      const goals = sung ? (s.turn ? [8, 7, 4, 0] : [7, 7, 4, 2, 0]).slice(0, s.bars > 10 ? 5 : 4) : s.kind === 'intro' ? [0, 4, 0] : s.kind === 'outro' ? [0] : [4, 7];
      const line = composeFree(dice, { makam: plan.makam, steps: steps - 2, goals, flow: sung ? 0.55 : 0.9 });
      if (sung) {
        perform(song, b.voice, s, line, { manner: 'voice', ornament: 1.5, loose: 0.02 });
        // The wind instrument shadows the singer a moment late.
        perform(song, reed ? b.mey : b.kaval, s, line.filter((t) => t.len > 4), { manner: 'wind', loud: 0.55, lag: 0.25 });
      } else perform(song, b.saz, s, line, { manner: 'baglama', ornament: 1.6 });
      // The open strings tremble on every half breath.
      for (let at = 0; at < steps - 4; at += sung ? 8 : 16) {
        const t = song.time(s, at);
        for (const [k, p] of openStrings(song, s).entries()) b.drone.notes.push({ t: t + k * 0.03, d: 2, p, v: 0.42 + 0.12 * dice.next() });
      }
    }
    song.room = { seconds: 2.8, tone: 0.4, preDelay: 0.04 };
    song.echo = { seconds: 0.48, feedback: 0.28, tone: 1800 };
    return song.finish({ fadeOut: 3 });
  },
};
