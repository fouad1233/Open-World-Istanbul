/** Kemençe, tulum, davul, the dancers' feet and shouts. */
import type { Section, SongBuilder } from '@kit/music/index.ts';

export function band(song: SongBuilder) {
  return {
    kemence: song.track('kemence', { instrument: 'kemence', gain: -0.5, pan: 0.15, reverb: 0.2 }),
    second: song.track('second', { instrument: 'kemence', gain: -5, pan: -0.2, reverb: 0.2 }),
    tulum: song.track('tulum', { instrument: 'tulum', gain: -3.5, pan: -0.1, reverb: 0.25 }),
    chanter: song.track('chanter', { instrument: 'tulum', gain: -10, pan: 0.3, reverb: 0.25 }),
    voice: song.track('voice', { instrument: 'singer', gain: -2, pan: 0.25, reverb: 0.3 }),
    reply: song.track('reply', { instrument: 'singer', gain: -3, pan: -0.35, reverb: 0.3 }),
    shout: song.track('shout', { instrument: 'chop', gain: -7, pan: -0.3, reverb: 0.4 }),
    shout2: song.track('shout2', { instrument: 'chop', gain: -9, pan: 0.45, reverb: 0.4 }),
    davul: song.track('davul', { instrument: 'percussion', gain: -7.5, reverb: 0.15 }),
    feet: song.track('feet', { instrument: 'percussion', gain: -7, pan: 0.2, reverb: 0.2 }),
  };
}

export type Band = ReturnType<typeof band>;

/** "Hey!": the whole line of dancers at once, never quite together. */
export function shout(song: SongBuilder, b: Band, section: Section, step: number): void {
  const t = song.time(section, step);
  const tonic = song.key(section);
  b.shout.notes.push({ t, d: 0.22, p: tonic + 7, v: 0.9, vowel: 'e', from: -4, glide: 0.08 });
  b.shout2.notes.push({ t: t + 0.025, d: 0.2, p: tonic + 12, v: 0.8, vowel: 'a', from: -3, glide: 0.07 });
}
