import type { Interactable } from '@contracts';
import { choose, KEEP_REACH, type Viewer } from './choose.ts';
import { PointGrid } from './point-grid.ts';

/** Larger things (a whole pier, a helipad) are few: they are asked every time. */
const WIDE = 8;
/** Positions are live objects of others. So many of them are compared with the index per frame. */
const PATROL = 96;

interface Entry {
  readonly item: Interactable;
  x: number;
  z: number;
  /** Has moved once: compared every frame from then on. */
  moves: boolean;
  slot: number;
}

/** Everything that can be used, thousands of them, and the search for the best one in reach. */
export class Interactables {
  readonly #grid = new PointGrid<Interactable>();
  readonly #wide = new Set<Interactable>();
  readonly #entries: Entry[] = [];
  readonly #movers: Entry[] = [];
  readonly #found: Interactable[] = [];
  #next = 0;
  /** Largest radius in the grid so far. */
  #reach = 1;

  get size(): number {
    return this.#entries.length;
  }

  /** The returned function removes it; calling it twice does no harm. */
  add(item: Interactable): () => void {
    const { x, z } = item.position;
    const entry: Entry = { item, x, z, moves: false, slot: this.#entries.length };
    this.#entries.push(entry);
    if (item.radius > WIDE) this.#wide.add(item);
    else {
      this.#grid.set(item, x, z);
      this.#reach = Math.max(this.#reach, item.radius);
    }
    let gone = false;
    return () => {
      if (gone) return;
      gone = true;
      const last = this.#entries.pop()!;
      if (last !== entry) {
        this.#entries[entry.slot] = last;
        last.slot = entry.slot;
      }
      if (entry.moves) this.#movers.splice(this.#movers.indexOf(entry), 1);
      this.#wide.delete(item);
      this.#grid.delete(item);
    };
  }

  /** Follows things that move: known movers every frame, all the others in turns. */
  refresh(): void {
    for (let i = 0; i < this.#movers.length; i++) this.#follow(this.#movers[i]!);
    const n = Math.min(PATROL, this.#entries.length);
    for (let i = 0; i < n; i++) {
      if (this.#next >= this.#entries.length) this.#next = 0;
      const entry = this.#entries[this.#next++]!;
      if (entry.moves || !this.#follow(entry)) continue;
      entry.moves = true;
      this.#movers.push(entry);
    }
  }

  #follow(entry: Entry): boolean {
    const { x, z } = entry.item.position;
    if (x === entry.x && z === entry.z) return false;
    entry.x = x;
    entry.z = z;
    if (entry.item.radius <= WIDE) this.#grid.set(entry.item, x, z);
    return true;
  }

  best(viewer: Viewer, current: Interactable | null): Interactable | null {
    const found = this.#found;
    found.length = 0;
    this.#grid.collect(viewer.x, viewer.z, this.#reach + KEEP_REACH, found);
    if (this.#wide.size) for (const item of this.#wide) found.push(item);
    const best = choose(found, found.length, viewer, current);
    found.length = 0;
    return best;
  }
}
