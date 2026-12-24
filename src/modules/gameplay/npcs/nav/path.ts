import { CELL, CLUTTER, isRoad, roomOf } from './cells.ts';
import type { FootMap } from './foot-map.ts';

/** `cross` = the way to this point leads over a road; the point before it is the kerb. */
export interface Step { x: number; z: number; cross: boolean }

const SIDE = 176, MARGIN = 26, SIZE = SIDE * SIDE;
const DIAGONAL = Math.SQRT2;
/** Cells looked at before giving up: people do not search for ever. */
const LIMIT = 4000;
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];

/** A* on the square metres of a window. One instance, no garbage. */
export class PathFinder {
  readonly #map: FootMap;
  readonly #g = new Float32Array(SIZE);
  readonly #from = new Int32Array(SIZE);
  readonly #stamp = new Uint32Array(SIZE);
  readonly #done = new Uint32Array(SIZE);
  readonly #cell = new Uint8Array(SIZE);
  readonly #heap = new Int32Array(SIZE);
  readonly #f = new Float32Array(SIZE);
  #size = 0;
  #run = 0;
  /** Cells of the last search, for the debug panel. */
  looked = 0;

  constructor(map: FootMap) {
    this.#map = map;
  }

  /** `jaywalk`: metres of detour somebody accepts for one metre of open road; 2 = just goes, 12 = always takes the crossing. */
  find(ax: number, az: number, bx: number, bz: number, jaywalk = 7): Step[] | null {
    const map = this.#map, x0 = Math.floor(Math.min(ax, bx)) - MARGIN, z0 = Math.floor(Math.min(az, bz)) - MARGIN;
    if (Math.abs(ax - bx) > SIDE - 2 * MARGIN - 2 || Math.abs(az - bz) > SIDE - 2 * MARGIN - 2) return null;
    this.looked = 0;
    // Most ways on squares and in pedestrian streets are straight lines: no search at all.
    if (this.#open(ax, az, bx, bz)) return [{ x: bx, z: bz, cross: false }];
    const run = ++this.#run, start = (Math.floor(az) - z0) * SIDE + Math.floor(ax) - x0, goal = (Math.floor(bz) - z0) * SIDE + Math.floor(bx) - x0, gx = goal % SIDE, gz = (goal - gx) / SIDE;
    const g = this.#g, stamp = this.#stamp, from = this.#from, cell = this.#cell;
    const look = (i: number): number => {
      if (stamp[i] !== run) {
        const x = i % SIDE;
        stamp[i] = run;
        g[i] = Infinity;
        cell[i] = map.cell(x0 + x + 0.5, z0 + (i - x) / SIDE + 0.5);
      }
      return cell[i]!;
    };
    if (!(look(goal) & 7)) return null;
    look(start);
    this.#size = 0;
    g[start] = 0;
    from[start] = -1;
    this.#push(start, 0);
    while (this.#size) {
      const i = this.#pop();
      if (i === goal) return this.#trace(goal, x0, z0, ax, az, bx, bz);
      if (this.#done[i] === run) continue;
      this.#done[i] = run;
      if (++this.looked > LIMIT) return null;
      const x = i % SIDE, z = (i - x) / SIDE;
      for (let k = 0; k < 8; k++) {
        const nx = x + DX[k]!, nz = z + DZ[k]!;
        if (nx < 0 || nz < 0 || nx >= SIDE || nz >= SIDE) continue;
        const n = nz * SIDE + nx, c = look(n), kind = c & 7;
        if (!kind || this.#done[n] === run) continue;
        if (k > 3 && (!(look(z * SIDE + nx) & 7) || !(look(nz * SIDE + x) & 7))) continue;
        let price = kind === CELL.pave || kind === CELL.plaza ? 1 : kind === CELL.green ? 1.9 : kind === CELL.edge ? 1.3 : kind === CELL.zebra ? 1.2 : kind === CELL.yard ? 5 : jaywalk;
        if (roomOf(c) < 2) price += 0.7;
        if (c & CLUTTER) price += 4;
        const cost = g[i]! + price * (k > 3 ? DIAGONAL : 1);
        if (cost >= g[n]!) continue;
        g[n] = cost;
        from[n] = i;
        const ex = Math.abs(gx - nx), ez = Math.abs(gz - nz);
        this.#push(n, cost + 1.08 * (Math.max(ex, ez) + (DIAGONAL - 1) * Math.min(ex, ez)));
      }
    }
    return null;
  }

  /** Back along the way, then only the corners. A change between pavement and road is always a corner. */
  #trace(goal: number, x0: number, z0: number, ax: number, az: number, bx: number, bz: number): Step[] {
    const cells: number[] = [];
    for (let i = goal; i >= 0; i = this.#from[i]!) cells.push(i);
    cells.reverse();
    const at = (i: number): [number, number] => (i === 0 ? [ax, az] : i === cells.length - 1 ? [bx, bz] : [x0 + (cells[i]! % SIDE) + 0.5, z0 + Math.floor(cells[i]! / SIDE) + 0.5]);
    const road = cells.map((i) => isRoad(this.#cell[i]!)), out: Step[] = [];
    let i = 0;
    while (i < cells.length - 1) {
      // Stretch with the same ground: [i, end].
      const cross = road[i + 1]!;
      let end = i + 1;
      while (end + 1 < cells.length && road[end + 1] === cross) end++;
      // A crossing ends on the first metre of the other pavement.
      if (cross && end + 1 < cells.length) end++;
      const painted = cross && !cells.slice(i + 1, end + 1).some((c) => (this.#cell[c]! & 7) === CELL.road);
      while (i < end) {
        let j = Math.min(end, i + 40);
        const [px, pz] = at(i);
        for (; j > i + 1; j--) {
          const [qx, qz] = at(j);
          if (this.#map.clear(px, pz, qx, qz, !cross) && this.#wide(px, pz, qx, qz) && !(painted && this.#leavesZebra(px, pz, qx, qz))) break;
        }
        const [x, z] = at(j);
        out.push({ x, z, cross });
        i = j;
      }
    }
    return out;
  }

  /** Pavement and plaza all the way, with room on both sides. */
  #open(ax: number, az: number, bx: number, bz: number): boolean {
    const map = this.#map, d = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s <= d; s += 0.9) {
      const kind = map.cell(ax + ((bx - ax) * s) / (d || 1), az + ((bz - az) * s) / (d || 1)) & 7;
      if (kind !== CELL.pave && kind !== CELL.plaza) return false;
    }
    return map.clear(ax, az, bx, bz, true) && this.#wide(ax, az, bx, bz);
  }

  #leavesZebra(ax: number, az: number, bx: number, bz: number): boolean {
    for (let t = 0; t < 1; t += 0.04) if ((this.#map.cell(ax + (bx - ax) * t, az + (bz - az) * t) & 7) === CELL.road) return true;
    return false;
  }

  /** Shortcuts may not scrape along walls for long. */
  #wide(ax: number, az: number, bx: number, bz: number): boolean {
    const d = Math.hypot(bx - ax, bz - az);
    let tight = 0;
    for (let s = 1; s < d; s++) if (roomOf(this.#map.cell(ax + ((bx - ax) * s) / d, az + ((bz - az) * s) / d)) < 1) tight++;
    return tight < 3;
  }

  #push(i: number, f: number): void {
    // Lazy: a cell that gets cheaper is simply queued again; the heap never holds more than the window.
    if (this.#size >= SIZE) return;
    const h = this.#heap;
    this.#f[i] = f;
    let at = this.#size++;
    while (at > 0) {
      const up = (at - 1) >> 1;
      if (this.#f[h[up]!]! <= f) break;
      h[at] = h[up]!;
      at = up;
    }
    h[at] = i;
  }

  #pop(): number {
    const h = this.#heap, top = h[0]!, last = h[--this.#size]!, f = this.#f[last]!;
    let at = 0;
    for (;;) {
      let next = at * 2 + 1;
      if (next >= this.#size) break;
      if (next + 1 < this.#size && this.#f[h[next + 1]!]! < this.#f[h[next]!]!) next++;
      if (this.#f[h[next]!]! >= f) break;
      h[at] = h[next]!;
      at = next;
    }
    if (this.#size) h[at] = last;
    return top;
  }
}
