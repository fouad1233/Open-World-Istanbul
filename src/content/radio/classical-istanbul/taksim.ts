/** Taksim: one player alone with the makam, over a held tone (dem). From the low register up and back. */
import { composeFree, perform, type SongStyle } from '@kit/music/index.ts';
import { band } from './band.ts';

export const taksim: SongStyle = {
  id: 'taksim',
  weight: 0.35,
  plan: {
    bpm: [60, 64], meters: { '4/4': 1 }, makams: { ussak: 2, segah: 2, saba: 2, hicaz: 2, rast: 2, nihavent: 1 }, tonic: [52, 57],
    forms: ['S32', 'S36'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const s = plan.sections[0]!;
    const who = song.dice('who').pick([[b.ney, 'wind', 12], [b.kanun, 'kanun', 12], [b.tambur, 'tambur', 0], [b.kemence, 'bow', 0]] as const);
    const line = composeFree(song.dice('line'), { makam: plan.makam, steps: s.bars * plan.meter.steps - 16, goals: [0, plan.makam.dominant, 7, 7, plan.makam.dominant, 0], flow: 0.6 });
    perform(song, who[0], s, line, { manner: who[1], transpose: who[2], ornament: 1.3, loose: 0.02 });
    const dem = who[0] === b.ney ? b.kemence : b.ney;
    for (let t = 0; t < plan.seconds - 4; t += 7) dem.notes.push({ t, d: 7.1, p: song.key(s), v: 0.34, legato: t > 0 });
    song.room = { seconds: 3.8, tone: 0.35, preDelay: 0.05 };
    return song.finish({ fadeOut: 3 });
  },
};
