import type { ColliderShape } from '@contracts';
import { CELL } from './sizes.ts';
import { eachTriangle } from './triangles.ts';

/** Cosine of the steepest slope that can be stood on, about 45 degrees. */
const FLAT = 0.7;
/** Metres between two samples along a wall. */
const STROKE = CELL / 2;

/** What a vertical line through the middle of every cell meets: linked lists in flat arrays. */
export class Columns {
  readonly columns: number;
  readonly rows: number;
  /** First entry of each cell, -1 = nothing. */
  readonly head: Int32Array;
  next = new Int32Array(1 << 16);
  low = new Float32Array(1 << 16);
  high = new Float32Array(1 << 16);
  /** 1 = the top of something, flat enough to stand on. */
  floor = new Uint8Array(1 << 16);
  count = 0;
  readonly #x: number;
  readonly #z: number;

  constructor(x: number, z: number, columns: number, rows: number) {
    this.#x = x;
    this.#z = z;
    this.columns = columns;
    this.rows = rows;
    this.head = new Int32Array(columns * rows).fill(-1);
  }

  add(shape: ColliderShape, [x, y, z]: readonly [number, number, number], yaw: number): void {
    // From here on in cells of the raster.
    const c = Math.cos(yaw), s = Math.sin(yaw), ox = (x - this.#x) / CELL, oz = (z - this.#z) / CELL, u = (px: number, pz: number): number => ox + (px * c + pz * s) / CELL, v = (px: number, pz: number): number => oz + (pz * c - px * s) / CELL;
    eachTriangle(shape, (ax, ay, az, bx, by, bz, cx, cy, cz) => this.#triangle(u(ax, az), ay + y, v(ax, az), u(bx, bz), by + y, v(bx, bz), u(cx, cz), cy + y, v(cx, cz)));
  }

  #put(cell: number, low: number, high: number, floor: 0 | 1): void {
    if (this.count === this.next.length) {
      const grow = <T extends Int32Array | Float32Array | Uint8Array>(a: T): T => {
        const b = new (a.constructor as new (n: number) => T)(a.length * 2);
        b.set(a);
        return b;
      };
      this.next = grow(this.next);
      this.low = grow(this.low);
      this.high = grow(this.high);
      this.floor = grow(this.floor);
    }
    const n = this.count++;
    this.low[n] = low;
    this.high[n] = high;
    this.floor[n] = floor;
    this.next[n] = this.head[cell]!;
    this.head[cell] = n;
  }

  #triangle(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number): void {
    const nx = (by - ay) * (cz - az) * CELL - (bz - az) * (cy - ay) * CELL, ny = ((bz - az) * (cx - ax) - (bx - ax) * (cz - az)) * CELL * CELL, nz = (bx - ax) * (cy - ay) * CELL - (by - ay) * (cx - ax) * CELL, l = Math.hypot(nx, ny, nz);
    if (l < 1e-7) return;
    if (Math.abs(ny) > 0.05 * l) this.#fill(ax, ay, az, bx, by, bz, cx, cy, cz, ny > FLAT * l ? 1 : 0);
    if (Math.abs(ny) < FLAT * l) this.#stroke(ax, ay, az, bx, by, bz, cx, cy, cz);
  }

  #fill(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, floor: 0 | 1): void {
    const area = (bx - ax) * (cz - az) - (bz - az) * (cx - ax), x1 = Math.min(this.columns - 1, Math.floor(Math.max(ax, bx, cx))), z1 = Math.min(this.rows - 1, Math.floor(Math.max(az, bz, cz)));
    for (let z = Math.max(0, Math.floor(Math.min(az, bz, cz))); z <= z1; z++) for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx))); x <= x1; x++) {
      const px = x + 0.5, pz = z + 0.5, a = ((bx - px) * (cz - pz) - (bz - pz) * (cx - px)) / area, b = ((cx - px) * (az - pz) - (cz - pz) * (ax - px)) / area;
      if (a < -1e-6 || b < -1e-6 || a + b > 1 + 1e-6) continue;
      const y = a * ay + b * by + (1 - a - b) * cy;
      this.#put(z * this.columns + x, y, y, floor);
    }
  }

  /** Walls have no area from above: walk along the longest side and note from where to where they reach. */
  #stroke(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number): void {
    const ab = Math.hypot(bx - ax, bz - az), bc = Math.hypot(cx - bx, cz - bz), ca = Math.hypot(ax - cx, az - cz);
    if (bc >= ab && bc >= ca) return this.#along(bx, by, bz, cx, cy, cz, ax, ay, az, bc);
    if (ca >= ab) return this.#along(cx, cy, cz, ax, ay, az, bx, by, bz, ca);
    this.#along(ax, ay, az, bx, by, bz, cx, cy, cz, ab);
  }

  #along(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, length: number): void {
    const n = Math.max(1, Math.ceil((length * CELL) / STROKE)), k = length ? ((cx - ax) * (bx - ax) + (cz - az) * (bz - az)) / (length * length) : 0;
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = Math.floor(ax + (bx - ax) * t), z = Math.floor(az + (bz - az) * t);
      if (x < 0 || z < 0 || x >= this.columns || z >= this.rows) continue;
      const long = ay + (by - ay) * t, short = t < k ? ay + (cy - ay) * (t / k) : k < 1 ? cy + (by - cy) * ((t - k) / (1 - k)) : cy, cell = z * this.columns + x;
      const low = Math.min(long, short), high = Math.max(long, short);
      if (cell === last) {
        const e = this.head[cell]!;
        this.low[e] = Math.min(this.low[e]!, low);
        this.high[e] = Math.max(this.high[e]!, high);
      } else this.#put(cell, low, high, 0);
      last = cell;
    }
  }
}
