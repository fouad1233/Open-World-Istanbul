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

/** Is the city around the player ready to be seen? Calm for some frames in a row, or the patience is over. */
export class Settled {
  #quiet = 0;
  #age = 0;
  readonly #frames: number;
  readonly #patience: number;

  constructor(frames = 12, patience = 40) {
    this.#frames = frames;
    this.#patience = patience;
  }

  step(dt: number, busy: boolean): boolean {
    this.#age += dt;
    this.#quiet = busy ? 0 : this.#quiet + 1;
    return this.#quiet >= this.#frames || this.#age >= this.#patience;
  }
}

/** `Building Istanbul: 67%` → `Building Istanbul`: the screen has one percentage of its own, two would contradict. */
export const withoutPercent = (label: string): string => label.replace(/[\s:]*(%\d+|\d+%)\s*$/, '');
