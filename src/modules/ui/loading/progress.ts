/** A progress value that only grows, moves smoothly and never pretends to be finished. No DOM, tested. */
export class Progress {
  shown = 0;
  #target = 0;
  #age = 0;
  readonly #expected: number;

  /** `expected` = seconds the wait usually takes, used while nobody reports a real value. */
  constructor(expected = 4) {
    this.#expected = expected;
  }

  report(ratio: number): void {
    this.#target = Math.max(this.#target, Math.min(1, ratio));
  }

  step(dt: number, estimate: boolean): number {
    this.#age += dt;
    // Two thirds after the expected time, then ever slower.
    if (estimate) this.report((1 - Math.exp(-this.#age / this.#expected)) * 0.96);
    this.shown += (this.#target - this.shown) * (1 - Math.exp(-dt * 6));
    if (this.#target - this.shown < 0.002) this.shown = this.#target;
    return this.shown;
  }
}

/** Seconds: so long the cover may wait for one more shader, for the measuring once everything is there, and for everything. */
const NEXT = 90, LIMIT = 240;
/** Seconds of calm that count as much as the wanted number of pictures, with at least so many: twelve pictures of three seconds each prove no more. */
const CALM = 5, FEW = 3;

/**
 * Is the city around the player ready to be seen? Calm for some frames in a row, or the patience is over. A slow card needs longest for
 * the ground and the sky: while shaders are missing and still arrive one by one, the cover stays, for without them the city stands in black.
 * It also stays while the card is measured: that needs all shaders and the street, and ends by itself. Without it the game would begin with a guess.
 */
export class Settled {
  #quiet = 0;
  /** Seconds since the first calm picture. */
  #calm = 0;
  #age = 0;
  #missing = Infinity;
  #arrived = 0;
  readonly #frames: number;
  readonly #patience: number;

  constructor(frames = 12, patience = 40) {
    this.#frames = frames;
    this.#patience = patience;
  }

  /**
   * `missing` = things that are not in the picture because their shader is not ready, `measuring` = the right preset is being looked for,
   * `street` = the street around the player is there: before that nothing can be measured.
   */
  step(dt: number, busy: boolean, missing = 0, measuring = false, street = true): boolean {
    this.#age += dt;
    this.#calm = busy || !this.#quiet ? 0 : this.#calm + dt;
    this.#quiet = busy ? 0 : this.#quiet + 1;
    // Not the fewest so far: before the first picture nothing is missing yet, and a new preset begins with hundreds.
    if (missing < this.#missing || (measuring && !street)) this.#arrived = this.#age;
    this.#missing = missing;
    if (this.#quiet >= this.#frames || (this.#calm >= CALM && this.#quiet >= FEW)) return true;
    return this.#age >= (missing > 0 || measuring ? Math.min(Math.max(this.#patience, this.#arrived + NEXT), LIMIT) : this.#patience);
  }
}

/** `Building Istanbul: 67%` → `Building Istanbul`: the screen has one percentage of its own, two would contradict. */
export const withoutPercent = (label: string): string => label.replace(/[\s:]*(%\d+|\d+%)\s*$/, '');
