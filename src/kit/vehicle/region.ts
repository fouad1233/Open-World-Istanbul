/** Flat outlines in the coordinates of a surface: cutting notches and holes, and slicing them into grid cells. */
import type { Vec2 } from '@contracts';
import { signedArea, triangulate } from '../model/geometry2d.ts';

/** A piece of a surface: one outline, holes already joined to it by hairline bridges. */
export type Region = readonly Vec2[];

const near = (a: Vec2, b: Vec2): boolean => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;

/**
 * Removes cut shapes from an outline. A cut with an edge on the outline is a notch (wheel arch, door opening);
 * a cut strictly inside is a hole (lamp, grille).
 */
export function cutRegion(outline: readonly Vec2[], cuts: ReadonlyArray<readonly Vec2[]>): Region {
  let out: Vec2[] = signedArea(outline) > 0 ? [...outline] : [...outline].reverse();
  const holes: Vec2[][] = [];
  for (const raw of cuts) {
    if (raw.length < 3) continue;
    const on = raw.map((q) => locate(out, q) !== null);
    const touching = on.filter(Boolean).length;
    if (touching < 2) {
      holes.push(signedArea(raw) < 0 ? [...raw] : [...raw].reverse());
      continue;
    }
    // Start behind the stretch that lies on the outline, so that the cut enters and leaves at its ends.
    const n = raw.length;
    let first = on.findIndex((v, i) => v && !on[(i + 1) % n]);
    if (first < 0) first = 0;
    const cut = [...raw.slice(first), ...raw.slice(0, first)];
    while (cut.length > 2 && locate(out, cut[cut.length - 1]!) && locate(out, cut[cut.length - 2]!)) cut.pop();
    out = notch(out, cut, locate(out, cut[0]!)!, locate(out, cut[cut.length - 1]!)!, signedArea(out) - Math.abs(signedArea(raw)));
  }
  holes.sort((p, q) => Math.max(...q.map((x) => x[0])) - Math.max(...p.map((x) => x[0])));
  for (const h of holes) out = bridge(out, h);
  return out;
}

/** Edge index and position of a point that lies on the outline. */
function locate(p: readonly Vec2[], q: Vec2): { edge: number; t: number } | null {
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!;
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l2 = dx * dx + dy * dy;
    if (l2 < 1e-14) continue;
    const t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l2;
    if (t < -1e-6 || t > 1 + 1e-6) continue;
    if (Math.abs((q[0] - a[0]) * dy - (q[1] - a[1]) * dx) / Math.sqrt(l2) < 2e-4) return { edge: i, t };
  }
  return null;
}

function notch(p: Vec2[], cut: readonly Vec2[], a: { edge: number; t: number }, b: { edge: number; t: number }, area: number): Vec2[] {
  const walk = (from: typeof a, to: typeof a): Vec2[] => {
    const pts: Vec2[] = [];
    if (from.edge === to.edge && to.t >= from.t) return pts;
    let i = from.edge;
    do {
      i = (i + 1) % p.length;
      pts.push(p[i]!);
    } while (i !== to.edge);
    return pts;
  };
  // Keep the way round that loses the area of the cut.
  const one = clean([...walk(b, a), ...cut]), two = clean([...walk(a, b), ...[...cut].reverse()]);
  return Math.abs(signedArea(one) - area) < Math.abs(signedArea(two) - area) ? one : two;
}

function clean(p: readonly Vec2[]): Vec2[] {
  return p.filter((q, i) => !near(q, p[(i + p.length - 1) % p.length]!));
}

/** Joins a clockwise hole to a counter-clockwise outline at the closest pair of points that see each other. */
function bridge(p: Vec2[], hole: readonly Vec2[]): Vec2[] {
  const pairs: Array<[number, number, number]> = [];
  for (let i = 0; i < p.length; i++) for (let j = 0; j < hole.length; j++) pairs.push([(p[i]![0] - hole[j]![0]) ** 2 + (p[i]![1] - hole[j]![1]) ** 2, i, j]);
  pairs.sort((x, y) => x[0] - y[0]);
  const blocked = (a: Vec2, b: Vec2): boolean => [p, hole].some((ring) => ring.some((c, i) => {
    const d = ring[(i + 1) % ring.length]!;
    if (near(a, c) || near(a, d) || near(b, c) || near(b, d)) return false;
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
  }));
  for (const [, i, j] of pairs.slice(0, 400)) {
    if (blocked(p[i]!, hole[j]!)) continue;
    return [...p.slice(0, i + 1), ...hole.slice(j), ...hole.slice(0, j + 1), ...p.slice(i)];
  }
  throw new Error('A hole lies outside its panel');
}

