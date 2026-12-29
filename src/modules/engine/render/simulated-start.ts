import type { QualityLevel } from '@contracts';
import { Automatic, type Stage } from './automatic.ts';
import { pixelRatio } from './quality.ts';

/** A card in two numbers for every preset: milliseconds at full speed that do not depend on the pixels, and milliseconds per million of them. */
export type Card = Record<QualityLevel, readonly [fixed: number, perMillion: number]>;
/** An M1, fitted to what GitHub's Mac needed when nothing disturbed it (README). `ultra` is a guess. */
export const M1: Card = { low: [5.2, 5.5], medium: [9.5, 4.8], high: [12, 5.2], ultra: [17, 5.5] };
export interface Window { w: number; h: number; ratio: number }
export const MACBOOK: Window = { w: 1440, h: 900, ratio: 2 }, FULL_HD: Window = { w: 1920, h: 1080, ratio: 1 };

export interface Machine {
  /** Multiples of an M1. */
  speed: number;
  window: Window;
  /** The card has a clock. */
  clock?: boolean;
  /** What the clock makes of the true milliseconds. */
  told?: (ms: number, second: number) => number;
  /** Milliseconds of the processor for one picture. */
  processor?: (second: number, level: QualityLevel) => number;
  /** Seconds until all shaders of a preset are built, once per start. */
  shaders?: number | Partial<Record<QualityLevel, number>>;
  /** Second in which the street around the camera stands. */
  street?: number;
  wish?: number;
  hertz?: number;
  /** Days since the first start. */
  day?: number;
}

/** `Settled` of the loading module: says when the first loading screen opens. */
export interface Opener { step(dt: number, busy: boolean, missing: number, measuring: boolean, street: boolean): boolean }

const DAY = 86400e3;
/** Pictures without a missing shader, and seconds a cover in play waits after a change: as in `render-system.ts`. */
const CALM = 3, PATIENCE = 20;

/** One start of the game without a card, a page or a renderer, on simulated time: `Automatic` with everything it needs around it. */
export class SimulatedStart implements Stage {
  readonly card = 'nvidia test';
  readonly software = false;
  readonly handheld = false;
  readonly automatic = true;
  readonly full = true;
  readonly machine: Machine;
  readonly quality: Automatic;
  /** The preset that is drawn, and all there were. */
  level: QualityLevel;
  readonly levels: QualityLevel[];
  /** Size of the scene in the last picture; another one only after `resize`. */
  scale = 1;
  wish: number;
  covered = true;
  /** Paused, without the focus, or behind the start menu. */
  rests = false;
  searching = false;
  /** Second in which the first loading screen has opened. */
  opened = Infinity;
  seconds = 0;
  pictures = 0;
  readonly #opener: Opener;
  readonly #built = new Map<QualityLevel, number>();
  #resized = true;
  #calm = 0;
  #changed = 0;
  #read = 0;
  #lost = false;
  #seed = 11;

  constructor(machine: Machine, opener: Opener, guess: QualityLevel = 'high') {
    this.machine = machine;
    this.#opener = opener;
    this.wish = machine.wish ?? 30;
    this.quality = new Automatic(this, { level: guess, max: 'ultra' });
    this.quality.follow();
    this.level = this.quality.level;
    this.levels = [this.level];
  }

  get clock(): boolean {
    return this.machine.clock ?? true;
  }

  get goalMs(): number {
    return 1000 / (this.searching ? 60 : this.wish);
  }

  get complete(): boolean {
    return this.#calm >= CALM;
  }

  get stands(): boolean {
    return this.seconds >= (this.machine.street ?? 0);
  }

  get now(): number {
    return (this.machine.day ?? 0) * DAY + this.seconds * 1000;
  }

  circumstances(): object {
    return { goalMs: this.goalMs };
  }

  pixels(level: QualityLevel, scale: number): number {
    const { w, h, ratio } = this.machine.window;
    return w * h * pixelRatio(level, w, h, ratio, scale) ** 2;
  }

  take(level: QualityLevel): void {
    this.level = level;
    this.levels.push(level);
    this.#resized = true;
    this.#calm = 0;
    this.quality.renew();
    this.#cover();
  }

  resize(): void {
    this.#resized = true;
  }

  measuring(on: boolean): void {
    this.searching = on;
  }

  log(): void {}

  /** Another frame rate in the settings. */
  wishes(pictures: number): void {
    this.wish = pictures;
    this.quality.follow();
    if (this.quality.level !== this.level) this.take(this.quality.level);
    else if (this.searching) this.#cover();
  }

  lose(): void {
    this.#lost = true;
    this.quality.lost();
  }

  /** Draws until `stop` says so, for so many seconds at most. */
  run(seconds: number, stop: () => boolean = () => false): this {
    const end = this.seconds + seconds;
    while (this.seconds < end && !stop()) this.#picture();
    return this;
  }

  /** Through the first loading screen. */
  open(): this {
    return this.run(400, () => !this.covered);
  }

  /** Pictures a second in the next ten. */
  pace(): number {
    const { pictures, seconds } = this;
    this.run(10);
    return (this.pictures - pictures) / (this.seconds - seconds);
  }

  #cover(): void {
    this.covered = true;
    this.#changed = this.seconds;
  }

  #picture(): void {
    const { machine, level } = this, { shaders = 0.3 } = machine, refresh = 1000 / (machine.hertz ?? 60), [fixed, per] = M1[level];
    if (this.#resized) this.scale = this.quality.scale;
    this.#resized = false;
    this.#seed = (this.#seed * 16807) % 2147483647;
    // Whatever disturbs a picture makes it slower.
    const card = ((fixed + (per * this.pixels(level, this.scale)) / 1e6) / machine.speed) * (1 + 0.03 * (this.#seed / 2147483647));
    const ms = Math.max(card, machine.processor?.(this.seconds, level) ?? 5), interval = Math.max(Math.ceil(ms / refresh), Math.round(this.goalMs / refresh)) * refresh;
    if (!this.#built.has(level)) this.#built.set(level, this.seconds + (typeof shaders === 'number' ? shaders : shaders[level] ?? 0.3));
    this.seconds += interval / 1000;
    this.pictures++;
    const missing = Math.ceil(Math.max(0, this.#built.get(level)! - this.seconds) * 10);
    this.#calm = missing ? 0 : this.#calm + 1;
    // Without a clock the page hears of a finished picture a little later.
    this.#read = machine.clock === false ? card + 2 : machine.told?.(card, this.seconds) ?? card;
    if (!this.#lost) this.quality.picture(interval, this.#read);
    this.#uncover(interval / 1000, missing);
  }

  #uncover(dt: number, missing: number): void {
    if (!this.covered) return;
    const busy = !this.#lost && (!this.complete || this.searching);
    if (this.opened < Infinity) this.covered = busy && this.seconds - this.#changed < PATIENCE;
    else if (this.#opener.step(dt, busy || !this.stands, missing, this.searching, this.stands)) {
      this.covered = false;
      this.opened = this.seconds;
    }
  }
}
