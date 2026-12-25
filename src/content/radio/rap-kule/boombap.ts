/** Old school: a swinging break from a dusty record, upright bass, electric piano, vinyl noise. */
import { bass, chords, drums, fill, type SongStyle } from '@kit/music/index.ts';
import { cutSample, flow, loopSample } from './band.ts';

export const boombap: SongStyle = {
  id: 'boombap',
  weight: 0.8,
  plan: { bpm: [86, 95], meters: { '4/4': 1 }, makams: { nihavent: 3, huseyni: 2, rast: 1 }, tonic: [54, 59], swing: 0.24, forms: ['I4 V16 C8 V16 C8 O4', 'I4 C8 V16 C8 B4 V8 C8 O4'] },
  arrange(song) {
    const { plan } = song;
    const kit = song.track('kit', { instrument: 'drums', gain: -5, reverb: 0.1, inserts: [{ type: 'lowpass', hz: 9000 }] });
    const dust = song.track('dust', { instrument: 'drums', gain: -10 });
    const low = song.track('bass', { instrument: 'uprightBass', gain: -3 });
    const keys = song.track('keys', { instrument: 'rhodes', gain: -8, pan: 0.2, reverb: 0.2, inserts: [{ type: 'lowpass', hz: 3000 }] });
    const saz = song.track('sample', { instrument: 'baglama', gain: -6, pan: -0.25, reverb: 0.25, inserts: [{ type: 'highpass', hz: 300 }, { type: 'lowpass', hz: 2800 }] });
    const mc = song.track('mc', { instrument: 'chop', gain: -7, reverb: 0.1, inserts: [{ type: 'highpass', hz: 160 }, { type: 'peak', hz: 1800, q: 0.9, db: 3 }] });

    const tune = cutSample(song, 5, 0.45);
    const kicks = song.dice('kick').pick(['X.........x.....|x.x.......x..x..', 'X......x..x.....|..x.......xx....']);
    const crack = song.dice('crackle');
    for (let t = 0; t < plan.seconds; t += crack.range(0.04, 0.3)) dust.notes.push({ t, d: 0.01, p: crack.range(-6, 6), v: crack.range(0.2, 0.9), hit: 'crackle' });

    for (const s of plan.sections) {
      const beat = s.kind === 'verse' || s.kind === 'chorus';
      chords(song, keys, s, { pattern: s.kind === 'chorus' ? 'x-----x---x-----' : 'x---------x-----', centre: 62, count: 4, rich: true });
      if (s.kind !== 'verse' || s.turn) loopSample(song, saz, s, tune, { manner: 'baglama', chopped: true, loud: s.kind === 'verse' ? 0.55 : 0.9 });
      if (beat) {
        drums(song, kit, s, { kickLive: kicks, snareLive: '....X.......X...', hat: 'x.o.x.o.x.o.x.oo' }, { loose: 0.006, lag: 0.006 });
        bass(song, low, s, { patterns: ['r-----r.--f---a-', 'r--.--r-o-----f-'], low: 33, loose: 0.01, lag: 0.008 });
        fill(song, kit, s, 'snareLive', false);
      }
      if (s.kind === 'verse') flow(song, mc, s, { low: 48, density: 0.6, lag: 0.02 });
    }
    song.room = { seconds: 1.2, tone: 0.4 };
    return song.finish({ fadeOut: 4 });
  },
};
