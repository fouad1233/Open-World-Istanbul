export type Reply = 'deal' | 'lower' | 'insulted' | 'tea' | 'called-back' | 'let-go' | 'angry';

/** Steps people haggle in: 50 lira below a thousand, 100 below ten thousand, 500 above. */
export const roundPrice = (n: number): number => {
  const step = n < 200 ? 5 : n < 1000 ? 10 : n < 10_000 ? 100 : 500;
  return Math.max(step, Math.round(n / step) * step);
};

/**
 * One round of haggling. The seller starts at the price on the tag and never tells how low he would go. Offers near his
 * mind bring the price down, silly ones cost patience; tea calms him, walking away is a gamble. The tag price stays for whoever loses.
 */
export class Haggle {
  readonly list: number;
  ask: number;
  /** Glasses of patience left. */
  patience: number;
  readonly #floor: number;
  readonly #next: () => number;
  #round = 0;
  #tea = false;
  #walked = false;
  result: 'open' | 'deal' | 'lost' = 'open';

  /** `depth` = share of the price the seller can give away at most. */
  constructor(list: number, depth: number, next: () => number) {
    this.list = list;
    this.ask = list;
    this.#next = next;
    this.#floor = list * (1 - depth * (0.65 + 0.35 * next()));
    this.patience = 3 + Math.floor(next() * 3);
  }

  get mayTea(): boolean {
    return !this.#tea && this.result === 'open';
  }

  get mayWalk(): boolean {
    return !this.#walked && this.result === 'open';
  }

  offer(price: number): Reply {
    if (this.result !== 'open') return 'angry';
    const gap = this.ask - this.#floor, wish = this.#floor + gap * Math.max(0, 0.45 - 0.15 * this.#round);
    if (price >= Math.min(this.ask, wish)) {
      this.ask = roundPrice(Math.min(price, this.ask));
      this.result = 'deal';
      return 'deal';
    }
    this.#round++;
    const silly = price < this.#floor * 0.65;
    this.patience -= silly ? 2 : 1;
    if (this.patience <= 0) return this.#lose('angry');
    if (silly) return 'insulted';
    this.ask = roundPrice(Math.max(this.#floor, this.ask - (this.ask - Math.max(price, this.#floor)) * (0.3 + 0.2 * this.#next())));
    return 'lower';
  }

  tea(): Reply {
    if (!this.mayTea) return 'tea';
    this.#tea = true;
    this.patience++;
    this.ask = roundPrice(Math.max(this.#floor, this.ask - this.list * 0.03));
    return 'tea';
  }

  /** The longer one has talked, the more likely he runs after the guest. */
  walk(): Reply {
    if (!this.mayWalk) return 'let-go';
    this.#walked = true;
    if (this.#next() > 0.35 + 0.18 * this.#round) return this.#lose('let-go');
    this.ask = roundPrice(this.#floor + (this.ask - this.#floor) * 0.2);
    return 'called-back';
  }

  #lose(why: 'angry' | 'let-go'): Reply {
    this.result = 'lost';
    this.ask = this.list;
    return why;
  }
}
