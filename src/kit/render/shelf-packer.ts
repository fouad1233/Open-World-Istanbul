/** Place of one picture in the atlas. */
export interface AtlasSlot {
  page: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Shelf {
  page: number;
  y: number;
  h: number;
  /** Free stretches, sorted by x. */
  free: Array<{ x: number; w: number }>;
}

const ROUND = 8;

/** Keeps rectangles in rows of similar height on square pages. Freed places are used again. */
export class ShelfPacker {
  readonly size: number;
  readonly #shelves: Shelf[] = [];
  /** First unused row of every page. */
  readonly #top: number[] = [];

  constructor(size: number) {
    this.size = size;
  }

  get pages(): number {
    return this.#top.length;
  }

  allocate(width: number, height: number): AtlasSlot {
    const w = Math.ceil(width / ROUND) * ROUND, h = Math.ceil(height / ROUND) * ROUND;
    if (w > this.size || h > this.size) throw new Error(`${width} x ${height} does not fit a page of ${this.size}`);
    let best: { shelf: Shelf; index: number } | null = null;
    for (const shelf of this.#shelves) {
      if (shelf.h < h || shelf.h > h * 1.4 + ROUND || (best && shelf.h >= best.shelf.h)) continue;
      const index = shelf.free.findIndex((f) => f.w >= w);
      if (index >= 0) best = { shelf, index };
    }
    if (!best) best = { shelf: this.#open(h), index: 0 };
    const { shelf, index } = best, gap = shelf.free[index]!;
    const slot = { page: shelf.page, x: gap.x, y: shelf.y, w, h: shelf.h };
    gap.x += w;
    gap.w -= w;
    if (gap.w === 0) shelf.free.splice(index, 1);
    return slot;
  }

  release(slot: AtlasSlot): void {
    const shelf = this.#shelves.find((s) => s.page === slot.page && s.y === slot.y);
    if (!shelf) throw new Error('This slot is not in the atlas');
    shelf.free.push({ x: slot.x, w: slot.w });
    shelf.free.sort((a, b) => a.x - b.x);
    for (let i = shelf.free.length - 1; i > 0; i--) {
      const a = shelf.free[i - 1]!, b = shelf.free[i]!;
      if (a.x + a.w !== b.x) continue;
      a.w += b.w;
      shelf.free.splice(i, 1);
    }
    // An empty shelf at the end of its page gives the height back, so another size can use it.
    for (;;) {
      const last = this.#shelves.findIndex((s) => s.page === slot.page && s.y + s.h === this.#top[slot.page] && s.free[0]?.w === this.size);
      if (last < 0) return;
      this.#top[slot.page] = this.#shelves[last]!.y;
      this.#shelves.splice(last, 1);
    }
  }

  #open(h: number): Shelf {
    let page = this.#top.findIndex((y) => y + h <= this.size);
    if (page < 0) page = this.#top.push(0) - 1;
    const shelf: Shelf = { page, y: this.#top[page]!, h, free: [{ x: 0, w: this.size }] };
    this.#top[page] = shelf.y + h;
    this.#shelves.push(shelf);
    return shelf;
  }
}
