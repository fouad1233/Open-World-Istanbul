/**
 * Lookup tables that answer "what is at this point of the tile" thousands of times per frame.
 * `buildTileIndex` runs in a worker; `TileIndex` reads the result without allocating anything.
 */
import type { PoiRecord, TileData } from '@contracts';
import type { TileIndexData } from '@contracts/ext/world.ts';
import { BUILDING_KINDS, TILE_SIZE } from '@kit/world/index.ts';

const CELL = 8;
const POI_CELL = 32;
const POI_CELLS = TILE_SIZE / POI_CELL;
/** Places on a facade may stand a little outside their tile; they are filed in the nearest cell. */
const POI_SLACK = 24;
/** Higher parts leave room to walk under them. */
const HEADROOM = 2;

/** Items with a box -> list of items per grid cell. */
function fileBoxes(boxes: Float32Array, x: number, z: number, columns: number, rows: number): { start: Uint32Array; items: Uint32Array } {
  const start = new Uint32Array(columns * rows + 1), n = boxes.length / 4;
  const visit = (i: number, put: (cell: number) => void): void => {
    if (!(boxes[i * 4 + 2] >= boxes[i * 4])) return;
    const i0 = Math.max(0, Math.floor((boxes[i * 4] - x) / CELL)), i1 = Math.min(columns - 1, Math.floor((boxes[i * 4 + 2] - x) / CELL));
    const j0 = Math.max(0, Math.floor((boxes[i * 4 + 1] - z) / CELL)), j1 = Math.min(rows - 1, Math.floor((boxes[i * 4 + 3] - z) / CELL));
    for (let r = j0; r <= j1; r++) for (let c = i0; c <= i1; c++) put(r * columns + c);
  };
  for (let i = 0; i < n; i++) visit(i, (c) => start[c + 1]++);
  for (let c = 0; c < columns * rows; c++) start[c + 1] += start[c];
  const items = new Uint32Array(start[columns * rows]), next = start.slice();
  for (let i = 0; i < n; i++) visit(i, (c) => (items[next[c]++] = i));
  return { start, items };
}

export function buildTileIndex(tile: TileData): TileIndexData {
  const { buildings: b, decks } = tile;
  const boxes = new Float32Array(b.count * 4);
  let minX = 0, minZ = 0, maxX: number = TILE_SIZE, maxZ: number = TILE_SIZE;
  for (let p = 0; p < b.count; p++) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    const solid = BUILDING_KINDS[b.kind[p]] !== 'roof' && b.minHeight[p] < HEADROOM;
    if (solid) for (let v = b.ringStart[b.polyStart[p]]; v < b.ringStart[b.polyStart[p] + 1]; v++) {
      x0 = Math.min(x0, b.xz[v * 2]);
      x1 = Math.max(x1, b.xz[v * 2]);
      z0 = Math.min(z0, b.xz[v * 2 + 1]);
      z1 = Math.max(z1, b.xz[v * 2 + 1]);
    }
    boxes.set([x0, z0, x1, z1], p * 4);
    if (solid) {
      minX = Math.min(minX, x0);
      minZ = Math.min(minZ, z0);
      maxX = Math.max(maxX, x1);
      maxZ = Math.max(maxZ, z1);
    }
  }
  const x = Math.floor(minX / CELL) * CELL, z = Math.floor(minZ / CELL) * CELL;
  const columns = Math.ceil((maxX - x) / CELL), rows = Math.ceil((maxZ - z) / CELL);

  const triangles = decks.reduce((n, d) => n + d.indices.length / 3, 0);
  const deckTriangles = new Float32Array(triangles * 9), deckBoxes = new Float32Array(triangles * 4);
  let t = 0;
  for (const { positions, indices } of decks) for (let i = 0; i < indices.length; i += 3, t++) {
    for (let c = 0; c < 3; c++) deckTriangles.set(positions.subarray(indices[i + c] * 3, indices[i + c] * 3 + 3), t * 9 + c * 3);
    const q = deckTriangles.subarray(t * 9, t * 9 + 9);
    deckBoxes.set([Math.min(q[0], q[3], q[6]), Math.min(q[2], q[5], q[8]), Math.max(q[0], q[3], q[6]), Math.max(q[2], q[5], q[8])], t * 4);
  }

  const poiStart = new Uint32Array(POI_CELLS ** 2 + 1), at = tile.pois.map((p) => poiCell(p.z - tile.z) * POI_CELLS + poiCell(p.x - tile.x));
  for (const c of at) poiStart[c + 1]++;
  for (let c = 0; c < POI_CELLS ** 2; c++) poiStart[c + 1] += poiStart[c];
  const pois = new Uint32Array(at.length), next = poiStart.slice();
  at.forEach((c, i) => (pois[next[c]++] = i));

  const houses = fileBoxes(boxes, x, z, columns, rows), spans = fileBoxes(deckBoxes, x, z, columns, rows);
  return { x, z, columns, rows, buildingStart: houses.start, buildings: houses.items, deckStart: spans.start, decks: spans.items, deckTriangles, poiStart, pois };
}

