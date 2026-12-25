import type { Unsubscribe } from '@contracts';

type Thing = { dispose(): void } | Unsubscribe;

/** Everything a script has taken; given back in reverse order, whatever goes wrong on the way. */
export class Belongings {
  readonly #things = new Set<Unsubscribe>();
  readonly #complain: (error: unknown) => void;
  #closed = false;

  constructor(complain: (error: unknown) => void) {
    this.#complain = complain;
  }

  get size(): number {
    return this.#things.size;
  }

  /** The returned function gives it back early. Whatever arrives after the end goes at once. */
  add(thing: Thing): Unsubscribe {
    const off = (): void => {
      if (!this.#things.delete(off)) return;
      try {
        if (typeof thing === 'function') thing();
        else thing.dispose();
      } catch (error) {
        this.#complain(error);
      }
    };
    this.#things.add(off);
    if (this.#closed) off();
    return off;
  }

  clear(): void {
    this.#closed = true;
    for (const off of [...this.#things].reverse()) off();
  }
}
