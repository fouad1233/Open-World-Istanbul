/** One sounding event. Times are seconds, pitch is a MIDI number and may be fractional (makam tones). */
export interface Note {
  t: number;
  d: number;
  p: number;
  /** 0..1 */
  v: number;
  /** Starts this many semitones away and glides to `p` ... */
  from?: number;
  /** ... within this many seconds. */
  glide?: number;
  /** Continues the previous note of the instrument without a new attack. */
  legato?: boolean;
  /** Alternates with the tone this many semitones above. */
  trill?: number;
  /** Singing instruments. */
  vowel?: Vowel;
  /** Percussion: which stroke. */
  hit?: string;
}

export type Vowel = 'a' | 'e' | 'i' | 'o' | 'u' | 'ı' | 'ö' | 'ü';

/** Control rate of every voice and effect: samples per block. */
export const BLOCK = 128;

export interface Instrument {
  /** False: only the left buffer is written. */
  readonly stereo: boolean;
  /** `at` = sample inside the coming block. */
  noteOn(note: Note, at: number): void;
  /** Adds to the buffers; false when nothing sounds. */
  process(l: Float32Array, r: Float32Array, n: number): boolean;
}

export const midiToHz = (p: number): number => 440 * 2 ** ((p - 69) / 12);
