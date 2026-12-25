import type { FloorService, FootPatch } from '@contracts/ext/landmarks.ts';
import type { FootGrid } from '@contracts/ext/npcs.ts';
import { TILE_SIZE as N } from '@kit/world/index.ts';
import { CELL, CLUTTER, isFoot, isRoad, roomOf } from './cells.ts';

interface Sheet {
  tx: number;
  tz: number;
  grid: FootGrid;
  /** The cells before landmarks were laid over them. */
  base: Uint8Array | null;
}

/** Offsets up to 12 m, nearest first. */
const RING: ReadonlyArray<readonly [number, number]> = Array.from({ length: 25 * 25 }, (_, i) => [(i % 25) - 12, Math.floor(i / 25) - 12] as const).filter(([x, z]) => x * x + z * z <= 144).sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);

/** All bits of the room around a cell. */
const ROOMY = 7 << 3;
/** Metres around a new wall in which the room is measured again. */
const NARROW = 3;

/** All loaded sheets of one square metre per byte. Outside of them nobody can walk. */
export class FootMap {
  readonly #sheets = new Map<number, Sheet>();
  #last: Sheet | null = null;
  /** Stairs, courts and walls of landmarks, if there are any. */
  floors: FloorService | null = null;

  #key(tx: number, tz: number): number {
    return (tx + 2048) * 4096 + tz + 2048;
  }

  get sheets(): Iterable<Sheet> {
    return this.#sheets.values();
  }

  add(tx: number, tz: number, grid: FootGrid): void {
    const sheet: Sheet = { tx, tz, grid, base: null };
    this.#sheets.set(this.#key(tx, tz), sheet);
    this.#last = null;
    this.#lay(sheet);
  }

  /** The floor of a landmark came, changed or went: lay the ones of these tiles again. */
  relay(x0: number, z0: number, x1: number, z1: number): void {
    for (const s of this.#sheets.values()) if (s.tx * N < x1 && s.tz * N < z1 && (s.tx + 1) * N > x0 && (s.tz + 1) * N > z0) this.#lay(s);
  }

  #lay(s: Sheet): void {
    if (s.base) s.grid.cells.set(s.base);
    for (const p of this.floors?.patches.values() ?? []) {
      if (s.tx * N >= p.x + p.columns || s.tz * N >= p.z + p.rows || (s.tx + 1) * N <= p.x || (s.tz + 1) * N <= p.z) continue;
      s.base ??= s.grid.cells.slice();
      layPatch(s.grid.cells, s.tx * N, s.tz * N, p);
    }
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
    return (this.cell(x, z) & 7) !== CELL.blocked && !this.floors?.blocked(x, z);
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
      if (this.floors?.blocked(at.x, at.z)) continue;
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

/** Walls of the landmark are closed, its floors are open even where the map has a building or water; the room beside new walls shrinks. */
function layPatch(cells: Uint8Array, x: number, z: number, p: FootPatch): void {
  const i0 = Math.max(0, p.x - x), j0 = Math.max(0, p.z - z), i1 = Math.min(N, p.x + p.columns - x), j1 = Math.min(N, p.z + p.rows - z);
  const code = (i: number, j: number): number => p.cells[(j + z - p.z) * p.columns + i + x - p.x]!;
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    const c = code(i, j), at = j * N + i;
    if (c === 1) cells[at] = CELL.blocked;
    else if (c === 2 && !(cells[at]! & 7)) cells[at] = CELL.plaza | ROOMY;
  }
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    if (code(i, j) !== 1) continue;
    // Inside of a building there is nobody to tell.
    if (i > i0 && i < i1 - 1 && j > j0 && j < j1 - 1 && code(i - 1, j) === 1 && code(i + 1, j) === 1 && code(i, j - 1) === 1 && code(i, j + 1) === 1) continue;
    for (let v = Math.max(0, j - NARROW); v <= Math.min(N - 1, j + NARROW); v++) for (let u = Math.max(0, i - NARROW); u <= Math.min(N - 1, i + NARROW); u++) {
      const at = v * N + u, c = cells[at]!, room = Math.max(Math.abs(u - i), Math.abs(v - j));
      if (c & 7 && roomOf(c) > room) cells[at] = (c & ~ROOMY) | (room << 3);
    }
  }
}
