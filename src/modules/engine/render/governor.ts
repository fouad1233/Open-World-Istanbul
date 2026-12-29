import type { QualityLevel } from '@contracts';
import { FASTEST, NOTHING, roomFor } from './calibration.ts';
import { HeatWatch, type Load } from './governor-heat.ts';
import { LEVELS, SCALES } from './quality.ts';

/** Frames per decision. The median ignores single hitches from streaming or shader builds. */
const WINDOW = 40;
/** The step of `SCALES` with the usual pixels of a preset. Down two steps at a time, otherwise the gain drowns in the noise; up again one by one. */
const USUAL = SCALES.indexOf(1);
/** Multiples of the time a picture has: slower than SLOW (under 90 % of the wanted pictures) needs help, faster than STEADY holds the pace. */
const SLOW = 1.115;
const STEADY = 1.045;
const VERY_SLOW = 1.62;
/** Below about 70 % of the wanted pictures another preset is worth the cover that hides its change. */
const POOR = 1.44;
/**
 * Seconds that must stay so poor. A card that was measured can draw its preset: what holds it up is a quarter that is being built, and that passes. For it nobody
 * wants a cover over the street and a poorer city for days.
 */
const PATIENCE = 4, PATIENCE_MEASURED = 15;
/**
 * The milliseconds of the card are no measure of its work: with little to do it lowers its clock, and they run on while it waits for the processor in the
 * middle of a picture. Set against the time a picture has they still tell something: when the next step would need no more than BUSY of it, there is room.
 * The same goes for a time with which the best step has held the pace before, up to HOLDS. That the best step is cool enough is known from the calibration.
 */
const BUSY = 0.75, HOLDS = 0.85;
/** A time is shorter only below this share of the one before, everything else is noise. */
const SHORTER = 0.96;
/** Milliseconds of the card: with less a richer preset would stay cool as well. */
const PLENTY = 4;
/** Seconds without a late picture that prove a load can be held. */
const PROOF = 4;
/** Seconds before the next step up: after slow pictures at first, twice as long after every step up that brought slow pictures within TRIED, and at most. */
const BACKOFF = 6, TRIED = 10, LONGEST = 240;
/** Steps down for heat alone, seconds between two of them, and seconds of cool before one is given back. */
const HEAT_STEPS = 3, HEAT_WAIT = 60, HEAT_REST = 150;

/** `better`: a richer preset would run well, see `better`; it is for the next start, because a change builds all shaders anew. */
export type Change = 'none' | 'scale' | 'level' | 'better';

/** What the governor may know about a picture besides its two times. */
export type Circumstances = Partial<Omit<Load, 'intervalMs'>>;

/**
 * Holds the wanted pace (`goalMs`, 60 frames per second if nothing is said) in "auto": first by the render scale, then by a simpler preset. A richer one is only
 * recommended for the next start (`calibration.ts` looks for the right one behind the first loading screen). It never swings between two
 * states: a step up that turned out too expensive is tried again only after a wait that doubles each time, and when fewer
 * pixels do not make frames shorter (the processor or the display is the limit) the picture stays sharp.
 * A device that throttles (`governor-heat.ts`) gets one small step less before its pictures come late, and slowly gets it back.
 */
export class Governor {
  level: QualityLevel;
  better: QualityLevel | undefined;
  readonly max: QualityLevel;
  #step: number;
  /** The best step for the preset it began with, and whether that was measured. */
  readonly #most: number;
  readonly #home: QualityLevel;
  readonly #measured: boolean;
  /** The longest time of the card at the best step with which the pictures came in time. */
  #held = 0;
  readonly #samples = new Float64Array(WINDOW);
  #count = 0;
  /** Seconds of play time seen so far. */
  #clock = 0;
  #upAfter = 0;
  #backoff = BACKOFF;
  /** Second of the last step up. */
  #upAt = -Infinity;
  #slowSince = -1;
  /** Decisions in a row that found the frames too slow. */
  #slows = 0;
  #steadySince = -1;
  /** The step that held the pace last; -1 = none yet. */
  #good = -1;
  /** The last step down and the times of picture and card before it, to see whether it helped. */
  #trial: { median: number; gpuMs: number; level: QualityLevel } | undefined;
  #useless = 0;
  /** Pixels are not the limit at this frame time; believed until the frame time changes or the time is up. */
  #accepted = { median: 0, until: 0 };
  /** No simpler preset before this second. */
  #levelAfter = 0;
  readonly #failed = new Set<QualityLevel>();
  /** Milliseconds a picture has. */
  #goal = FASTEST;
  readonly #heat = new HeatWatch();
  /** Steps given up for heat; the best scale is so much lower. */
  #warm = 0;
  #heatAfter = 0;
  /** Million pixels before the last step for heat. */
  #workBefore = 0;

