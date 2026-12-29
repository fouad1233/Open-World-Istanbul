import type { QualityLevel } from '@contracts';
import { LEVELS, SCALES } from './quality.ts';

/** The richest picture that leaves a card enough rest. `ms` = what it needs at full speed, 0 where the card has no clock to ask. */
export interface Fit { level: QualityLevel; scale: number; ms: number }

/** What is needed to weigh pictures: milliseconds one may cost, and how many pixels a preset has at a scale. */
export interface Scales { room: number; pixels(level: QualityLevel, scale: number): number }

/** Nobody loses sharpness for more than 60 pictures a second. */
export const FASTEST = 1000 / 60;
/** Pictures without a word after a change (they still carry the old load), and pictures that are measured. */
const REST = 6, WINDOW = 16, WINDOW_FULL = 12;
/** Milliseconds: longest wait until a card runs at full speed, and for an answer: a clock that says nothing for so long is none. */
const WARM = 1200, SILENCE = 8000;
/** No card draws a city in fewer milliseconds: such an answer is none. */
export const NOTHING = 0.2;
/** Milliseconds: longer than that no picture takes in a game that can be played. One of them is a hitch or a tab that was hidden, CRAWL in a row are a card far too weak or a processor that is busy. */
const LONG = 400, CRAWL = 5;
/** Whatever disturbs a picture makes it slower, never faster: the truth lies a little below the middle. */
const TRUTH = 0.35;
/** A richer preset is worth a fifth of its pixels: with this scale it still beats the poorer one. */
const ENOUGH = 0.9;
/**
 * Multiples of the time of a preset, from the numbers of an M1 (README): the next one needs at least NEXT. When the one before, with ENOUGH
 * of its pixels, must need more than there is, it is skipped: every attempt costs seconds of building shaders.
 */
const NEXT = 1.45, BEFORE = 0.43;
/** Without a clock: the same limits at any pace, and the time between two pictures as a multiple of the time one has. */
const LITTLE = 4, FULL = 10, TOO_SLOW = 1.14;

/**
 * Milliseconds the card may need for one picture at full speed: 10 at 60 pictures a second, which is 60 % of the time, 16.7 at 30, which is
 * half of it. More is possible, but then every laptop gets loud and hot. Fewer pictures may cost more each and still leave more rest.
 */
export const roomFor = (goalMs: number): number => 10 / 3 + 0.4 * Math.max(goalMs, FASTEST);

/**
 * Finds the right picture behind the loading screen, once for every graphics card: the richest preset that fits with at least four fifths of
 * its pixels, and then as many pixels as there is room for. A change of preset builds all shaders anew; nobody notices that here, and
 * everybody would a few seconds into the game. A card without a clock is only asked for its preset.
 */
export class Calibration {
  level: QualityLevel;
  scale = 1;
  done = false;
  /** Milliseconds of the answer, as soon as there is one. */
  ms = 0;
  readonly #max: number;
  readonly #scales: Scales | undefined;
  readonly #times: number[] = [];
  #rest = REST;
  #warm = WARM;
  #silent = 0;
  /** Long pictures in a row. */
  #long = 0;
  /** They are the fault of the processor, as the clock of the card says, so its answers count all the same. */
  #excused = false;
  /** Presets from here on were too much. */
  #ceiling = LEVELS.length;
  /** Milliseconds of the present preset with its usual pixels, and of the one before when that is known to fit. */
  #usual = 0;
  #before = 0;
  /** The richest preset that was weighed and has room to spare. */
  #proved: QualityLevel | undefined;

  /** `scales` only for a card with a clock. */
  constructor(level: QualityLevel, max: QualityLevel, scales?: Scales) {
    this.level = level;
    this.#max = LEVELS.indexOf(max);
    this.#scales = scales;
  }

  /** The preset to play with when nobody waits for the answer: a richer one that was only being tried does not count. */
  get safe(): QualityLevel {
    return this.#proved && LEVELS.indexOf(this.#proved) < LEVELS.indexOf(this.level) ? this.#proved : this.level;
  }

