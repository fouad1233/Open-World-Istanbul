import { area2, bounds, fill, regionArea, split, type Region } from './region.ts';
import { CELL, type Relief } from './relief.ts';

/** Receives the pieces of a draped polygon. */
export interface Sink {
  /** Number of the vertex at this place; asked again for the same place by neighbouring pieces. */
  vertex(x: number, z: number): number;
  triangle(a: number, b: number, c: number): void;
  /** True where the surface bends more than the terrain (dropped kerbs): it is cut into 1 m squares there. */
  bends?(x0: number, z0: number, x1: number, z1: number): boolean;
}

const FINE = 1;

/**
 * Cuts a polygon along the triangles of the terrain, so every piece lies flat on it. Even stretches stay in one
 * piece. The polygon is halved again and again, which touches every corner only a few times.
 */
export function drape(region: Region, relief: Relief, sink: Sink): void {
  if (!region.length) return;
  const [x0, z0, x1, z1] = bounds(region), cell = (v: number, up: boolean): number => Math.min(129, Math.max(-1, up ? Math.ceil(v / CELL) : Math.floor(v / CELL)));
  const i0 = cell(x0, false), j0 = cell(z0, false);
  walk(region, i0, j0, Math.max(i0 + 1, cell(x1, true)), Math.max(j0 + 1, cell(z1, true)), relief, sink);
}

/** Smallest aligned square block around a range of cells, as power of two. */
function blockLevel(i0: number, j0: number, i1: number, j1: number): number {
  let l = 0;
  while (l < 7 && (i0 >> l !== (i1 - 1) >> l || j0 >> l !== (j1 - 1) >> l)) l++;
  return l;
}

/** Most aligned line strictly between two cell borders. */
function middle(a: number, b: number): number {
  for (let l = 7; l > 0; l--) {
    const step = 1 << l, m = Math.ceil((a + 1) / step) * step;
    if (m < b) return m;
  }
  return a + 1;
}

/** `region` null = the whole rectangle is covered. */
function walk(region: Region | null, i0: number, j0: number, i1: number, j1: number, relief: Relief, sink: Sink): void {
  const x0 = i0 * CELL, z0 = j0 * CELL, x1 = i1 * CELL, z1 = j1 * CELL;
  if (region) {
    if (!region.length) return;
    if (region.length === 1 && regionArea(region) > (x1 - x0) * (z1 - z0) - 1e-3) region = null;
  }
  const bent = sink.bends?.(x0, z0, x1, z1) ?? false;
  const level = blockLevel(i0, j0, i1, j1);
  if (!bent && relief.even((i0 >> level) << level, (j0 >> level) << level, level)) {
    if (region) fill(region, (x, z) => sink.vertex(x, z), (a, b, c) => sink.triangle(a, b, c));
    else {
      const nw = sink.vertex(x0, z0), sw = sink.vertex(x0, z1), ne = sink.vertex(x1, z0), se = sink.vertex(x1, z1);
      sink.triangle(nw, sw, ne);
      sink.triangle(ne, sw, se);
    }
    return;
  }
  if (i1 - i0 === 1 && j1 - j0 === 1) {
    if (!region && !bent) {
      const nw = sink.vertex(x0, z0), sw = sink.vertex(x0, z1), ne = sink.vertex(x1, z0), se = sink.vertex(x1, z1);
      sink.triangle(nw, sw, ne);
      sink.triangle(ne, sw, se);
      return;
    }
    for (const half of split(region ?? [[x0, z0, x0, z1, x1, z1, x1, z0]], 1, 1, x1 + z0)) {
      if (bent) refine(half, x0, z0, CELL, sink);
      else fill(half, (x, z) => sink.vertex(x, z), (a, b, c) => sink.triangle(a, b, c));
    }
    return;
  }
  if (i1 - i0 >= j1 - j0) {
    const m = middle(i0, i1), [west, east] = region ? split(region, 1, 0, m * CELL) : [null, null];
    walk(west, i0, j0, m, j1, relief, sink);
    walk(east, m, j0, i1, j1, relief, sink);
  } else {
    const m = middle(j0, j1), [north, south] = region ? split(region, 0, 1, m * CELL) : [null, null];
    walk(north, i0, j0, i1, m, relief, sink);
    walk(south, i0, m, i1, j1, relief, sink);
  }
}

function refine(region: Region, x: number, z: number, size: number, sink: Sink): void {
  if (!region.length) return;
  if (size <= FINE) {
    fill(region, (px, pz) => sink.vertex(px, pz), (a, b, c) => sink.triangle(a, b, c));
    return;
  }
  const h = size / 2, [west, east] = split(region, 1, 0, x + h);
  for (const [part, px] of [[west, x], [east, x + h]] as const) {
    const [north, south] = split(part, 0, 1, z + h);
    refine(north, px, z, h, sink);
    refine(south, px, z + h, h, sink);
  }
}

export const isOutline = (ring: ArrayLike<number>): boolean => area2(ring) < 0;
