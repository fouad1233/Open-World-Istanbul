import type { QualityLevel } from '@contracts';
import { LEVELS } from './quality.ts';

/** Frames without a word after a change (they still carry the old load), and frames that are measured. */
const REST = 6, WINDOW = 16;
/**
 * Milliseconds the card may need for one picture. A better preset costs about twice as much. At 60 pictures a second 10 ms keep it busy for
 * 60 % of the time; more is possible, but then every laptop gets loud and every phone hot.
 */
const ROOM = 4, FULL = 10;
/** Where the card cannot be asked: time between two pictures as a multiple of the time one has at the measured pace. */
const TOO_SLOW = 1.14;

/**
 * Finds the right preset behind the loading screen, once for every graphics card. A change of preset builds all shaders anew;
 * nobody notices that here, and everybody would a few seconds into the game.
 */
export class Calibration {
  level: QualityLevel;
  done = false;
  readonly #max: QualityLevel;
  readonly #times: number[] = [];
  #rest = REST;
  /** Presets that were too much. */
  #ceiling = LEVELS.length;

  constructor(level: QualityLevel, max: QualityLevel) {
    this.level = level;
    this.#max = max;
  }

  /** One finished picture with all shaders in place. `gpuMs` is 0 when the card cannot measure itself, `goalMs` the time a picture has on this screen: 22.2 at 90 Hz. True when `level` has changed. */
  frame(intervalMs: number, gpuMs: number, goalMs = 1000 / 60): boolean {
    if (this.done || intervalMs > 400) return false;
    if (this.#rest > 0) {
      this.#rest--;
      return false;
    }
    this.#times.push(gpuMs || intervalMs);
    if (this.#times.length < WINDOW) return false;
    const median = this.#times.sort((a, b) => a - b)[WINDOW >> 1]!, i = LEVELS.indexOf(this.level);
    this.#times.length = 0;
    if (median > (gpuMs ? FULL : goalMs * TOO_SLOW) && i > 0) {
      this.#ceiling = i;
      return this.#go(i - 1);
    }
    if (gpuMs && median < ROOM && i + 1 < this.#ceiling && i < LEVELS.indexOf(this.#max)) return this.#go(i + 1);
    this.done = true;
    return false;
  }

  #go(i: number): boolean {
    this.level = LEVELS[i]!;
    this.#rest = REST;
    return true;
  }
}
