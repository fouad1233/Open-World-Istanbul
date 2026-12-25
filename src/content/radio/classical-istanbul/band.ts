/** The ensemble (incesaz) and its habit of heterophony: one melody, every player ornaments it in his own way. */
import { perform, type Manner, type Section, type SongBuilder, type Tone } from '@kit/music/index.ts';

export function band(song: SongBuilder) {
  return {
    ney: song.track('ney', { instrument: 'ney', gain: -3.5, pan: 0.25, reverb: 0.55 }),
    tambur: song.track('tambur', { instrument: 'tambur', gain: -2.5, pan: -0.35, reverb: 0.35 }),
    kanun: song.track('kanun', { instrument: 'kanun', gain: -5, pan: 0.45, reverb: 0.4 }),
    kemence: song.track('kemence', { instrument: 'armudi', gain: -5, pan: -0.15, reverb: 0.45 }),
    oud: song.track('oud', { instrument: 'oud', gain: -5, pan: 0.05, reverb: 0.3 }),
    voice: song.track('voice', { instrument: 'singer', gain: -2, reverb: 0.5 }),
    chorus: song.track('chorus', { instrument: 'unisonMen', gain: -3.5, reverb: 0.55 }),
    kudum: song.track('kudum', { instrument: 'percussion', gain: -5.5, pan: -0.2, reverb: 0.45 }),
    zil: song.track('zil', { instrument: 'percussion', gain: -13, pan: 0.5, reverb: 0.4 }),
  };
}

export type Band = ReturnType<typeof band>;
export type Player = 'ney' | 'tambur' | 'kanun' | 'kemence' | 'oud';

const PLAY: Record<Player, { manner: Manner; octave: number; loud: number; loose: number }> = {
  ney: { manner: 'wind', octave: 12, loud: 0.85, loose: 0.028 },
  tambur: { manner: 'tambur', octave: 0, loud: 1, loose: 0.012 },
  kanun: { manner: 'kanun', octave: 12, loud: 0.8, loose: 0.016 },
  kemence: { manner: 'bow', octave: 0, loud: 0.85, loose: 0.022 },
  oud: { manner: 'oud', octave: -12, loud: 0.9, loose: 0.018 },
};

export function together(song: SongBuilder, b: Band, section: Section, tones: readonly Tone[], players: readonly Player[], loud = 1): void {
  for (const who of players) {
    const p = PLAY[who];
    perform(song, b[who], section, tones, { manner: p.manner, transpose: p.octave, loud: p.loud * loud, loose: p.loose, ornament: 0.9 });
  }
}

/** Zil on the first beat of every cycle. */
export function ring(song: SongBuilder, b: Band, section: Section): void {
  for (let bar = 0; bar < section.bars; bar++) b.zil.notes.push({ t: song.time(section, bar * song.plan.meter.steps), d: 0.5, p: 0, v: 0.55, hit: 'zil' });
}

export const KUDUM = { D: 'kudumDum', T: 'kudumTek', k: 'kudumTek' } as const;

/** The last tone everybody holds together, slowing into silence. */
export function close(song: SongBuilder, b: Band, section: Section): void {
  const t = song.plan.seconds - 0.05;
  const tonic = song.key(section);
  b.tambur.notes.push({ t, d: 3, p: tonic, v: 0.9 });
  b.kanun.notes.push({ t: t + 0.04, d: 3, p: tonic + 12, v: 0.7 }, { t: t + 0.09, d: 3, p: tonic + 24, v: 0.6 });
  b.kudum.notes.push({ t, d: 1, p: 0, v: 0.9, hit: 'kudumDum' });
}
