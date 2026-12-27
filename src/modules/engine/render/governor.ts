import type { QualityLevel } from '@contracts';
import { LEVELS } from './quality.ts';

/** Frames per decision. The median ignores single hitches from streaming or shader builds. */
const WINDOW = 40;
/** Steps too small to be seen one by one. Down two at a time, otherwise the gain drowns in the noise; up again one by one. */
const SCALES = [0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1] as const;
/** Milliseconds: 60 Hz is 16.7; slower than SLOW needs help, faster than STEADY holds the display rate. */
const SLOW = 18.6;
const STEADY = 17.4;
const VERY_SLOW = 27;
/** Below about 42 frames a second another preset is worth the cover that hides its change; a screen of 90 Hz shows every second picture in 22.2. */
const POOR = 24;
/** Milliseconds of the card per picture: up to COOL the picture may get sharper again, below PLENTY a richer preset would stay cool as well. */
const COOL = 10, PLENTY = 4;

/** `better`: a richer preset would run well, see `better`; it is for the next start, because a change builds all shaders anew. */
export type Change = 'none' | 'scale' | 'level' | 'better';

/**
 * Holds about 60 frames per second in "auto": first by the render scale, then by a simpler preset. A richer one is only
 * recommended for the next start (`calibration.ts` looks for the right one behind the first loading screen). It never swings between two
 * states: a step that turned out too expensive is tried again only after a wait that doubles each time, and when fewer
 * pixels do not make frames shorter (the processor or the display is the limit) the picture stays sharp.
 */
export class Governor {
  level: QualityLevel;
  better: QualityLevel | undefined;
  readonly max: QualityLevel;
  #step = SCALES.length - 1;
  readonly #samples = new Float64Array(WINDOW);
  #count = 0;
  /** Seconds of play time seen so far. */
  #clock = 0;
  #upAfter = 0;
  #backoff = 6;
  #slowSince = -1;
  /** Decisions in a row that found the frames too slow. */
  #slows = 0;
  #steadySince = -1;
  /** The step that held 60 frames last; -1 = none yet. */
  #good = -1;
  /** The last step down and the frame time before it, to see whether it helped. */
  #trial: { median: number; level: QualityLevel } | undefined;
  #useless = 0;
  /** Pixels are not the limit at this frame time; believed until the frame time changes or the time is up. */
  #accepted = { median: 0, until: 0 };
  /** No simpler preset before this second. */
  #levelAfter = 0;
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
    this.#count = this.#slows = 0;
    this.#slowSince = this.#steadySince = -1;
  }

  #slow(median: number, gpuMs: number): Change {
    this.#steadySince = -1;
    if (this.#slowSince < 0) this.#slowSince = this.#clock;
    // One bad moment, a new quarter or a crowd, is no reason to touch the picture.
    if (++this.#slows < 2 && median < VERY_SLOW) return 'none';
    const trial = this.#trial;
    this.#trial = undefined;
    const helped = !trial || median < trial.median * 0.96;
    this.#useless = helped ? 0 : this.#useless + 1;
    if (!helped && trial.level !== this.level) {
      // Even a simpler world is no faster: a slow display or a power-saving mode. Give the player the better picture back.
      this.level = trial.level;
      this.#failed.delete(trial.level);
      this.#levelAfter = this.#clock + 600;
      this.#accept(median, 600);
      return 'level';
    }
    const top = SCALES.length - 1, accepted = this.#clock < this.#accepted.until && median < this.#accepted.median * 1.25;
    const elsewhere = accepted || this.#useless >= 2 || (gpuMs > 0 && gpuMs < median * 0.6);

    if (!elsewhere && this.#step > 0) {
      this.#wait();
      this.#trial = { median, level: this.level };
      // One step too many is taken back alone.
      this.#step = this.#good >= 0 && this.#good < this.#step ? this.#good : Math.max(0, this.#step - (median > VERY_SLOW ? 4 : 2));
      this.#good = -1;
      return 'scale';
    }
    // Fewer objects help the processor; the smaller steps had a few seconds to prove themselves first.
    const i = LEVELS.indexOf(this.level);
    if (i > 0 && this.#clock - this.#slowSince > 4 && median > POOR && this.#clock > this.#levelAfter) {
      this.#failed.add(this.level);
      this.#trial = { median, level: this.level };
      this.level = LEVELS[i - 1]!;
      this.#step = top;
      this.#useless = 0;
      this.#wait();
      this.restart();
      return 'level';
    }
    if (elsewhere && this.#step < top) {
      this.#step = Math.min(top, this.#step + 2);
      if (!accepted) this.#accept(median, 90);
      return 'scale';
    }
    return 'none';
  }

  #accept(median: number, seconds: number): void {
    this.#accepted = { median, until: this.#clock + seconds };
    this.#useless = 0;
  }

  #steady(gpuMs: number): Change {
    this.#slowSince = -1;
    this.#slows = 0;
    this.#trial = undefined;
    if (this.#steadySince < 0) this.#steadySince = this.#clock;
    this.#good = this.#step;
    if (this.#clock < this.#upAfter) return 'none';
    if (this.#step < SCALES.length - 1) {
      const next = SCALES[this.#step + 1]!, now = this.scale;
      if (gpuMs > 0 && gpuMs * (next / now) ** 2 > COOL) return 'none';
      this.#step++;
      this.#upAfter = this.#clock + 4;
      return 'scale';
    }
    // Only with proof of plenty of room, and never one that failed. Said once.
    const up = LEVELS[LEVELS.indexOf(this.level) + 1];
    if (up && !this.better && LEVELS.indexOf(up) <= LEVELS.indexOf(this.max) && !this.#failed.has(up) && gpuMs > 0 && gpuMs < PLENTY && this.#clock - this.#steadySince > 8) {
      this.better = up;
      return 'better';
    }
    return 'none';
  }

  #wait(): void {
    this.#upAfter = this.#clock + this.#backoff;
    this.#backoff = Math.min(this.#backoff * 2, 240);
  }
}
