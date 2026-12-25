import type { ColliderShape } from '@contracts';
import type { FloorRaster, FootPatch, GroundPatch } from '@contracts/ext/landmarks.ts';
import { Columns } from './columns.ts';
import { seatsOn } from './seats.ts';
import { BLOCK, CELL, LATTICE, TERRAIN, WALL } from './sizes.ts';

/** Metres from one cell to the next that a foot takes: two steep steps. */
const CLIMB = 0.5;
/** Obstacles between these heights above the floor stop a body. */
const KNEE = 0.42;
const HEAD = 1.75;
/** A drop on both sides within a metre of more than this: a bench, a kerb of a flower bed, a low wall. */
const RIDGE = 0.28;
/** Floors remembered per cell, the lowest ones. */
const LEVELS = 3;
const PER_LATTICE = LATTICE / CELL;

/**
 * Pure, for the worker: where somebody can stand on a landmark. Every cell gets the floors that have room for a body; starting under the
 * open sky people spread over everything they can reach with steps of `CLIMB`. What nobody reaches is wall. One floor per cell is kept, the lowest.
 */
export function bakeFloor(shapes: readonly ColliderShape[], position: readonly [number, number, number], yaw: number, ground: GroundPatch): FloorRaster | null {
  if (!shapes.length) return null;
  const columns = (ground.columns - 1) * PER_LATTICE, rows = (ground.rows - 1) * PER_LATTICE, hits = new Columns(ground.x, ground.z, columns, rows);
  for (const s of shapes) hits.add(s, position, yaw);
  if (!hits.count) return null;
  const terrain = terrainOf(ground, columns, rows), { heights, touched } = reach(hits, terrain);
  dropRidges(heights, columns, rows);
  guardLedges(heights, columns, rows);
  const cell = (x: number, z: number): number => Math.floor((z - ground.z) / CELL) * columns + Math.floor((x - ground.x) / CELL);
  const seats = seatsOn((x, z) => heights[cell(x, z)]!, (x, z) => terrain[cell(x, z)]!, ground.x, ground.z, columns, rows, yaw);
  return { ...pack(heights, terrain, touched, ground, position[1], columns, rows), seats };
}

function terrainOf(g: GroundPatch, columns: number, rows: number): Float32Array {
  const out = new Float32Array(columns * rows);
  for (let z = 0; z < rows; z++) for (let x = 0; x < columns; x++) {
    const u = (x + 0.5) / PER_LATTICE, v = (z + 0.5) / PER_LATTICE, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * g.columns + i, h = g.heights;
    out[z * columns + x] = (h[k]! * (1 - a) + h[k + 1]! * a) * (1 - b) + (h[k + g.columns]! * (1 - a) + h[k + g.columns + 1]! * a) * b;
  }
  return out;
}

/** Height where people can get to, Infinity where nobody can. `touched` = something is above or below. */
function reach(hits: Columns, terrain: Float32Array): { heights: Float32Array; touched: Uint8Array } {
  const { head, next, low, high, floor, columns } = hits, n = terrain.length, levels = new Float32Array(n * LEVELS).fill(Infinity), seen = new Uint8Array(n * LEVELS), touched = new Uint8Array(n);
  const queue = new Int32Array(n * LEVELS);
  let end = 0;
  for (let i = 0; i < n; i++) {
    const g = terrain[i]!;
    let count = 0;
    touched[i] = head[i]! < 0 ? 0 : 1;
    const offer = (y: number): void => {
      let sky = true;
      for (let e = head[i]!; e >= 0; e = next[e]!) {
        if (high[e]! > y + 0.02) sky = false;
        if (floor[e] ? low[e]! > y + 0.02 && low[e]! < y + HEAD : high[e]! > y + KNEE && low[e]! < y + HEAD) return;
      }
      // Sorted, lowest first, no doubles.
      let k = 0;
      while (k < count && levels[i * LEVELS + k]! < y - 0.02) k++;
      if (k === LEVELS || (k < count && levels[i * LEVELS + k]! < y + 0.02)) return;
      for (let m = Math.min(count, LEVELS - 1); m > k; m--) {
        levels[i * LEVELS + m] = levels[i * LEVELS + m - 1]!;
        seen[i * LEVELS + m] = seen[i * LEVELS + m - 1]!;
      }
      levels[i * LEVELS + k] = y;
      seen[i * LEVELS + k] = sky && y - g <= CLIMB ? 1 : 0;
      count = Math.min(LEVELS, count + 1);
    };
    offer(g);
    for (let e = head[i]!; e >= 0; e = next[e]!) if (floor[e] && low[e]! > g + 0.02) offer(low[e]!);
    for (let k = 0; k < count; k++) if (seen[i * LEVELS + k]) queue[end++] = i * LEVELS + k;
  }
  for (let at = 0; at < end; at++) {
    const s = queue[at]!, i = Math.floor(s / LEVELS), x = i % columns, y = levels[s]!;
    for (const j of [x > 0 ? i - 1 : -1, x < columns - 1 ? i + 1 : -1, i - columns, i + columns]) {
      if (j < 0 || j >= n) continue;
      for (let k = j * LEVELS; k < (j + 1) * LEVELS; k++) if (!seen[k] && Math.abs(levels[k]! - y) <= CLIMB) {
        seen[k] = 1;
        queue[end++] = k;
      }
    }
  }
  const heights = new Float32Array(n).fill(Infinity);
  for (let i = 0; i < n; i++) for (let k = 0; k < LEVELS; k++) if (seen[i * LEVELS + k]) {
    heights[i] = levels[i * LEVELS + k]!;
    break;
  }
  return { heights, touched };
}

