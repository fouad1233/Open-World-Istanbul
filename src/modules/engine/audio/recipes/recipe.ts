import type { SoundId } from '@contracts/ext/audio.ts';
import type { Sketch } from '../dsp/sketch.ts';

/** How one sound is drawn. Pure: the same id and variant always give the same samples. */
export interface Recipe {
  seconds: number;
  /** Loudest 100 ms in dB (see `dsp/level.ts`): the loudness at arm's length, compressed for loudspeakers. */
  level: number;
  loop?: boolean;
  stereo?: boolean;
  /** Dull sounds need fewer samples. Default 48000. */
  rate?: 24000 | 32000 | 48000;
  /** Different takes; repeated sounds need at least three. Default 1. */
  variants?: number;
  /** Missing for recordings: those are cut out of a file (`samples/`) instead of drawn. */
  draw?(s: Sketch, variant: number): void;
}

export type RecipeBook = Partial<Record<SoundId, Recipe>>;
