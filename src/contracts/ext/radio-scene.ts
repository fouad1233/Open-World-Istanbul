/** What a talk station may know about the game, so that its bulletins fit the hour and the sky. */
import type { WeatherId } from '../render.ts';

export interface RadioScene {
  /** Hours, 0..24. */
  hour: number;
  weather: WeatherId;
}

declare module '../audio.ts' {
  interface RadioStation {
    /** Called once by the `radio` module; the station calls `scene` whenever it writes a new text. */
    watchScene?(scene: () => RadioScene | null): void;
  }
}