const poiCell = (metres: number): number => Math.min(Math.max(Math.floor(metres / POI_CELL), 0), POI_CELLS - 1);

export class TileIndex {
  readonly data: TileIndexData;
  readonly #tile: TileData;

  constructor(tile: TileData, data: TileIndexData) {
    this.#tile = tile;
    this.data = data;
  }

  /** All positions are tile-local. */
  #cell(x: number, z: number): number {
    const { data } = this;
    const i = Math.floor((x - data.x) / CELL), j = Math.floor((z - data.z) / CELL);
    return i < 0 || j < 0 || i >= data.columns || j >= data.rows ? -1 : j * data.columns + i;
  }

  insideBuilding(x: number, z: number): boolean {
    const cell = this.#cell(x, z);
    if (cell < 0) return false;
    const { buildingStart, buildings } = this.data, { polyStart, ringStart, xz } = this.#tile.buildings;
    for (let k = buildingStart[cell]; k < buildingStart[cell + 1]; k++) {
      const p = buildings[k];
      let inside = false;
      // Even-odd over the outline and its holes.
      for (let r = polyStart[p]; r < polyStart[p + 1]; r++) {
        const v0 = ringStart[r], v1 = ringStart[r + 1];
        for (let v = v0, u = v1 - 1; v < v1; u = v++) {
          const zv = xz[v * 2 + 1], zu = xz[u * 2 + 1];
          if (zv > z !== zu > z && x < ((xz[u * 2] - xz[v * 2]) * (z - zv)) / (zu - zv) + xz[v * 2]) inside = !inside;
        }
      }
      if (inside) return !this.#tile.gates?.some((g) => g.building === p && g.area.some((r) => insideFlat(r, x, z)));
    }
    return false;
  }

  /** Highest deck surface at the point that is not above `yMax`; `-Infinity` when there is none. */
  deckHeight(x: number, z: number, yMax: number): number {
    const cell = this.#cell(x, z);
    let best = -Infinity;
    if (cell < 0) return best;
    const { deckStart, decks, deckTriangles: q } = this.data;
    for (let k = deckStart[cell]; k < deckStart[cell + 1]; k++) {
      const t = decks[k] * 9;
      const ax = q[t], az = q[t + 2], bx = q[t + 3], bz = q[t + 5], cx = q[t + 6], cz = q[t + 8];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v;
      if (u < -1e-5 || v < -1e-5 || w < -1e-5) continue;
      const y = u * q[t + 1] + v * q[t + 4] + w * q[t + 7];
      if (y <= yMax && y > best) best = y;
    }
    return best;
  }

  /** Appends the places of this tile inside the circle; world metres. */
  collectPois(x: number, z: number, radius: number, types: readonly string[] | undefined, out: PoiRecord[]): void {
    const { pois, x: ox, z: oz } = this.#tile, { poiStart, pois: order } = this.data;
    const i0 = poiCell(x - ox - radius - POI_SLACK), i1 = poiCell(x - ox + radius + POI_SLACK), j0 = poiCell(z - oz - radius - POI_SLACK), j1 = poiCell(z - oz + radius + POI_SLACK);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const cell = j * POI_CELLS + i;
      for (let k = poiStart[cell]; k < poiStart[cell + 1]; k++) {
        const p = pois[order[k]];
        if ((p.x - x) ** 2 + (p.z - z) ** 2 <= radius * radius && (!types || matches(p.type, types))) out.push(p);
      }
    }
  }
}

/** Street through a house: x, z pairs. */
function insideFlat(ring: readonly number[], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) if (ring[i + 1] > z !== ring[j + 1] > z && x < ((ring[j] - ring[i]) * (z - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) inside = !inside;
  return inside;
}

/** `shop.bakery` matches `shop.bakery` and the whole family `shop`. */
function matches(type: string, wanted: readonly string[]): boolean {
  for (const w of wanted) if (type === w || (type.charCodeAt(w.length) === 46 && type.startsWith(w))) return true;
  return false;
}
