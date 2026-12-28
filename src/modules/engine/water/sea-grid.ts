/** Turns the coarse height grid of the whole city into what the sea needs to know: how open, how deep, how far from land. */
import type { FarData } from '@contracts';
import type { SeaMapData } from '@contracts/ext/water.ts';
import { clamp, smoothstep } from '@core/math/index.ts';
import { coastPoints } from './coast.ts';
import { solveCurrent, type CurrentField } from './current.ts';
import { distanceField } from './distance-field.ts';
import { half16 } from './half-float.ts';

/** A node counts as sea when its bed lies at least this far below y = 0. */
const BED = -0.2;
/** Waves have grown as high as they get after this much open water. */
const FETCH_FULL = 7000;
/** World metres up to which the current of the Bosphorus is worked out. East and south of here the Marmara lies still. */
const CURRENT_EAST = 17_408, CURRENT_SOUTH = 20_480;
/** Scales of the byte channels; the shader and `SeaMap` undo them. */
export const DEPTH_SCALE = 64;
export const SHORE_SCALE = 1024;

export const encodeRoot = (v: number, scale: number): number => Math.round(Math.sqrt(clamp(v / scale, 0, 1)) * 255);

/** Mean distance to land over 16 directions, in metres. */
function fetchLength(sea: Uint8Array, w: number, h: number, cell: number): Float32Array {
  const out = new Float32Array(w * h), reach = Math.ceil((FETCH_FULL * 1.6) / cell);
  const rays = Array.from({ length: 16 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)] as const);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    if (!sea[j * w + i]) continue;
    let sum = 0;
    for (const [dx, dz] of rays) {
      let s = 1;
      for (; s < reach; s += s < 12 ? 1 : 2) {
        const x = Math.round(i + dx * s), z = Math.round(j + dz * s);
        // The sea goes on beyond the edge of the world.
        if (x < 0 || z < 0 || x >= w || z >= h) {
          s = reach;
          break;
        }
        if (!sea[z * w + x]) break;
      }
      sum += Math.min(s, reach);
    }
    out[j * w + i] = (sum / rays.length) * cell;
  }
  return out;
}

/** Bilinear read of a coarser grid whose cells start at the same corner. */
function read(grid: Float32Array, w: number, h: number, x: number, z: number): number {
  const gx = clamp(x, 0, w - 1.001), gz = clamp(z, 0, h - 1.001), i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * w + i;
  return (grid[k]! * (1 - fx) + grid[k + 1]! * fx) * (1 - fz) + (grid[k + w]! * (1 - fx) + grid[k + w + 1]! * fx) * fz;
}

function halveMask(sea: Uint8Array, w: number, h: number): { sea: Uint8Array; w: number; h: number } {
  const cw = w >> 1, ch = h >> 1, out = new Uint8Array(cw * ch);
  for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) {
    const k = j * 2 * w + i * 2;
    out[j * cw + i] = sea[k]! + sea[k + 1]! + sea[k + w]! + sea[k + w + 1]! >= 2 ? 1 : 0;
  }
  return { sea: out, w: cw, h: ch };
}

/** Rubs the rays of `fetchLength` out of the water; land stays out of it. */
function smooth(grid: Float32Array, known: Uint8Array, w: number, h: number, rounds: number): void {
  for (let round = 0; round < rounds; round++) {
    const from = grid.slice();
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
      const k = j * w + i;
      if (!known[k]) continue;
      let sum = 0, n = 0;
      for (let b = -w; b <= w; b += w) for (let a = -1; a <= 1; a++) if (known[k + a + b]) { sum += from[k + a + b]!; n++; }
      grid[k] = sum / n;
    }
  }
}

/** The current in its own waters, still water in the rest of the map. */
function currentOf({ sea, w, h }: { sea: Uint8Array; w: number; h: number }, x: number, z: number, cell: number): CurrentField {
  const cw = Math.min(w, Math.max(1, Math.floor((CURRENT_EAST - x) / cell))), ch = Math.min(h, Math.max(1, Math.floor((CURRENT_SOUTH - z) / cell)));
  if (cw === w && ch === h) return solveCurrent(sea, w, h, cell);
  const part = new Uint8Array(cw * ch);
  for (let j = 0; j < ch; j++) part.set(sea.subarray(j * w, j * w + cw), j * cw);
  const near = solveCurrent(part, cw, ch, cell), out: CurrentField = { u: new Float32Array(w * h), v: new Float32Array(w * h), stream: new Float32Array(w * h) };
  for (let j = 0; j < h; j++) {
    const row = Math.min(j, ch - 1) * cw;
    if (j < ch) {
      out.u.set(near.u.subarray(row, row + cw), j * w);
      out.v.set(near.v.subarray(row, row + cw), j * w);
    }
    // No jump at the border: the stream function keeps its last value.
    out.stream.set(near.stream.subarray(row, row + cw), j * w);
    out.stream.fill(near.stream[row + cw - 1]!, j * w + cw, (j + 1) * w);
  }
  return out;
}

