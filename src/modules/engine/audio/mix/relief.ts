import type { Limits } from './hearing.ts';

/** Seconds per second that may be missing before it counts: a single break while the city loads is no reason to give up voices. */
const TORN = 0.03;
/** Voices given up at once, and the least that stay. */
const STEP = 4, LEAST: Limits = { voices: 10, heavy: 3, loops: 6 };
/** Seconds without a break until some of them come back. */
const CALM = 5;

/**
 * Fewer voices where a device cannot keep up. The browser counts how long the loudspeaker had nothing to play: a sound that is torn 25 times
 * a second is no sound at all, eighteen whole ones instead of twenty-eight are hardly noticed.
 */
export class Relief {
  readonly limits: Limits;
  readonly #full: Limits;
  #lost = 0;
  #calm = 0;

  constructor(full: Limits) {
    this.#full = full;
    this.limits = { ...full };
  }

  /** Call once a second. `lost` = seconds without sound since the loudspeaker was switched on. */
  step(lost: number): void {
    const torn = lost - this.#lost > TORN, { limits } = this, full = this.#full;
    this.#lost = lost;
    if (!torn && ++this.#calm < CALM) return;
    this.#calm = 0;
    limits.voices = torn ? Math.max(LEAST.voices, limits.voices - STEP) : Math.min(full.voices, limits.voices + STEP / 2);
    for (const kind of ['heavy', 'loops'] as const) limits[kind] = Math.max(LEAST[kind], Math.round((full[kind] * limits.voices) / full.voices));
  }
}
