import type { QualityLevel } from '@contracts';
import { LEVELS } from './quality.ts';

/** Frames per decision. The median ignores single hitches from streaming or shader builds. */
const WINDOW = 40;
const SCALES = [0.55, 0.65, 0.75, 0.85, 0.92, 1] as const;
/** Milliseconds: 60 Hz is 16.7; slower than SLOW needs help, faster than STEADY holds the display rate. */
const SLOW = 18.6;
const STEADY = 17.4;
const VERY_SLOW = 27;

export type Change = 'none' | 'scale' | 'level';

/**
 * Holds about 60 frames per second in "auto": first by the render scale, then by the preset. It never swings between two
 * states: a step that turned out too expensive is tried again only after a wait that doubles each time, and when fewer
 * pixels do not make frames shorter (the processor or the display is the limit) the picture stays sharp.
 */
export class Governor {
  level: QualityLevel;
  readonly max: QualityLevel;
  #step = SCALES.length - 1;
  readonly #samples = new Float64Array(WINDOW);
  #count = 0;
  /** Seconds of play time seen so far. */
  #clock = 0;
  #upAfter = 0;
  #backoff = 6;
  #slowSince = -1;
  #steadySince = -1;
  /** Median before the last step down, to see whether it helped. */
  #before = 0;
  #useless = 0;
  readonly #failed = new Set<QualityLevel>();

  constructor(level: QualityLevel, max: QualityLevel) {
    this.level = level;
    this.max = max;
  }

  get scale(): number {
    return SCALES[this.#step]!;
  }

  /** Call once per frame. `gpuMs` is 0 when the device cannot measure it. */
  frame(intervalMs: number, gpuMs: number): Change {
    // A hidden tab or a loading pause says nothing about the machine.
    if (intervalMs > 400) {
      this.#count = 0;
      return 'none';
    }
    this.#clock += intervalMs / 1000;
    this.#samples[this.#count++] = intervalMs;
    if (this.#count < WINDOW) return 'none';
    this.#count = 0;
    const median = this.#samples.slice().sort()[WINDOW >> 1]!;
    return median > SLOW ? this.#slow(median, gpuMs) : median < STEADY ? this.#steady(gpuMs) : 'none';
  }

  /** After a resize or a new preset the old numbers mean nothing. */
  restart(): void {
    this.#count = 0;
    this.#before = 0;
    this.#slowSince = this.#steadySince = -1;
  }

  #slow(median: number, gpuMs: number): Change {
    this.#steadySince = -1;
    if (this.#slowSince < 0) this.#slowSince = this.#clock;
    if (this.#before > 0 && median > this.#before * 0.96) this.#useless++;
    else this.#useless = Math.max(0, this.#useless - 1);
    this.#before = 0;
    const limitedElsewhere = this.#useless >= 2 || (gpuMs > 0 && gpuMs < median * 0.6);

    if (!limitedElsewhere && this.#step > 0) {
      this.#wait();
      this.#before = median;
      this.#step = Math.max(0, this.#step - (median > VERY_SLOW ? 2 : 1));
      return 'scale';
    }
    // Fewer objects help the processor; give the smaller steps a few seconds first.
    const i = LEVELS.indexOf(this.level);
    if (i > 0 && this.#clock - this.#slowSince > 4 && median > (limitedElsewhere ? 21 : SLOW)) {
      this.#failed.add(this.level);
      this.level = LEVELS[i - 1]!;
      this.#step = SCALES.length - 1;
      this.#useless = 0;
      this.#wait();
      this.restart();
      return 'level';
    }
    if (this.#useless >= 2 && this.#step < SCALES.length - 1) {
      this.#step = SCALES.length - 1;
      return 'scale';
    }
    return 'none';
  }

  #steady(gpuMs: number): Change {
    this.#slowSince = -1;
    this.#before = 0;
    if (this.#steadySince < 0) this.#steadySince = this.#clock;
    if (this.#clock < this.#upAfter) return 'none';
    if (this.#step < SCALES.length - 1) {
      const next = SCALES[this.#step + 1]!, now = this.scale;
      if (gpuMs > 0 && gpuMs * (next / now) ** 2 > 13) return 'none';
      this.#step++;
      this.#upAfter = this.#clock + 3;
      return 'scale';
    }
    // A better preset costs a rebuild of all shaders: only with proof of plenty of room, and never one that failed.
    const up = LEVELS[LEVELS.indexOf(this.level) + 1];
    if (up && LEVELS.indexOf(up) <= LEVELS.indexOf(this.max) && !this.#failed.has(up) && gpuMs > 0 && gpuMs < 6.5 && this.#clock - this.#steadySince > 8) {
      this.level = up;
      this.restart();
      return 'level';
    }
    return 'none';
  }

  #wait(): void {
    this.#upAfter = this.#clock + this.#backoff;
    this.#backoff = Math.min(this.#backoff * 2, 240);
  }
}
