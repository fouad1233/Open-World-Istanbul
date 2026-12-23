/** Waiting lines for things that may only appear one, or a few, at a time. No DOM, tested. */
export interface Timed {
  /** Seconds on the screen. */
  seconds: number;
  /** Same key = same message: it is refreshed instead of shown twice. */
  key: string;
}

export interface Shown<T extends Timed> {
  item: T;
  left: number;
  /** How many equal messages this entry stands for. */
  times: number;
}

export class TimedQueue<T extends Timed> {
  readonly #slots: number;
  readonly #limit: number;
  readonly #show: (entry: Shown<T>) => void;
  readonly #hide: (entry: Shown<T>) => void;
  #shown: Shown<T>[] = [];
  #waiting: T[] = [];

  /** `limit` = longest queue; older waiting entries are dropped, news matter more. */
  constructor(slots: number, limit: number, show: (entry: Shown<T>) => void, hide: (entry: Shown<T>) => void) {
    this.#slots = slots;
    this.#limit = limit;
    this.#show = show;
    this.#hide = hide;
  }

  get shown(): ReadonlyArray<Shown<T>> {
    return this.#shown;
  }

  get waiting(): number {
    return this.#waiting.length;
  }

  add(item: T): void {
    const same = this.#shown.find((s) => s.item.key === item.key);
    if (same) {
      same.times++;
      same.left = Math.max(same.left, item.seconds);
      this.#show(same);
      return;
    }
    if (this.#waiting.some((w) => w.key === item.key)) return;
    this.#waiting.push(item);
    if (this.#waiting.length > this.#limit) this.#waiting.shift();
    this.#fill();
  }

  update(dt: number): void {
    if (!this.#shown.length) return;
    for (const s of this.#shown) s.left -= dt;
    const done = this.#shown.filter((s) => s.left <= 0);
    if (!done.length) return;
    this.#shown = this.#shown.filter((s) => s.left > 0);
    done.forEach(this.#hide);
    this.#fill();
  }

  clear(): void {
    this.#waiting = [];
    this.#shown.splice(0).forEach(this.#hide);
  }

  #fill(): void {
    while (this.#shown.length < this.#slots && this.#waiting.length) {
      const item = this.#waiting.shift()!;
      const entry = { item, left: item.seconds, times: 1 };
      this.#shown.push(entry);
      this.#show(entry);
    }
  }
}
