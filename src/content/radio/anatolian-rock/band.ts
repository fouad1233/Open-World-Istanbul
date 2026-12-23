/** The band that plays in every style: who stands where, through which pedals. */
import type { SongBuilder, Track } from '@kit/music/index.ts';

export interface Band {
  kit: Track;
  hand: Track;
  bass: Track;
  /** Lead bağlama through a fuzz box and a phaser. */
  saz: Track;
  /** The same instrument, clean, on the other side. */
  acoustic: Track;
  organ: Track;
  wah: Track;
  guitar: Track;
  synth: Track;
  voice: Track;
  choir: Track;
}

export function band(song: SongBuilder): Band {
  const d = song.dice('pedals');
  const fuzz = d.range(9, 26);
  song.room = { seconds: 1.5, tone: 0.4, size: 0.9 };
  song.echo = { seconds: song.step * d.pick([3, 4, 6]), feedback: 0.45, tone: 2300 };
  return {
    kit: song.track('kit', { instrument: 'drums', gain: -4.5, pan: 0.05, reverb: 0.14 }),
    hand: song.track('hand', { instrument: 'percussion', gain: -7, pan: 0.3, reverb: 0.15 }),
    bass: song.track('bass', { instrument: 'electricBass', gain: -2.5, inserts: [{ type: 'amp', drive: 2.2, tone: 2600 }] }),
    saz: song.track('saz', { instrument: 'electricBaglama', gain: -2.5, pan: -0.18, reverb: 0.14, echo: 0.24, inserts: [{ type: 'amp', drive: fuzz, tone: 4800 }, { type: 'phaser', rate: d.range(0.12, 0.4), depth: 0.75 }] }),
    acoustic: song.track('acoustic', { instrument: 'baglama', gain: -6, pan: 0.4, reverb: 0.16 }),
    organ: song.track('organ', { instrument: 'comboOrgan', gain: -11, pan: 0.45, reverb: 0.2, inserts: [{ type: 'amp', drive: 3, tone: 4200 }, { type: 'ensemble', rate: 1.05, depth: 1.6, tremolo: 0.25 }] }),
    wah: song.track('wah', { instrument: 'electricGuitar', gain: -10, pan: -0.55, reverb: 0.1, inserts: [{ type: 'wah', rate: 0 }] }),
    guitar: song.track('guitar', { instrument: 'electricGuitar', gain: -11, pan: 0.6, reverb: 0.12, inserts: [{ type: 'amp', drive: 14, tone: 3800 }] }),
    synth: song.track('synth', { instrument: 'moog', gain: -5, pan: 0.15, reverb: 0.2, echo: 0.35 }),
    voice: song.track('voice', { instrument: 'singer', gain: -2.5, reverb: 0.18, echo: 0.16, inserts: [{ type: 'highpass', hz: 130 }, { type: 'peak', hz: 2200, q: 0.9, db: 4 }, { type: 'lowpass', hz: 6500 }] }),
    choir: song.track('choir', { instrument: 'choir', gain: -13, reverb: 0.4 }),
  };
}
