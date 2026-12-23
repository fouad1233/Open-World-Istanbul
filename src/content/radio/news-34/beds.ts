/** Three music beds: little melody, steady pulse, nothing that fights with a voice. */
import { arpeggio, bass, chords, composeTheme, drums, perform, type SongBuilder, type SongStyle } from '@kit/music/index.ts';

const FORMS = ['I2 V16 N4 V16 O2', 'I4 V12 N4 V12 N4 O2', 'I2 V8 N4 V8 N4 V8 O2'];

/** Every section of a bed stands on the same four bars: the ear is free for the words. */
function still(song: SongBuilder): void {
  const loop = song.loop('verse');
  for (const kind of ['intro', 'inter', 'outro'] as const) song.loop(kind, loop);
}

/** News: a marimba that ticks like a teleprinter over a low pulse. */
export const agenda: SongStyle = {
  id: 'agenda',
  weight: 1,
  plan: { bpm: [100, 108], meters: { '4/4': 1 }, makams: { nihavent: 2, rast: 2, mahur: 1 }, tonic: [55, 60], forms: FORMS },
  arrange(song) {
    still(song);
    const tick = song.track('marimba', { instrument: 'marimba', gain: -4, pan: 0.2, reverb: 0.2, echo: 0.15 });
    const pad = song.track('pad', { instrument: 'warmPad', gain: -3, reverb: 0.3 });
    const low = song.track('bass', { instrument: 'subBass', gain: -6 });
    const kit = song.track('kit', { instrument: 'drums', gain: -11, reverb: 0.1 });
    const order = song.dice('tick').pick([[0, 1, 2, 1], [0, 2, 1, 2], [2, 1, 0, 1]]);
    for (const s of song.plan.sections) {
      arpeggio(song, tick, s, { order, every: 2, centre: 67, loud: s.kind === 'verse' ? 0.6 : 0.85, length: 0.5 });
      chords(song, pad, s, { pattern: 'x---------------', centre: 57, loud: 0.7 });
      bass(song, low, s, { patterns: ['r-------r-------'], low: 33 });
      drums(song, kit, s, { kickSoft: 'o.......o.......', rim: '....o.......o...', shaker: '..o...o...o...o.' });
    }
    song.room = { seconds: 1.5, tone: 0.5 };
    song.echo = { seconds: song.step * 3, feedback: 0.3, tone: 2500 };
    return song.finish();
  },
};

/** Traffic: a light bossa on nylon guitar, the sound of being stuck with good humour. */
export const road: SongStyle = {
  id: 'road',
  weight: 0.8,
  plan: { bpm: [112, 122], meters: { '4/4': 1 }, makams: { rast: 2, nihavent: 1 }, tonic: [55, 60], forms: FORMS },
  arrange(song) {
    still(song);
    const guitar = song.track('guitar', { instrument: 'nylonGuitar', gain: -4, pan: -0.25, reverb: 0.2 });
    const low = song.track('bass', { instrument: 'electricBass', gain: -4 });
    const kit = song.track('kit', { instrument: 'drums', gain: -10, pan: 0.2, reverb: 0.15 });
    const organ = song.track('organ', { instrument: 'organ', gain: -10, pan: 0.3, reverb: 0.3 });
    for (const s of song.plan.sections) {
      chords(song, guitar, s, { pattern: 'x..x..x...x..x..', centre: 62, count: 4, rich: true, strum: 0.014 });
      bass(song, low, s, { patterns: ['r--.r--.f--.f--.'], low: 33 });
      drums(song, kit, s, { shaker: 'xoooxoooxoooxooo', rim: 'x..x..x...x..x..', kickSoft: 'o..oo...o..oo...' }, { loud: 0.75 });
      if (s.kind !== 'verse') chords(song, organ, s, { pattern: 'x---------------', centre: 69, loud: 0.7 });
    }
    song.room = { seconds: 1.2, tone: 0.55 };
    return song.finish();
  },
};

/** Weather: slow vibraphone and electric piano, brushes, a few long notes like passing clouds. */
export const sky: SongStyle = {
  id: 'sky',
  weight: 0.6,
  plan: { bpm: [86, 94], meters: { '4/4': 1 }, makams: { mahur: 2, rast: 1, nihavent: 1 }, tonic: [55, 60], forms: ['I2 V12 N4 V12 O2', 'I2 V8 N4 V8 N4 V8 O2'] },
  arrange(song) {
    still(song);
    const { plan } = song;
    const vibes = song.track('vibes', { instrument: 'vibraphone', gain: -5, pan: 0.3, reverb: 0.45 });
    const keys = song.track('rhodes', { instrument: 'rhodes', gain: -3, pan: -0.2, reverb: 0.3 });
    const low = song.track('bass', { instrument: 'uprightBass', gain: -3 });
    const kit = song.track('kit', { instrument: 'drums', gain: -10, reverb: 0.3 });
    const clouds = composeTheme(song.dice('clouds'), { meter: plan.meter, makam: plan.makam, bars: 4, chord: (b) => song.loop('verse')[b % 4]!, density: 0.22, centre: 9, range: 7, breath: 0.4 });
    for (const s of plan.sections) {
      chords(song, keys, s, { pattern: 'x-------x-------', centre: 60, count: 4, rich: true, loud: 0.7 });
      perform(song, vibes, s, clouds, { manner: 'plain', tempered: true, loud: s.kind === 'verse' ? 0.55 : 0.9 });
      bass(song, low, s, { patterns: ['r-------f-------'], low: 33 });
      drums(song, kit, s, { brush: 'o...o...o...o...', hat: '....o.......o...' }, { loud: 0.85 });
    }
    song.room = { seconds: 2.2, tone: 0.5 };
    return song.finish({ fadeOut: 3 });
  },
};
