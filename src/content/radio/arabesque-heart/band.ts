/** The studio orchestra of the station and who sits where. */
import type { SongBuilder, Tone, Section } from '@kit/music/index.ts';
import { perform } from '@kit/music/index.ts';

export function band(song: SongBuilder) {
  return {
    voice: song.track('voice', { instrument: 'wail', gain: -0.5, reverb: 0.4, echo: 0.28 }),
    violins: song.track('violins', { instrument: 'strings', gain: -3, pan: 0.35, reverb: 0.5 }),
    cellos: song.track('cellos', { instrument: 'strings', gain: -7, pan: -0.35, reverb: 0.45, inserts: [{ type: 'lowpass', hz: 3200 }] }),
    pad: song.track('pad', { instrument: 'stringPad', gain: -13, reverb: 0.6, inserts: [{ type: 'ensemble', rate: 0.4, depth: 4 }] }),
    solo: song.track('solo', { instrument: 'violin', gain: -2.5, pan: 0.15, reverb: 0.6, echo: 0.2 }),
    saz: song.track('saz', { instrument: 'electricBaglama', gain: -5, pan: -0.3, reverb: 0.3, echo: 0.35 }),
    kanun: song.track('kanun', { instrument: 'kanun', gain: -5, pan: 0.5, reverb: 0.35 }),
    organ: song.track('organ', { instrument: 'organ', gain: -17, pan: -0.45, reverb: 0.3 }),
    bass: song.track('bass', { instrument: 'electricBass', gain: -4 }),
    hand: song.track('hand', { instrument: 'percussion', gain: -4.5, pan: 0.1, reverb: 0.18 }),
    def: song.track('def', { instrument: 'percussion', gain: -11, pan: -0.5, reverb: 0.2 }),
  };
}

export type Band = ReturnType<typeof band>;

/** The violins in unison and the cellos an octave below them: the sound of the genre. */
export function tutti(song: SongBuilder, b: Band, section: Section, tones: readonly Tone[], loud = 1, octave = 0): void {
  perform(song, b.violins, section, tones, { manner: 'section', tempered: true, transpose: octave, loud, ornament: 1.3, loose: 0.01 });
  perform(song, b.cellos, section, tones, { manner: 'section', tempered: true, transpose: octave - 12, loud: loud * 0.9, ornament: 0.4, loose: 0.014 });
}

/** A dramatic orchestral blow, as before every bad news. */
export function blow(song: SongBuilder, b: Band, section: Section, step: number, v = 1): void {
  const t = song.time(section, step);
  b.hand.notes.push({ t, d: 1.5, p: 0, v, hit: 'kettle' });
  b.def.notes.push({ t, d: 1.5, p: 0, v: v * 0.5, hit: 'crash' });
}
