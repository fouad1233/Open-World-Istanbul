/** What the shader of `light-shafts.ts` needs to know from the processor: how much dust hangs in the air and which lamps count. */
import { hazePhase } from '../sky/atmosphere.ts';

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Extra dust per metre that only rays between shadows show. `height` = sine of the height of the sun: in the low sun of morning and evening
 * the air over the streets is full of it, at noon there is none.
 */
export function dustOf(haze: number, mist: number, height: number): number {
  return haze * 11 * (1 - smoothstep(0.22, 0.72, height)) + Math.min(mist, 2e-3) * 0.4;
}

/** The brightest a ray can get, compared to a white wall in the sun: below a hundredth nobody sees it and nothing is painted. */
export function strengthOf(light: number, haze: number, mist: number, dust: number, height: number): number {
  // Nobody plays with the nose in the air: the view goes up to 30 degrees above the horizon.
  const cosine = Math.cos(Math.max(0, Math.asin(Math.min(1, height)) - 0.52));
  return light * hazePhase(Math.min(0.97, cosine)) * (dust * 60 + 1 - Math.exp(-(haze + mist * 0.3) * 120));
}

/** The best `size` of what is offered, without a new object per picture. The last places fade, so a lamp that loses its place does not blink. */
export class Ranking<T> {
  readonly items: T[] = [];
  readonly #scores: number[] = [];
  readonly #size: number;

  constructor(size: number) {
    this.#size = size;
  }

  clear(): void {
    this.items.length = this.#scores.length = 0;
  }

  offer(item: T, score: number): void {
    // One more than asked for: the first loser is the measure of the last winners.
    let i = this.items.length;
    if (i > this.#size && score <= this.#scores[i - 1]!) return;
    if (i <= this.#size) i++;
    for (i--; i > 0 && this.#scores[i - 1]! < score; i--) {
      this.items[i] = this.items[i - 1]!;
      this.#scores[i] = this.#scores[i - 1]!;
    }
    this.items[i] = item;
    this.#scores[i] = score;
  }

  /** 0..1 for the place `i`. */
  share(i: number): number {
    const limit = this.#scores[this.#size] ?? 0;
    return Math.min(1, Math.max(0, (this.#scores[i]! - limit) / Math.max(1e-9, this.#scores[i]! * 0.3)));
  }

  get count(): number {
    return Math.min(this.#size, this.items.length);
  }
}
