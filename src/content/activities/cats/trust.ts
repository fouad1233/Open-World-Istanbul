import { clamp } from '@core';

/** A cat that has to be won: come closer while its ears are up, freeze when they go back. */
export class Trust {
  /** 0..100 */
  value: number;
  /** The cat is startled right now. */
  wary = false;
  /** 0..1 how far the hand is stretched out. */
  hand = 0;
  scratched = false;
  readonly #next: () => number;
  #wait = 1.5;
  #startled = 0;

  constructor(start: number, next: () => number) {
    this.value = start;
    this.#next = next;
  }

  update(dt: number, reach: boolean): void {
    if ((this.#wait -= dt) <= 0) {
      this.wary = !this.wary;
      // A friend is startled less often and calms down sooner.
      const calm = this.value / 100;
      this.#wait = this.wary ? 1.5 - calm * 0.6 + this.#next() * 0.5 : 1.3 + calm * 1.6 + this.#next() * 1.8;
    }
    this.hand = clamp(this.hand + (reach ? dt * 0.9 : -dt * 2.2), 0, 1);
    if (this.wary && this.hand > 0.12) this.value -= dt * (8 + 20 * this.hand);
    else if (!this.wary) this.value += dt * (1.2 + this.hand * 13);
    this.#startled = this.wary ? this.#startled + dt : 0;
    if (this.#startled > 0.55 && this.hand > 0.6) this.scratched = true;
    this.value = clamp(this.value, 0, 100);
  }
}
