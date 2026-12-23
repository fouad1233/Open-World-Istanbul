/** Uniform grid for moving things. Insert once, call `move` when a thing moves, query by radius. */
export class SpatialHash<T> {
  readonly #cell: number;
  readonly #cells = new Map<number, Set<T>>();
  readonly #where = new Map<T, number>();

  constructor(cellSize = 32) {
    this.#cell = cellSize;
  }

  #key(x: number, z: number): number {
    return (Math.floor(x / this.#cell) + 32768) * 65536 + (Math.floor(z / this.#cell) + 32768);
  }

  get size(): number {
    return this.#where.size;
  }

  move(item: T, x: number, z: number): void {
    const key = this.#key(x, z);
    const old = this.#where.get(item);
    if (old === key) return;
    if (old !== undefined) this.#drop(item, old);
    let set = this.#cells.get(key);
    if (!set) this.#cells.set(key, (set = new Set()));
    set.add(item);
    this.#where.set(item, key);
  }

  delete(item: T): void {
    const old = this.#where.get(item);
    if (old === undefined) return;
    this.#drop(item, old);
    this.#where.delete(item);
  }

  #drop(item: T, key: number): void {
    const set = this.#cells.get(key);
    if (!set) return;
    set.delete(item);
    if (set.size === 0) this.#cells.delete(key);
  }

  /** Visits every item in the cells the circle touches; the caller checks the exact distance. */
  forEachNear(x: number, z: number, radius: number, visit: (item: T) => void): void {
    const c = this.#cell;
    const x0 = Math.floor((x - radius) / c), x1 = Math.floor((x + radius) / c);
    const z0 = Math.floor((z - radius) / c), z1 = Math.floor((z + radius) / c);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const set = this.#cells.get((ix + 32768) * 65536 + (iz + 32768));
        if (set) for (const item of set) visit(item);
      }
    }
  }

  clear(): void {
    this.#cells.clear();
    this.#where.clear();
  }
}
