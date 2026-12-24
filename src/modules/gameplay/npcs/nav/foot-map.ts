import type { FootGrid } from '@contracts/ext/npcs.ts';
import { TILE_SIZE as N } from '@kit/world/index.ts';
import { CELL, CLUTTER, isFoot, isRoad, roomOf } from './cells.ts';

interface Sheet { tx: number; tz: number; grid: FootGrid }

/** Offsets up to 12 m, nearest first. */
const RING: ReadonlyArray<readonly [number, number]> = Array.from({ length: 25 * 25 }, (_, i) => [(i % 25) - 12, Math.floor(i / 25) - 12] as const).filter(([x, z]) => x * x + z * z <= 144).sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);

/** All loaded sheets of one square metre per byte. Outside of them nobody can walk. */
export class FootMap {
  readonly #sheets = new Map<number, Sheet>();
  #last: Sheet | null = null;

  #key(tx: number, tz: number): number {
    return (tx + 2048) * 4096 + tz + 2048;
  }

  get sheets(): Iterable<Sheet> {
    return this.#sheets.values();
  }

  add(tx: number, tz: number, grid: FootGrid): void {
    this.#sheets.set(this.#key(tx, tz), { tx, tz, grid });
    this.#last = null;
  }

  remove(tx: number, tz: number): void {
    this.#sheets.delete(this.#key(tx, tz));
    this.#last = null;
  }

  sheet(x: number, z: number): Sheet | null {
    const tx = Math.floor(x / N), tz = Math.floor(z / N), last = this.#last;
    if (last && last.tx === tx && last.tz === tz) return last;
    const found = this.#sheets.get(this.#key(tx, tz));
    if (!found) return null;
    return (this.#last = found);
  }

  cell(x: number, z: number): number {
    const s = this.sheet(x, z);
    return s ? s.grid.cells[(Math.floor(z) - s.tz * N) * N + Math.floor(x) - s.tx * N]! : 0;
  }

  free(x: number, z: number): boolean {
    return (this.cell(x, z) & 7) !== CELL.blocked;
  }

  /** Something stands here that the map does not know: a bin, a stall. Paths then go around it. */
  learn(x: number, z: number): void {
    const s = this.sheet(x, z);
    if (s) s.grid.cells[(Math.floor(z) - s.tz * N) * N + Math.floor(x) - s.tx * N]! |= CLUTTER;
  }

  /** Middle of the nearest cell where people may stand, or null. Prefers pavement with elbow room. */
  snap(x: number, z: number, radius = 8): { x: number; z: number } | null {
    let second: { x: number; z: number } | null = null;
    for (const [dx, dz] of RING) {
      if (dx * dx + dz * dz > radius * radius) break;
      const c = this.cell(x + dx, z + dz);
      if (!isFoot(c) || c & CLUTTER) continue;
      const at = { x: Math.floor(x + dx) + 0.5, z: Math.floor(z + dz) + 0.5 };
      if ((c & 7) !== CELL.green && (c & 7) !== CELL.yard && roomOf(c) >= 1) return at;
      if ((c & 7) !== CELL.yard) second ??= at;
    }
    return second;
  }

  /** Nothing solid between the two; with `kerb` also no road. */
  clear(ax: number, az: number, bx: number, bz: number, kerb = false): boolean {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / 0.45), nx = (-(bz - az) / (d || 1)) * 0.22, nz = ((bx - ax) / (d || 1)) * 0.22;
    for (let i = 1; i < n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n, c = this.cell(x + nx, z + nz);
      // Both shoulders have to fit through.
      if (!(c & 7) || !(this.cell(x - nx, z - nz) & 7) || (kerb && (isRoad(c) || c & CLUTTER))) return false;
    }
    return true;
  }
}
