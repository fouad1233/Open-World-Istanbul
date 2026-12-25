export const COLUMNS = 6;
/** Heat of one side: golden from here, black from there. */
export const READY = 0.72, BURNT = 1;

interface Nut { id: number; heat: number; pace: number; turned: boolean; turnedAt: number }

/** Eighteen places over the coals. A nut needs both sides golden. */
export class Pan {
  readonly nuts: Array<Nut | null>;
  good = 0;
  burnt = 0;
  readonly #next: () => number;
  readonly #empty: number[];
  #id = 0;

  constructor(next: () => number) {
    this.#next = next;
    this.nuts = Array.from({ length: COLUMNS * 3 }, () => null);
    this.#empty = this.nuts.map((_, i) => i * 0.45 * next());
  }

  update(dt: number): void {
    for (const [i, n] of this.nuts.entries()) {
      if (n) n.heat += dt * n.pace;
      else if ((this.#empty[i]! -= dt) <= 0) this.nuts[i] = { id: this.#id++, heat: 0, pace: 0.1 + this.#next() * 0.09, turned: false, turnedAt: -9 };
    }
  }

  touch(i: number, time: number): 'turned' | 'good' | 'raw' | 'burnt' | null {
    const n = this.nuts[i];
    if (!n) return null;
    if (n.heat >= BURNT) this.burnt++;
    else if (n.heat >= READY && !n.turned) {
      Object.assign(n, { heat: 0.15, turned: true, turnedAt: time });
      return 'turned';
    } else if (n.heat < READY && !n.turned) {
      // Too early: it only hops.
      n.turnedAt = time;
      return 'turned';
    }
    const result = n.heat >= BURNT ? 'burnt' : n.heat >= READY ? 'good' : 'raw';
    if (result === 'good') this.good++;
    if (result === 'raw') this.burnt++;
    this.nuts[i] = null;
    this.#empty[i] = 0.6 + this.#next();
    return result;
  }
}