const side = (a: Vec2, b: Vec2, c: Vec2): number => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** Part of a polygon with `axis` coordinate on one side of a line. */
export function clipHalf(p: readonly Vec2[], axis: 0 | 1, at: number, keepAbove: boolean): Vec2[] {
  const out: Vec2[] = [];
  const s = keepAbove ? 1 : -1;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!;
    const da = (a[axis] - at) * s, db = (b[axis] - at) * s;
    if (da >= 0) out.push(a);
    if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
      const t = da / (da - db);
      out.push(axis === 0 ? [at, a[1] + (b[1] - a[1]) * t] : [a[0] + (b[0] - a[0]) * t, at]);
    }
  }
  return out;
}

/** Part of a polygon on the left of the line from a to b, moved by `shift` to the left. */
export function clipLine(p: readonly Vec2[], a: Vec2, b: Vec2, shift = 0): Vec2[] {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dist = (q: Vec2): number => side(a, b, q) / l - shift;
  const out: Vec2[] = [];
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length]!, d0 = dist(q), d1 = dist(r);
    if (d0 >= 0) out.push(q);
    if ((d0 > 0 && d1 < 0) || (d0 < 0 && d1 > 0)) out.push([q[0] + ((r[0] - q[0]) * d0) / (d0 - d1), q[1] + ((r[1] - q[1]) * d0) / (d0 - d1)]);
  });
  return out;
}

/** Part of an outline inside a rectangle: slats of a grille, half of a stripe. */
export function clipRect(p: readonly Vec2[], u0: number, u1: number, v0: number, v1: number): Vec2[] {
  return clipHalf(clipHalf(clipHalf(clipHalf(p, 0, u0, true), 0, u1, false), 1, v0, true), 1, v1, false);
}

/** Cuts a region along grid lines. Calls `emit` with the triangles of each cell, counter-clockwise in (u, v). */
export function slice(region: Region, us: readonly number[], vs: readonly number[], emit: (points: readonly Vec2[], triangles: readonly number[]) => void): void {
  const lo = Math.min(...region.map((p) => p[0])), hi = Math.max(...region.map((p) => p[0]));
  const cols = cells(us, lo, hi);
  for (const [u0, u1] of cols) {
    const strip = clipHalf(clipHalf(region, 0, u0, true), 0, u1, false);
    if (strip.length < 3) continue;
    const bottom = Math.min(...strip.map((p) => p[1])), top = Math.max(...strip.map((p) => p[1]));
    for (const [v0, v1] of cells(vs, bottom, top)) {
      const cell = clean(clipHalf(clipHalf(strip, 1, v0, true), 1, v1, false));
      if (cell.length < 3 || Math.abs(signedArea(cell)) < 1e-10) continue;
      if (cell.length === 4 && convex(cell)) emit(cell, (Math.abs(u1 - u0) + Math.abs(v1 - v0)) % 2 < 1 ? [0, 1, 2, 0, 2, 3] : [1, 2, 3, 1, 3, 0]);
      // Outlines come in both directions (side windows run clockwise); a triangle the wrong way round is a hole in the glass.
      else if (cell.length === 3) emit(cell, signedArea(cell) > 0 ? [0, 1, 2] : [0, 2, 1]);
      else emit(cell, triangulate(cell));
    }
  }
}

function cells(lines: readonly number[], lo: number, hi: number): Array<[number, number]> {
  const inner = lines.filter((x) => x > lo + 1e-6 && x < hi - 1e-6);
  const all = [lo, ...inner, hi];
  return all.slice(1).map((x, i) => [all[i]!, x]);
}

function convex(p: readonly Vec2[]): boolean {
  for (let i = 0; i < p.length; i++) if (side(p[i]!, p[(i + 1) % p.length]!, p[(i + 2) % p.length]!) < -1e-12) return false;
  return true;
}