export function buildSeaMap(heights: FarData['heights'], buildings: Pick<FarData['buildings'], 'xz' | 'y' | 'height'>): SeaMapData {
  const { width: w, height: h, cell, x, z, data } = heights;
  const sea = new Uint8Array(w * h), land = new Uint8Array(w * h);
  for (let k = 0; k < sea.length; k++) {
    sea[k] = data[k]! < BED ? 1 : 0;
    land[k] = 1 - sea[k]!;
  }
  const shore = distanceField(land, w, h);
  const half = halveMask(sea, w, h), quarter = halveMask(half.sea, half.w, half.h);
  const fetch = fetchLength(quarter.sea, quarter.w, quarter.h, cell * 4);
  // Land cells take the value of the water next to them, or the coast would look sheltered.
  const known = Uint8Array.from(fetch, (v) => (v > 0 ? 1 : 0));
  for (let round = 0; round < 3; round++) {
    const before = known.slice();
    for (let j = 1; j < quarter.h - 1; j++) for (let i = 1; i < quarter.w - 1; i++) {
      const k = j * quarter.w + i;
      if (before[k]) continue;
      let sum = 0, n = 0;
      for (const o of [-1, 1, -quarter.w, quarter.w]) if (before[k + o]) { sum += fetch[k + o]!; n++; }
      if (n) { fetch[k] = sum / n; known[k] = 1; }
    }
  }
  smooth(fetch, known, quarter.w, quarter.h, 3);
  const current = currentOf(half, x, z, cell * 2);
  const speed = Float32Array.from(current.u, (u, k) => Math.hypot(u, current.v[k]!));

  // Quarter cells with water in or beside them; the land between the others has nothing to say.
  const wet = Uint8Array.from(known);
  for (let j = 0; j < quarter.h; j++) for (let i = 0; i < quarter.w; i++) if (known[j * quarter.w + i]) {
    for (let b = Math.max(0, j - 1); b <= Math.min(quarter.h - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(quarter.w - 1, i + 1); a++) wet[b * quarter.w + a] = 1;
  }
  const out = new Uint8Array(w * h * 4), still = Math.round(0.5 * 255);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i;
    if (!sea[k] && !wet[Math.min(j >> 2, quarter.h - 1) * quarter.w + Math.min(i >> 2, quarter.w - 1)]) {
      out[k * 4 + 1] = encodeRoot(-data[k]!, DEPTH_SCALE);
      out[k * 4 + 3] = still;
      continue;
    }
    const open = clamp(read(fetch, quarter.w, quarter.h, (i - 1.5) / 4, (j - 1.5) / 4) / FETCH_FULL, 0, 1) ** 0.5;
    // Quay walls and beaches calm the last metres.
    const metres = Math.max(0, shore[k]! - 0.5) * cell;
    const exposure = open * (0.55 + 0.45 * smoothstep(0, 90, metres));
    const moving = smoothstep(0.08, 0.5, read(speed, half.w, half.h, (i - 0.5) / 2, (j - 0.5) / 2));
    // Still, sheltered water is green and full of life: the Golden Horn, harbours, creeks.
    const green = sea[k] ? (1 - smoothstep(0.18, 0.48, open)) * (1 - moving * 0.8) : 0.5;
    out[k * 4] = Math.round(exposure * 255);
    out[k * 4 + 1] = encodeRoot(-data[k]!, DEPTH_SCALE);
    out[k * 4 + 2] = encodeRoot(metres, SHORE_SCALE);
    out[k * 4 + 3] = Math.round(green * 255);
  }
  const flow = new Uint16Array(half.w * half.h * 4);
  for (let k = 0; k < half.sea.length; k++) {
    flow[k * 4] = half16(current.stream[k]!);
    flow[k * 4 + 2] = half16(current.u[k]!);
    flow[k * 4 + 3] = half16(current.v[k]!);
  }
  return {
    x, z, cell, width: w, height: h, sea: out, current: flow, currentWidth: half.w, currentHeight: half.h,
    coast: coastPoints(sea, heights, buildings),
  };
}
