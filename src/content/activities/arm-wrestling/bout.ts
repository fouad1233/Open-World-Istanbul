import { clamp } from '@core';

/** One arm against another. `lean` 1 = the rival's hand is on the table, -1 = the player's. */
export class Bout {
  lean = 0;
  breath = 1;
  effort = 0;
  burst = false;
  winner: 'player' | 'rival' | null = null;
  readonly #force: number;
  readonly #next: () => number;
  #wait = 2.2;

  constructor(force: number, next: () => number) {
    this.#force = force;
    this.#next = next;
  }

  update(dt: number, press: boolean): void {
    if (this.winner) return;
    if ((this.#wait -= dt) <= 0) {
      this.burst = !this.burst;
      this.#wait = this.burst ? 1.1 + this.#next() * 0.9 : 1.6 + this.#next() * 2;
    }
    if (press) {
      this.effort = Math.min(1, this.effort + 0.24 * (0.35 + 0.65 * this.breath));
      this.breath = Math.max(0, this.breath - 0.03);
    }
    this.effort = Math.max(0, this.effort - dt * 0.95);
    this.breath = Math.min(1, this.breath + dt * 0.2);
    const rival = this.#force * (this.burst ? 0.8 : 0.34);
    this.lean = clamp(this.lean + (this.effort * 0.78 - rival) * dt * 0.62, -1, 1);
    if (this.lean >= 1) this.winner = 'player';
    if (this.lean <= -1) this.winner = 'rival';
  }
}
