/** Çiftetelli: first the clarinet alone over a drone (taksim), then the hips: a slow heavy four with kanun and violin. */
import { bass, composeFree, composeTheme, drums, HANDS, perform, usul, type SongStyle } from '@kit/music/index.ts';
import { guests, shout } from './band.ts';

export const ciftetelli: SongStyle = {
  id: 'ciftetelli',
  weight: 0.55,
  plan: {
    bpm: [92, 108], meters: { '4/4': 1 }, makams: { hicaz: 3, ussak: 1, nihavent: 2, karcigar: 1 }, tonic: [55, 60],
    forms: ['I8 N8 V8 C8 N8 S8 C8 N8 O4', 'I8 V8 V8 N8 S8 K4 S8 N8 C8 O4'],
  },
  arrange(song) {
    const { plan } = song;
    const theme = { meter: plan.meter, makam: plan.makam, bars: 8, chord: () => [0, 'pow'] as const };
    const tune = composeTheme(song.dice('tune'), { ...theme, density: 0.46, centre: 5, range: 8, breath: 0.25 });
    const second = composeTheme(song.dice('second'), { ...theme, density: 0.55, centre: 8, range: 7, breath: 0.2 });

    const clarinet = song.track('clarinet', { instrument: 'clarinet', gain: -1, reverb: 0.35, echo: 0.2 });
    const kanun = song.track('kanun', { instrument: 'kanun', gain: -6, pan: 0.35, reverb: 0.3 });
    const violin = song.track('violin', { instrument: 'violin', gain: -5, pan: -0.35, reverb: 0.3 });
    const drone = song.track('drone', { instrument: 'stringPad', gain: -13, reverb: 0.4 });
    const low = song.track('bass', { instrument: 'electricBass', gain: -5 });
    const hand = song.track('darbuka', { instrument: 'percussion', gain: -3, pan: 0.1, reverb: 0.15 });
    const claps = song.track('claps', { instrument: 'drums', gain: -10, pan: -0.25, reverb: 0.3 });
    const men = song.track('shouts', { instrument: 'unisonMen', gain: -8, reverb: 0.35, inserts: [{ type: 'highpass', hz: 180 }] });

    for (const s of plan.sections) {
      for (let bar = 0; bar < s.bars; bar += 4) for (const p of [-12, -5]) drone.notes.push({ t: song.time(s, bar * 16), d: song.step * 63, p: plan.tonic + p, v: 0.6 });
      if (s.kind === 'intro') {
        const free = composeFree(song.dice('taksim'), { makam: plan.makam, steps: s.bars * 16 - 4, goals: [0, 4, 7, 0], flow: 0.8 });
        perform(song, clarinet, s, free, { manner: 'clarinet', ornament: 1.8, loose: 0.02 });
        shout(song, men, s, s.bars * 16 - 3);
        continue;
      }
      usul(song, hand, s, 'ciftetelli', HANDS.darbuka, s.kind === 'break' ? 1 : 0.3 + 0.55 * s.energy);
      guests(song, claps, s, '....x.......x...', 0.4 + 0.4 * s.energy);
      if (s.kind === 'break') continue;
      drums(song, hand, s, { bendir: 'X.....x.x.......' }, { loud: 0.7 });
      bass(song, low, s, { patterns: ['r--r--f-r---f---', 'r--r--o-r---s-r-'], low: 33 });
      if (s.kind === 'verse') {
        perform(song, kanun, s, tune, { manner: 'kanun' });
        if (s.turn) perform(song, violin, s, tune, { manner: 'bow', loud: 0.8 });
      } else if (s.kind === 'chorus') {
        perform(song, clarinet, s, second, { manner: 'clarinet', ornament: 1.3 });
        perform(song, violin, s, second, { manner: 'bow', loud: 0.75 });
      } else if (s.kind === 'solo') {
        const solo = composeTheme(song.dice(`solo${s.turn}`), { ...theme, density: 0.78, centre: 8, range: 12, syncopation: 0.35 });
        perform(song, s.turn % 2 ? kanun : clarinet, s, solo, { manner: s.turn % 2 ? 'kanun' : 'clarinet', ornament: 1.8 });
      } else {
        perform(song, clarinet, s, tune, { manner: 'clarinet' });
        perform(song, kanun, s, tune, { manner: 'kanun', loud: 0.75 });
      }
    }
    song.room = { seconds: 2, tone: 0.55 };
    song.echo = { seconds: song.step * 4, feedback: 0.3, tone: 3000 };
    return song.finish({ fadeOut: 3 });
  },
};
