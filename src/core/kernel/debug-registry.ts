import type { DebugItem, DebugRegistry, Unsubscribe } from '@contracts';

/** Collects what modules want to show in the developer panel. The panel itself is a UI module. */
export class DebugItems implements DebugRegistry {
  readonly #items: DebugItem[] = [];

  get items(): ReadonlyArray<DebugItem> {
    return this.#items;
  }

  #add(item: DebugItem): Unsubscribe {
    this.#items.push(item);
    return () => {
      const i = this.#items.indexOf(item);
      if (i >= 0) this.#items.splice(i, 1);
    };
  }

  value(group: string, label: string, read: () => string | number | boolean): Unsubscribe {
    return this.#add({ kind: 'value', group, label, read });
  }

  action(group: string, label: string, run: () => void): Unsubscribe {
    return this.#add({ kind: 'action', group, label, run });
  }

  slider(group: string, label: string, opts: { min: number; max: number; step?: number; get(): number; set(v: number): void }): Unsubscribe {
    return this.#add({ kind: 'slider', group, label, step: (opts.max - opts.min) / 100, ...opts });
  }

  toggle(group: string, label: string, opts: { get(): boolean; set(v: boolean): void }): Unsubscribe {
    return this.#add({ kind: 'toggle', group, label, ...opts });
  }
}