  /**
   * One finished picture with all shaders in place. `gpuMs` is 0 when nothing is known, `goalMs` the time a picture has on this screen: 22.2 at 90 Hz,
   * `full` = the card has its highest clock. True when `level` or `scale` has changed.
   */
  frame(intervalMs: number, gpuMs: number, goalMs = FASTEST, full = true): boolean {
    if (this.done) return false;
    if (this.#rest > 0) {
      this.#rest--;
      return false;
    }
    if (intervalMs > LONG && !this.#excused) return ++this.#long >= CRAWL && this.#crawl(gpuMs < NOTHING ? intervalMs : gpuMs);
    this.#long = 0;
    const scales = this.#scales;
    if (scales) {
      if ((this.#silent += Math.min(intervalMs, LONG)) > SILENCE) return this.#settle(1, 0);
      if (!full) this.#warm -= intervalMs;
      if (gpuMs < NOTHING || (!full && this.#warm > 0)) return false;
    }
    this.#times.push(gpuMs || intervalMs);
    const many = scales ? WINDOW_FULL : WINDOW;
    if (this.#times.length < many) return false;
    const times = this.#times.splice(0).sort((a, b) => a - b);
    this.#silent = 0;
    return scales ? this.#weigh(times[Math.floor(many * TRUTH)]!, scales) : this.#listen(times[many >> 1]!, gpuMs > 0, goalMs);
  }

  #weigh(ms: number, { room, pixels }: Scales): boolean {
    const { level, scale } = this, i = LEVELS.indexOf(level);
    if (scale === 1) {
      this.#usual = ms;
      if (ms > room) return i > 0 && ms * ENOUGH ** 2 > room ? this.#down(ms, room) : this.#size(i > 0 ? ENOUGH : SCALES[0]);
      if (i < this.#max && i + 1 < this.#ceiling && ms * NEXT <= room) {
        this.#before = ms;
        return this.#rise(i);
      }
      return this.#spare(room, pixels);
    }
    if (scale < 1 && i > 0 && ms > room) return this.#down(this.#usual, room);
    // Two sizes are known, all others lie on the line between them.
    const least = Math.min(1, scale), most = Math.max(1, scale), here = pixels(level, scale), way = pixels(level, 1) - here;
    const at = (s: number): number => ms + (way ? ((this.#usual - ms) / way) * (pixels(level, s) - here) : 0);
    const best = SCALES.findLast((s) => s >= least && s <= most && at(s) <= room) ?? least;
    return this.#settle(best, at(best));
  }

  /** Nothing richer fits. More pixels for this one, if there are any left and room for them. */
  #spare(room: number, pixels: Scales['pixels']): boolean {
    const most = SCALES.findLast((s, k) => s > 1 && pixels(this.level, s) > pixels(this.level, SCALES[k - 1]!) * 1.01);
    return most && this.#usual < room * 0.95 ? this.#size(most) : this.#settle(1, this.#usual);
  }

  /** Too much. After an attempt the preset before is known to fit and need not be measured again. */
  #down(ms: number, room: number): boolean {
    const i = LEVELS.indexOf(this.level);
    this.#ceiling = i;
    if (!this.#before) return this.#go(i > 1 && ms * BEFORE > room ? i - 2 : i - 1);
    this.#go(i - 1);
    this.#usual = this.#before;
    this.#spare(room, this.#scales!.pixels);
    return true;
  }

  /** Pictures one can count: nothing has to be measured to know that this is too much. */
  #crawl(ms: number): boolean {
    this.#long = 0;
    const i = LEVELS.indexOf(this.level), scales = this.#scales;
    if (scales && ms <= scales.room) {
      this.#excused = true;
      return false;
    }
    if (!i) return this.#settle(scales ? SCALES[0] : 1, scales ? ms : 0);
    if (scales) return this.#down(ms, scales.room);
    this.#ceiling = i;
    return this.#go(Math.max(0, i - 2));
  }

  /** Milliseconds until a picture is done, without a clock. */
  #listen(median: number, told: boolean, goalMs: number): boolean {
    const i = LEVELS.indexOf(this.level);
    if (median > (told ? FULL : goalMs * TOO_SLOW) && i > 0) {
      this.#ceiling = i;
      return this.#go(i - 1);
    }
    if (told && median < LITTLE && i + 1 < this.#ceiling && i < this.#max) return this.#rise(i);
    this.done = true;
    return false;
  }

  #rise(from: number): boolean {
    this.#proved = LEVELS[from];
    return this.#go(from + 1);
  }

  #go(i: number): boolean {
    this.level = LEVELS[i]!;
    this.scale = 1;
    this.#excused = false;
    this.#rest = REST;
    // While shaders are built the card has nothing to do and slows down again.
    this.#warm = WARM;
    return true;
  }

  #size(scale: number): boolean {
    this.scale = scale;
    this.#rest = REST;
    return true;
  }

  #settle(scale: number, ms: number): boolean {
    const changed = scale !== this.scale;
    this.scale = scale;
    this.ms = ms;
    this.done = true;
    return changed;
  }
}
