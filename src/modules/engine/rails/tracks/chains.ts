import type { RailKind, TileRails } from '@contracts';
import { RAIL_FLAGS, RAIL_KINDS } from '@kit/world/index.ts';

/** One track inside a tile, joined from the pieces of the map. Tile-local. */
export interface Chain {
  kind: RailKind;
  /** x, y (bed), z triples. */
  p: Float32Array;
  /** `RAIL_FLAGS` of the piece from point i to i + 1. */
  flags: Uint8Array;
  count: number;
  s: Float32Array;
  /** Unit vector of travel at every point, bends halved. */
  dir: Float32Array;
}

interface Piece { kind: number; flags: number; pts: number[][] }
/** Ends closer than this belong together. */
const JOIN = 0.15;

function finish(kind: number, pieces: ReadonlyArray<{ pts: number[][]; flags: number }>): Chain {
  const pts: number[][] = [], flags: number[] = [];
  for (const piece of pieces) for (const [i, q] of piece.pts.entries()) {
    const last = pts[pts.length - 1];
    if (last && Math.hypot(q[0] - last[0], q[2] - last[2]) < JOIN) continue;
    if (last) flags.push(i ? piece.flags : pieces[0].flags);
    pts.push(q);
  }
  const n = pts.length, p = Float32Array.from(pts.flat()), s = new Float32Array(n), dir = new Float32Array(n * 2);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
  for (let i = 0; i < n; i++) {
    const unit = (a: number, b: number): [number, number] => { const l = s[b] - s[a] || 1; return [(pts[b][0] - pts[a][0]) / l, (pts[b][2] - pts[a][2]) / l]; };
    const u = i ? unit(i - 1, i) : unit(0, 1), v = i < n - 1 ? unit(i, i + 1) : u, x = u[0] + v[0], z = u[1] + v[1], l = Math.hypot(x, z) || 1;
    dir[i * 2] = x / l, dir[i * 2 + 1] = z / l;
  }
  return { kind: RAIL_KINDS[kind], p, flags: Uint8Array.from([...flags, flags[flags.length - 1] ?? 0]), count: n, s, dir };
}

/** Joins pieces end to end, at switches the straightest pair. Tracks in tunnels are left out: nobody sees them. */
export function joinTracks(rails: TileRails): Chain[] {
  const pieces: Array<Piece | null> = [];
  for (let i = 0; i < rails.count; i++) {
    if (rails.flags[i] & RAIL_FLAGS.tunnel) continue;
    const pts: number[][] = [];
    for (let k = rails.start[i]; k < rails.start[i + 1]; k++) pts.push([rails.xz[k * 2], rails.y[k], rails.xz[k * 2 + 1]]);
    if (pts.length > 1) pieces.push({ kind: rails.kind[i], flags: rails.flags[i], pts });
  }
  const ends = pieces.flatMap((p, i) => (p ? [{ i, at: 0 as 0 | 1 }, { i, at: 1 as 0 | 1 }] : [])), partner = new Map<string, { i: number; at: 0 | 1 }>();
  const point = (e: { i: number; at: 0 | 1 }): number[] => { const q = pieces[e.i]!.pts; return e.at ? q[q.length - 1] : q[0]; };
  /** Unit vector that leaves the piece at this end. */
  const out = (e: { i: number; at: 0 | 1 }): [number, number] => {
    const q = pieces[e.i]!.pts, a = point(e), b = e.at ? q[q.length - 2] : q[1], l = Math.hypot(a[0] - b[0], a[2] - b[2]) || 1;
    return [(a[0] - b[0]) / l, (a[2] - b[2]) / l];
  };
  const pairs: Array<{ a: (typeof ends)[0]; b: (typeof ends)[0]; bend: number }> = [];
  ends.forEach((a, i) => {
    for (const b of ends.slice(i + 1)) {
      const p = point(a), q = point(b);
      if (a.i === b.i || pieces[a.i]!.kind !== pieces[b.i]!.kind || Math.hypot(p[0] - q[0], p[2] - q[2]) > JOIN || Math.abs(p[1] - q[1]) > 0.6) continue;
      const u = out(a), v = out(b), bend = u[0] * v[0] + u[1] * v[1];
      if (bend < -0.9) pairs.push({ a, b, bend });
    }
  });
  const key = (e: { i: number; at: number }): string => `${e.i}/${e.at}`;
  for (const { a, b } of pairs.sort((p, q) => p.bend - q.bend)) if (!partner.has(key(a)) && !partner.has(key(b))) partner.set(key(a), b), partner.set(key(b), a);

  const chains: Chain[] = [], done = new Set<number>();
  const follow = (first: { i: number; at: 0 | 1 }): void => {
    const list: Array<{ pts: number[][]; flags: number }> = [], { kind } = pieces[first.i]!;
    for (let e: { i: number; at: 0 | 1 } | undefined = first; e && !done.has(e.i); ) {
      const piece: Piece = pieces[e.i]!;
      done.add(e.i);
      list.push({ flags: piece.flags, pts: e.at ? [...piece.pts].reverse() : piece.pts });
      e = partner.get(key({ i: e.i, at: e.at ? 0 : 1 }));
    }
    const c = finish(kind, list);
    if (c.count > 1) chains.push(c);
  };
  for (const e of ends) if (!done.has(e.i) && !partner.has(key(e))) follow(e);
  for (const e of ends) if (!done.has(e.i)) follow(e);
  return chains.sort((a, b) => b.s[b.count - 1] - a.s[a.count - 1]);
}

export interface Spot { x: number; y: number; z: number; dx: number; dz: number; flags: number }

/** Place on a chain, `s` metres from its start. */
export function spotAt(c: Chain, s: number, out: Spot = { x: 0, y: 0, z: 0, dx: 0, dz: 1, flags: 0 }): Spot {
  let lo = 0, hi = c.count - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (c.s[mid] <= s) lo = mid; else hi = mid - 1;
  }
  const a = lo * 3, b = a + 3, span = c.s[lo + 1] - c.s[lo], t = span > 0 ? Math.min(Math.max((s - c.s[lo]) / span, 0), 1) : 0;
  out.x = c.p[a] + (c.p[b] - c.p[a]) * t, out.y = c.p[a + 1] + (c.p[b + 1] - c.p[a + 1]) * t, out.z = c.p[a + 2] + (c.p[b + 2] - c.p[a + 2]) * t;
  const dx = c.dir[lo * 2] + (c.dir[lo * 2 + 2] - c.dir[lo * 2]) * t, dz = c.dir[lo * 2 + 1] + (c.dir[lo * 2 + 3] - c.dir[lo * 2 + 1]) * t, l = Math.hypot(dx, dz) || 1;
  out.dx = dx / l, out.dz = dz / l, out.flags = c.flags[lo];
  return out;
}
