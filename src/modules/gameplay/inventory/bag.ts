import type { ItemDef } from '@contracts';

const MAX_STACK = 999;

/** What the player carries. Items of a missing pack stay in the bag unseen, so a save survives a removed pack. */
export class Bag {
  readonly items = new Map<string, ItemDef>();
  #counts = new Map<string, number>();
  readonly #changed: (item: string, count: number) => void;

  constructor(changed: (item: string, count: number) => void) {
    this.#changed = changed;
  }

  register(def: ItemDef): void {
    if (this.items.has(def.id)) throw new Error(`Item "${def.id}" exists twice`);
    this.items.set(def.id, def);
  }

  count(id: string): number {
    return this.#counts.get(id) ?? 0;
  }

  /** The number really added; full stacks and nonsense numbers add less or nothing. */
  add(id: string, n = 1): number {
    if (!this.items.has(id)) throw new Error(`Unknown item "${id}"; the packs are in src/content/items`);
    const have = this.count(id), more = Math.min(whole(n), MAX_STACK - have);
    if (more > 0) this.#set(id, have + more);
    return Math.max(more, 0);
  }

  /** All or nothing. */
  remove(id: string, n = 1): boolean {
    const less = whole(n), have = this.count(id);
    if (less === 0 || less > have) return false;
    this.#set(id, have - less);
    return true;
  }

  /** In the order in which things came into the bag. */
  list(): Array<{ item: ItemDef; count: number }> {
    return [...this.#counts].flatMap(([id, count]) => {
      const item = this.items.get(id);
      return item ? [{ item, count }] : [];
    });
  }

  save(): Record<string, number> {
    return Object.fromEntries(this.#counts);
  }

  load(data: unknown): void {
    const before = new Set(this.#counts.keys());
    const entries = typeof data === 'object' && data !== null ? Object.entries(data) : [];
    this.#counts = new Map(entries.map(([id, n]) => [id, Math.min(whole(n), MAX_STACK)] as const).filter(([, n]) => n > 0));
    for (const id of new Set([...before, ...this.#counts.keys()])) this.#changed(id, this.count(id));
  }

  #set(id: string, count: number): void {
    if (count > 0) this.#counts.set(id, count);
    else this.#counts.delete(id);
    this.#changed(id, count);
  }
}

function whole(n: unknown): number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}
