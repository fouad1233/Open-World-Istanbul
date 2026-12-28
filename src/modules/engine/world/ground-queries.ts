import type { GroundDef, PoiRecord, Point3, SurfaceType, TileData } from '@contracts';
import { GROUND, groundIndex, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';
import type { FarGrid } from './far-grid.ts';
import { TileIndex } from './tile-index.ts';
import type { LoadedTile } from './tile-loader.ts';

interface Slot {
  tile: LoadedTile;
  data: TileData;
  index: TileIndex;
  /** Loaded neighbours whose buildings reach into this tile. */
  over: Slot[];
}

const SEA = groundIndex('sea');
const WATER = groundIndex('water');
/** Sea bed at the foot of a quay. */
const QUAY_FOOT = -1.8;
/** Metres between two terrain nodes. */
const NODE = 4;
const RAISED = Float32Array.from(GROUND, (g) => g.raised ?? 0);

/** Loaded tiles in a flat array, so a question costs one lookup and no string key. Falls back to the far picture. */
export class GroundQueries {
  readonly #far: FarGrid;
  /** Tiles that have no file are open sea. */
  readonly #exists: Uint8Array;
  readonly #slots: Array<Slot | null>;
  readonly #tx: number;
  readonly #tz: number;
  readonly #columns: number;
  readonly #rows: number;

  constructor(far: FarGrid, tiles: ReadonlyArray<{ tx: number; tz: number }>) {
    this.#far = far;
    this.#tx = Math.min(...tiles.map((t) => t.tx));
    this.#tz = Math.min(...tiles.map((t) => t.tz));
    this.#columns = Math.max(...tiles.map((t) => t.tx)) - this.#tx + 1;
    this.#rows = Math.max(...tiles.map((t) => t.tz)) - this.#tz + 1;
    this.#slots = new Array<Slot | null>(this.#columns * this.#rows).fill(null);
    this.#exists = new Uint8Array(this.#slots.length);
    for (const t of tiles) this.#exists[this.#at(t.tx, t.tz)] = 1;
  }

  #at(tx: number, tz: number): number {
    const i = tx - this.#tx, j = tz - this.#tz;
    return i < 0 || j < 0 || i >= this.#columns || j >= this.#rows ? -1 : j * this.#columns + i;
  }

  #slot(x: number, z: number): Slot | null {
    const at = this.#at(Math.floor(x / TILE_SIZE), Math.floor(z / TILE_SIZE));
    return at < 0 ? null : this.#slots[at];
  }

  has(tx: number, tz: number): boolean {
    const at = this.#at(tx, tz);
    return at >= 0 && this.#exists[at] === 1;
  }

  add(tile: LoadedTile): void {
    const { data } = tile;
    this.#slots[this.#at(data.tx, data.tz)] = { tile, data, index: new TileIndex(data, tile.index), over: [] };
    this.#relink(data.tx, data.tz);
  }

  remove(tx: number, tz: number): void {
    this.#slots[this.#at(tx, tz)] = null;
    this.#relink(tx, tz);
  }

  #relink(tx: number, tz: number): void {
    for (let j = tz - 1; j <= tz + 1; j++) for (let i = tx - 1; i <= tx + 1; i++) {
      const at = this.#at(i, j), slot = at < 0 ? null : this.#slots[at];
      if (!slot) continue;
      slot.over.length = 0;
      for (let q = j - 1; q <= j + 1; q++) for (let p = i - 1; p <= i + 1; p++) {
        const other = this.#at(p, q) < 0 || (p === i && q === j) ? null : this.#slots[this.#at(p, q)];
        if (!other) continue;
        const { x, z, columns, rows } = other.tile.index;
        const x0 = other.data.x + x - slot.data.x, z0 = other.data.z + z - slot.data.z;
        if (x0 < TILE_SIZE && z0 < TILE_SIZE && x0 + columns * 8 > 0 && z0 + rows * 8 > 0) slot.over.push(other);
      }
    }
  }

  groundHeight(x: number, z: number): number {
    const s = this.#slot(x, z);
    if (!s) return this.#far.height(x, z);
    const lx = x - s.data.x, lz = z - s.data.z, y = sampleHeight(s.data.heights, lx, lz);
    return y > QUAY_FOOT && s.data.ground[cell(lz) * TILE_SIZE + cell(lx)] === SEA ? seaBed(s.data.heights, lx, lz, y) : y;
  }

  /** Row number of `worlds/ground.json`. */
  groundIndexAt(x: number, z: number): number {
    const at = this.#at(Math.floor(x / TILE_SIZE), Math.floor(z / TILE_SIZE));
    if (at < 0) return this.#far.ground(x, z);
    const s = this.#slots[at];
    // A hair before the border the division above rounds into the next tile, and the difference is negative.
    if (s) return s.data.ground[cell(z - s.data.z) * TILE_SIZE + cell(x - s.data.x)];
    return this.#exists[at] ? this.#far.ground(x, z) : SEA;
  }

  groundAt(x: number, z: number): GroundDef {
    return GROUND[this.groundIndexAt(x, z)];
  }

  surfaceType(x: number, z: number): SurfaceType {
    return GROUND[this.groundIndexAt(x, z)].surface;
  }

  isWater(x: number, z: number): boolean {
    const g = this.groundIndexAt(x, z);
    return g === SEA || g === WATER;
  }

  waterDepth(x: number, z: number): number {
    return this.isWater(x, z) ? Math.max(0, -this.groundHeight(x, z)) : 0;
  }

  /** Terrain with kerbs, or the highest deck that is not above `yMax`. */
  surfaceHeight(x: number, z: number, yMax: number): number {
    const s = this.#slot(x, z);
    if (!s) return this.#far.height(x, z);
    const lx = x - s.data.x, lz = z - s.data.z;
    const ground = sampleHeight(s.data.heights, lx, lz) + RAISED[s.data.ground[Math.floor(lz) * TILE_SIZE + Math.floor(lx)]];
    return Math.max(ground, s.index.deckHeight(lx, lz, yMax));
  }

  groundNormal(x: number, z: number, out: Point3): Point3 {
    // Two metres is the wheelbase scale: finer steps would show every edge of the 4 m grid.
    const dx = this.groundHeight(x - 1, z) - this.groundHeight(x + 1, z), dz = this.groundHeight(x, z - 1) - this.groundHeight(x, z + 1);
    const l = 1 / Math.hypot(dx, 2, dz);
    out.x = dx * l;
    out.y = 2 * l;
    out.z = dz * l;
    return out;
  }

  isInsideBuilding(x: number, z: number): boolean {
    const s = this.#slot(x, z);
    if (!s) return false;
    if (s.index.insideBuilding(x - s.data.x, z - s.data.z)) return true;
    for (let i = 0; i < s.over.length; i++) {
      const o = s.over[i];
      if (o.index.insideBuilding(x - o.data.x, z - o.data.z)) return true;
    }
    return false;
  }

  poisNear(x: number, z: number, radius: number, types?: readonly string[]): PoiRecord[] {
    const out: PoiRecord[] = [], r = radius + 24;
    const tx1 = Math.floor((x + r) / TILE_SIZE), tz1 = Math.floor((z + r) / TILE_SIZE);
    for (let tz = Math.floor((z - r) / TILE_SIZE); tz <= tz1; tz++) for (let tx = Math.floor((x - r) / TILE_SIZE); tx <= tx1; tx++) {
      const at = this.#at(tx, tz);
      if (at >= 0) this.#slots[at]?.index.collectPois(x, z, radius, types, out);
    }
    return out;
  }
}

/**
 * The height field holds the level of a quay up to one node out over the water, while the wall ends exactly where the sea begins.
 * Beside such a node the lowest corner of the terrain cell is the bed.
 */
function seaBed(heights: Float32Array, x: number, z: number, y: number): number {
  const i = Math.floor(x / NODE) * NODE, j = Math.floor(z / NODE) * NODE;
  const nw = sampleHeight(heights, i, j), ne = sampleHeight(heights, i + NODE, j), sw = sampleHeight(heights, i, j + NODE), se = sampleHeight(heights, i + NODE, j + NODE);
  if (Math.max(nw, ne, sw, se) < 0.9) return y;
  const low = Math.min(nw, ne, sw, se);
  return low > 0 ? QUAY_FOOT : low;
}

const cell = (metres: number): number => Math.min(TILE_SIZE - 1, Math.max(0, Math.floor(metres)));
