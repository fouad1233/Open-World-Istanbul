/** Halay: davul and two zurnas in the village square, one plays, the other holds the drone. */
import { composeTheme, HANDS, perform, roll, usul, type SongStyle } from '@kit/music/index.ts';
import { band, hold } from './band.ts';

export const halay: SongStyle = {
  id: 'halay',
  weight: 0.55,
  plan: {
    bpm: [112, 134], meters: { '4/4': 1 }, makams: { huseyni: 3, ussak: 3, hicaz: 2 }, tonic: [57, 62],
    forms: ['I4 N8 N8 V8 V8 N8 S8 S8 N8 O4', 'I4 N8 V8 N8 S8 V8 N8 S8 N8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const { steps } = plan.meter;
    const theme = { meter: plan.meter, makam: plan.makam, chord: () => [0, 'pow'] as const };
    const motifs = ['a', 'b', 'c'].map((k) => composeTheme(song.dice(`motif:${k}`), { ...theme, bars: 2, density: 0.6, centre: k === 'c' ? 6 : 3, range: 5, pattern: 'a c', breath: 0 }));
    for (const s of plan.sections) {
      usul(song, b.davul, s, 'halay', HANDS.davul, s.kind === 'intro' ? 0.4 : 0.85, { loose: 0.004 });
      if (s.kind === 'intro') {
        roll(song, b.davul, s, s.bars * steps - 8, 8, HANDS.davul, {}, song.dice('in'));
        hold(song, b.dem, s, song.key(s), 0.7);
        continue;
      }
      hold(song, b.dem, s, song.key(s), 0.75);
      const motif = motifs[s.kind === 'verse' ? 1 : s.kind === 'solo' ? 2 : 0]!;
      for (let bar = 0; bar + 2 <= s.bars; bar += 2) {
        const tones = motif.map((t) => ({ ...t, s: t.s + bar * steps }));
        perform(song, b.zurna, s, tones, { manner: 'clarinet', ornament: 1.2 + (bar % 4) * 0.2, loose: 0.006 });
        if (s.kind === 'solo') perform(song, b.saz, s, tones, { manner: 'baglama' });
      }
      if (s.kind === 'verse') usul(song, b.hand, s, 'duyek', HANDS.spoons, 0.6, { loud: 0.7 });
    }
    b.davul.notes.push({ t: plan.seconds - 0.02, d: 1, p: 0, v: 1, hit: 'davul' });
    b.zurna.notes.push({ t: plan.seconds - 0.02, d: 1.4, p: song.key(plan.sections.at(-1)!) + 12, v: 0.9 });
    song.room = { seconds: 1.4, tone: 0.5 };
    return song.finish();
  },
};