function dropRidges(h: Float32Array, columns: number, rows: number): void {
  const was = h.slice();
  for (let z = 2; z < rows - 2; z++) for (let x = 2; x < columns - 2; x++) {
    const i = z * columns + x, y = was[i]! - RIDGE;
    if (y === Infinity) continue;
    for (const d of [1, columns]) if ((was[i - d]! < y || was[i - 2 * d]! < y) && (was[i + d]! < y || was[i + 2 * d]! < y)) h[i] = Infinity;
  }
}

/** The lower side of a ledge is as good as a wall: nobody walks up there or falls down. */
function guardLedges(h: Float32Array, columns: number, rows: number): void {
  const was = h.slice();
  for (let i = 0; i < was.length; i++) {
    const x = i % columns, z = Math.floor(i / columns);
    // Corners count too, or people slip through between two walls that only touch.
    for (let v = Math.max(0, z - 1); v <= Math.min(rows - 1, z + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(columns - 1, x + 1); u++) {
      const y = was[v * columns + u]!;
      if (y !== Infinity && y > was[i]! + (u === x || v === z ? CLIMB : 2 * CLIMB)) h[i] = Infinity;
    }
  }
}

function pack(h: Float32Array, terrain: Float32Array, touched: Uint8Array, ground: GroundPatch, y: number, columns: number, rows: number): Omit<FloorRaster, 'seats'> {
  const bc = columns / BLOCK, br = rows / BLOCK, start = new Int32Array(bc * br).fill(-1), data: number[] = [], value = (i: number): number => {
    if (h[i] === Infinity) return WALL;
    return h[i]! <= terrain[i]! + 0.03 ? TERRAIN : Math.max(-32000, Math.min(32000, Math.round((h[i]! - y) * 100)));
  };
  for (let b = 0; b < start.length; b++) {
    const first = Math.floor(b / bc) * BLOCK * columns + (b % bc) * BLOCK, at = data.length;
    let used = false;
    for (let k = 0; k < BLOCK * BLOCK; k++) {
      const v = value(first + Math.floor(k / BLOCK) * columns + (k % BLOCK));
      used ||= v !== TERRAIN;
      data.push(v);
    }
    if (used) start[b] = at;
    else data.length = at;
  }
  return { x: ground.x, z: ground.z, y, columns: bc, rows: br, start, data: Int16Array.from(data), foot: footOf(h, terrain, touched, ground, columns, rows) };
}

/** The same in square metres for finding ways. */
function footOf(h: Float32Array, terrain: Float32Array, touched: Uint8Array, { x, z }: GroundPatch, columns: number, rows: number): FootPatch {
  const c = columns / 2, r = rows / 2, cells = new Uint8Array(c * r);
  for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) {
    let walls = 0, floors = 0, low = Infinity, high = -Infinity;
    for (let k = 0; k < 4; k++) {
      const at = (j * 2 + (k >> 1)) * columns + i * 2 + (k & 1), y = h[at]!;
      if (y === Infinity) walls++;
      else {
        low = Math.min(low, y);
        high = Math.max(high, y);
        // Below the arch of a bridge lies the bed of the sea.
        if (touched[at] && (y > terrain[at]! + 0.03 || y > 0.1)) floors++;
      }
    }
    cells[j * c + i] = walls > 1 || high - low > CLIMB ? 1 : floors > 1 ? 2 : 0;
  }
  return { x, z, columns: c, rows: r, cells };
}
