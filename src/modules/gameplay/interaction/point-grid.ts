const CELL = 4;
/** Cell numbers wrap every 131 km: small integers keep the map lookup free of heap numbers. */
const MASK = 0x7fff;

interface Node<T> {
  item: T;
  key: number;
  /** Place in the cell list. */
  slot: number;
}

/** Points on the ground plane in 4 m cells. Lookups create no garbage, moving and removing take constant time. */
export class PointGrid<T> {
  readonly #cells = new Map<number, Array<Node<T>>>();
  readonly #nodes = new Map<T, Node<T>>();

  get size(): number {
    return this.#nodes.size;
  }

  /** Inserts, or moves what is already in. */
  set(item: T, x: number, z: number): void {
    const key = keyOf(Math.floor(x / CELL), Math.floor(z / CELL));
    let node = this.#nodes.get(item);
    if (!node) this.#nodes.set(item, (node = { item, key, slot: 0 }));
    else if (node.key === key) return;
    else this.#leave(node);
    let cell = this.#cells.get(key);
    if (!cell) this.#cells.set(key, (cell = []));
    node.key = key;
    node.slot = cell.length;
    cell.push(node);
  }

  delete(item: T): void {
    const node = this.#nodes.get(item);
    if (!node) return;
    this.#leave(node);
    this.#nodes.delete(item);
  }

  #leave(node: Node<T>): void {
    const cell = this.#cells.get(node.key)!, last = cell.pop()!;
    if (last !== node) {
      cell[node.slot] = last;
      last.slot = node.slot;
    }
    if (!cell.length) this.#cells.delete(node.key);
  }

  /** Appends everything in the cells that touch the square around the point; the caller checks the distance. */
  collect(x: number, z: number, radius: number, out: T[]): void {
    const x0 = Math.floor((x - radius) / CELL), x1 = Math.floor((x + radius) / CELL);
    const z0 = Math.floor((z - radius) / CELL), z1 = Math.floor((z + radius) / CELL);
    // A very wide question is answered faster by the filled cells than by the empty ones.
    if ((x1 - x0 + 1) * (z1 - z0 + 1) > this.#cells.size * 2 + 16) {
      for (const cell of this.#cells.values()) for (let i = 0; i < cell.length; i++) out.push(cell[i]!.item);
      return;
    }
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const cell = this.#cells.get(keyOf(ix, iz));
        if (cell) for (let i = 0; i < cell.length; i++) out.push(cell[i]!.item);
      }
    }
  }
}

function keyOf(ix: number, iz: number): number {
  return ((ix & MASK) << 15) | (iz & MASK);
}
