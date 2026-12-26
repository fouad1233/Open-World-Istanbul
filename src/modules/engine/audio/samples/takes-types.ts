/** A piece of a file in `public/sounds`. */
export interface Take {
  /** Start and length in seconds. */
  at: number;
  length: number;
  /** Engines: crank speed at playback rate 1. */
  rpm?: number;
}