  /** `most` = the scale the calibration has found for `level`; absent = nobody could measure it. */
  constructor(level: QualityLevel, max: QualityLevel, most?: number) {
    this.level = this.#home = level;
    this.max = max;
    this.#measured = most !== undefined;
    this.#most = this.#step = most === undefined ? USUAL : Math.max(0, SCALES.findLastIndex((s) => s < most + 0.001));
  }

  /** The best scale of the preset it began with. */
  get most(): number {
    return SCALES[this.#most]!;
  }

  get scale(): number {
    return SCALES[this.#step]!;
  }

  get heat(): string {
    return this.#warm ? `warm ${this.#warm}` : 'cool';
  }

  /** The best step that heat allows. */
  get #top(): number {
    return Math.max(0, (this.level === this.#home ? this.#most : USUAL) - this.#warm);
  }

  /** Call once per frame. `gpuMs` is 0 when the device cannot measure it. */
  frame(intervalMs: number, gpuMs: number, { goalMs = FASTEST, cardMs = 0, work = 0, scene = 0, pressed = false }: Circumstances = {}): Change {
    // A hidden tab or a loading pause says nothing about the machine.
    if (intervalMs > 400) {
      this.#count = 0;
      return 'none';
    }
    if (goalMs !== this.#goal && Math.abs(goalMs / this.#goal - 1) > 0.02) {
      this.#goal = goalMs;
      this.#heat.forget(false);
      this.#held = 0;
      this.restart();
    }
    this.#clock += intervalMs / 1000;
    const heat = this.#heat.frame({ intervalMs, cardMs, goalMs, work, scene, pressed });
    if ((heat === 'hot' && this.#yield(work)) || (heat === 'cool' && this.#recover())) return 'scale';
    this.#samples[this.#count++] = intervalMs;
    if (this.#count < WINDOW) return 'none';
    this.#count = 0;
    const median = this.#samples.slice().sort()[WINDOW >> 1]!;
    const share = median / Math.max(goalMs, FASTEST);
    return share > SLOW ? this.#slow(median, share, gpuMs) : share < STEADY ? this.#steady(gpuMs) : 'none';
  }

  /** One small step for heat. True when the scale has changed. */
  #yield(work: number): boolean {
    if (this.#clock < this.#heatAfter) return false;
    this.#heatAfter = this.#clock + HEAT_WAIT;
    // The picture has a smallest size: when the last step took no pixels away, the next one would not either.
    const useless = this.#warm > 0 && work > 0 && work > this.#workBefore * 0.96;
    if (this.#warm >= HEAT_STEPS || this.#step === 0 || useless) return false;
    this.#workBefore = work;
    this.#warm++;
    this.#step = Math.max(0, Math.min(this.#step, this.#top + 1) - 1);
    this.#trial = undefined;
    this.#good = -1;
    return true;
  }

  /** Cool for a while: one step comes back. */
  #recover(): boolean {
    if (!this.#warm || this.#clock < this.#heatAfter + HEAT_REST - HEAT_WAIT) return false;
    this.#heatAfter = this.#clock + HEAT_WAIT;
    this.#warm--;
    // Heat took this step, not the pace: it comes back without asking for proof of room.
    this.#step = Math.min(this.#top, this.#step + 1);
    return true;
  }

  /** Another preset, other shaders: the card needs a different time for the same pixels. */
  renew(): void {
    this.#heat.forget(true);
    this.#held = 0;
    this.restart();
  }

  /** The preset stays, however slow the pictures are. */
  hold(): void {
    this.#levelAfter = Infinity;
  }

  /** After a resize or a new pace the old numbers mean nothing. */
  restart(): void {
    this.#count = this.#slows = 0;
    this.#slowSince = this.#steadySince = -1;
  }

  #slow(median: number, share: number, gpuMs: number): Change {
    this.#steadySince = -1;
    if (this.#slowSince < 0) this.#slowSince = this.#clock;
    // One bad moment, a new quarter or a crowd, is no reason to touch the picture.
    if (++this.#slows < 2 && share < VERY_SLOW) return 'none';
    const trial = this.#trial;
    this.#trial = undefined;
    const helped = !trial || median < trial.median * SHORTER;
    this.#useless = helped ? 0 : this.#useless + 1;
    // 51 and 42 ms are both three refreshes of 60 Hz. A card that has become faster and still needs more than there is would not hold the richer preset either.
    // Not where the card was measured: then its time is long only because it waits for the processor.
    const hidden = trial && !this.#measured && gpuMs > this.#goal && gpuMs < trial.gpuMs * SHORTER;
    if (!helped && !hidden && trial.level !== this.level) {
      // Even a simpler world is no faster: a slow display or a power-saving mode. Give the player the better picture back.
      this.level = trial.level;
      this.#failed.delete(trial.level);
      this.#levelAfter = this.#clock + 600;
      this.#accept(median, 600);
      return 'level';
    }
    const top = this.#top, accepted = this.#clock < this.#accepted.until && median < this.#accepted.median * 1.25;
    const elsewhere = accepted || this.#useless >= 2 || (gpuMs > 0 && gpuMs < median * 0.6);

    if (!elsewhere && this.#step > 0) {
      this.#wait();
      this.#trial = { median, gpuMs, level: this.level };
      // One step too many is taken back alone.
      this.#step = this.#good >= 0 && this.#good < this.#step ? this.#good : Math.max(0, this.#step - (share > VERY_SLOW ? 4 : 2));
      this.#good = -1;
      return 'scale';
    }
    // Fewer objects help the processor; the smaller steps had a few seconds to prove themselves first.
    const i = LEVELS.indexOf(this.level);
    if (i > 0 && this.#clock - this.#slowSince > (this.#measured ? PATIENCE_MEASURED : PATIENCE) && share > POOR && this.#clock > this.#levelAfter) {
      this.#failed.add(this.level);
      this.#trial = { median, gpuMs, level: this.level };
      this.level = LEVELS[i - 1]!;
      this.#warm = 0;
      // With more pixels than the richer preset had last it would be compared unfairly, and look no faster.
      this.#step = Math.min(this.#step, this.#top);
      this.#useless = 0;
      this.#wait();
      this.renew();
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
    const goal = Math.max(this.#goal, FASTEST);
    if (this.#step === this.#top && this.#clock - this.#steadySince > PROOF) this.#held = Math.max(this.#held, Math.min(gpuMs, goal * HOLDS));
    if (this.#clock < this.#upAfter) return 'none';
    if (this.#step < this.#top) {
      const after = gpuMs * (SCALES[this.#step + 1]! / this.scale) ** 2;
      if (this.#measured ? after > goal * BUSY && gpuMs > this.#held : after > roomFor(goal)) return 'none';
      this.#step++;
      this.#upAt = this.#clock;
      this.#upAfter = this.#clock + 4;
      return 'scale';
    }
    // Only with proof of plenty of room, and never one that failed. Said once. Whoever was measured knows better than one light moment.
    const up = LEVELS[LEVELS.indexOf(this.level) + 1];
    if (up && !this.#measured && !this.better && !this.#warm && LEVELS.indexOf(up) <= LEVELS.indexOf(this.max) && !this.#failed.has(up) && gpuMs > NOTHING && gpuMs < PLENTY && this.#clock - this.#steadySince > 8) {
      this.better = up;
      return 'better';
    }
    return 'none';
  }

  /** A step up that failed is not tried again soon; a bad moment on the way says nothing about the step. */
  #wait(): void {
    if (this.#clock - this.#upAt < TRIED) this.#backoff = Math.min(this.#backoff * 2, LONGEST);
    this.#upAfter = this.#clock + this.#backoff;
  }
}
