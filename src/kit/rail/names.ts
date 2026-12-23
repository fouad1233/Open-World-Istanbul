import type { ModelBuilderApi, Vec3 } from '@contracts';

/** Gives nodes and anchors of a train their names, so several cars fit into one model. */
export class Names {
  readonly prefix: string;
  readonly #counts: Map<string, number>;

  constructor(prefix = '', counts = new Map<string, number>()) {
    this.prefix = prefix;
    this.#counts = counts;
  }

  /** The same counters under another prefix: the next car of the train. */
  car(prefix: string): Names {
    return new Names(prefix, this.#counts);
  }

  node(name: string): string {
    return this.prefix + name;
  }

  /** Numbered anchor at the feet of somebody: `sit.1`, `sit.2`, `stand.1` ... */
  mark(b: ModelBuilderApi, kind: 'sit' | 'stand', at: Vec3, yaw = 0): void {
    const n = (this.#counts.get(kind) ?? 0) + 1;
    this.#counts.set(kind, n);
    b.anchor(`${kind}.${n}`, at, yaw);
  }
}
