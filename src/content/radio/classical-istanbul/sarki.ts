/** Şarkı: zemin, nakarat, meyan, nakarat, with a saz interlude (aranağme) between. Soloist and chorus. */
import { composeTheme, perform, USUL, usul, type SongStyle, type UsulId } from '@kit/music/index.ts';
import { band, close, KUDUM, ring, together } from './band.ts';

export const sarki: SongStyle = {
  id: 'sarki',
  weight: 1,
  plan: {
    bpm: [72, 90], meters: { '10/8': 1, '9/8': 1 }, makams: { nihavent: 3, hicaz: 2, kurdi: 2, rast: 2, segah: 1, mahur: 1 }, tonic: [50, 55],
    forms: ['N4 V4 C4 N4 B4 C4 N4 V4 C4 O2', 'N4 V4 C4 N4 V4 C4 B4 C4 N4 O2'],
  },
  arrange(song) {
    const { plan } = song;
    const b = band(song);
    const cycle: UsulId = plan.meter.id === USUL.curcuna.meter ? 'curcuna' : 'aksak';
    const theme = { meter: plan.meter, makam: plan.makam, chord: () => [0, 'pow'] as const, bars: 4 };
    const saz = composeTheme(song.dice('saz'), { ...theme, density: 0.55, centre: 4, range: 7, breath: 0.05 });
    const zemin = composeTheme(song.dice('zemin'), { ...theme, density: 0.38, centre: 3, range: 6, breath: 0.25 });
    const nakarat = composeTheme(song.dice('nakarat'), { ...theme, density: 0.4, centre: 5, range: 6, pattern: 'a a b c', breath: 0.25 });
    const meyan = composeTheme(song.dice('meyan'), { ...theme, density: 0.38, centre: 9, range: 6, breath: 0.25 });
    for (const s of plan.sections) {
      const sung = s.kind === 'verse' || s.kind === 'bridge';
      usul(song, b.kudum, s, cycle, KUDUM, sung ? 0.25 : 0.55, { loud: sung ? 0.7 : 1, loose: 0.008 });
      if (s.kind === 'inter') {
        ring(song, b, s);
        together(song, b, s, saz, ['ney', 'tambur', 'kanun', 'kemence', 'oud']);
      } else if (sung) {
        const line = s.kind === 'verse' ? zemin : meyan;
        perform(song, b.voice, s, line, { manner: 'voice', ornament: 1.2, loose: 0.02 });
        together(song, b, s, line, s.kind === 'verse' ? ['tambur'] : ['ney'], 0.6);
      } else if (s.kind === 'chorus') {
        perform(song, b.chorus, s, nakarat, { manner: 'voice', loose: 0.02 });
        together(song, b, s, nakarat, ['tambur', 'kemence', 'kanun'], 0.7);
      } else {
        together(song, b, s, saz.filter((t) => t.s < s.bars * plan.meter.steps), ['tambur', 'kemence'], 0.85);
      }
    }
    close(song, b, plan.sections.at(-1)!);
    song.room = { seconds: 3, tone: 0.4, preDelay: 0.03 };
    return song.finish();
  },
};
