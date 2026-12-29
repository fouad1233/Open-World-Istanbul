/** Fixed number of numbered places, shared by key: two holders of the same key get the same place. */
export class Slots<K> {
  readonly capacity: number;
  readonly #free: number[];
  readonly #used = new Map<K, { slot: number; holders: number }>();

  constructor(capacity: number, used?: Slots<K>) {
    this.capacity = capacity;
    // Taken places keep their number when the pool grows.
    const taken = new Set<number>();
    if (used) for (const [key, u] of used.#used) {
      this.#used.set(key, u);
      taken.add(u.slot);
    }
    this.#free = Array.from({ length: capacity }, (_, i) => capacity - 1 - i).filter((i) => !taken.has(i));
  }

  get size(): number {
    return this.#used.size;
  }

  get(key: K): number {
    return this.#used.get(key)?.slot ?? -1;
  }

  /** All places in use. */
  taken(): number[] {
    return [...this.#used.values()].map((u) => u.slot);
  }

  /** `fresh` tells the caller to fill the place. Slot -1: everything is taken. */
  hold(key: K): { slot: number; fresh: boolean } {
    const known = this.#used.get(key);
    if (known) {
      known.holders++;
      return { slot: known.slot, fresh: false };
    }
    const slot = this.#free.pop() ?? -1;
    if (slot >= 0) this.#used.set(key, { slot, holders: 1 });
    return { slot, fresh: slot >= 0 };
  }

  release(key: K): void {
    const u = this.#used.get(key);
    if (!u || --u.holders > 0) return;
    this.#used.delete(key);
    this.#free.push(u.slot);
  }
}
