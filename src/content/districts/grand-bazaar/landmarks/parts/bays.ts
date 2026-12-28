/** Where the shops of the Grand Bazaar stand: street pieces, quarters and the bays along them. No drawing. */
import { hash2 } from '@core/math/rng.ts';
import { GATES, STREETS } from './streets.ts';

export interface Seg { kind: number; half: number; x0: number; z0: number; y0: number; ux: number; uz: number; len: number; y1: number }

export const SEGMENTS: readonly Seg[] = STREETS.flatMap(([kind, half, pts]) => pts.slice(1).map((q, i) => {
  const [x0, z0, y0] = pts[i]!, len = Math.hypot(q[0] - x0, q[1] - z0) || 0.01;
  return { kind, half, x0, z0, y0, y1: q[2], len, ux: (q[0] - x0) / len, uz: (q[1] - z0) / len };
}));

/** Middle of each quarter in the frame of `streets.ts`; a street piece belongs to the quarter its middle lies in. */
export const QUARTERS = { nw: [-80, -65], ne: [80, -65], sw: [-80, 65], se: [80, 65] } as const;
export type QuarterId = keyof typeof QUARTERS;

export const quarterOf = (x: number, z: number): QuarterId => (z < 0 ? (x < 0 ? 'nw' : 'ne') : x < 0 ? 'sw' : 'se');
export const segmentsOf = (id: QuarterId): Seg[] => SEGMENTS.filter((s) => quarterOf(s.x0 + (s.ux * s.len) / 2, s.z0 + (s.uz * s.len) / 2) === id);
export const baseOf = (id: QuarterId): number => Math.floor(Math.min(...segmentsOf(id).flatMap((s) => [s.y0, s.y1])));

/** Is a point inside the walking room of a street other than `own`? */
export function inCorridor(x: number, z: number, own: Seg): boolean {
  // the way up to a gate stays open: 14 m out of it
  for (const [gx, gz, , ry, half] of GATES) {
    const ox = -Math.sin(ry), oz = -Math.cos(ry), t = (x - gx) * ox + (z - gz) * oz;
    if (t > -1 && t < 14 && Math.abs((x - gx) * oz - (z - gz) * ox) < half + 0.6) return true;
  }
  return SEGMENTS.some((s) => {
    if (s === own) return false;
    const t = Math.max(0, Math.min(s.len, (x - s.x0) * s.ux + (z - s.z0) * s.uz));
    return Math.hypot(x - s.x0 - s.ux * t, z - s.z0 - s.uz * t) < s.half + 0.2;
  });
}

/** Depth of the shops on one side: half way to the next street, 3.4 m where there is none, 0 where a street crosses. */
export function shopDepth(s: Seg, at: number, side: number): number {
  for (let t = 0.4; t <= 6.8; t += 0.8) {
    const off = side * (s.half + t);
    if (inCorridor(s.x0 + s.ux * at + s.uz * off, s.z0 + s.uz * at - s.ux * off, s)) return t < 1 ? 0 : Math.min(3.4, t / 2 + 0.2);
  }
  return 3.4;
}

export interface Bay {
  /** Metres along the street piece to the middle of the bay, and its length. */
  at: number;
  long: number;
  /** Floor above y = 0 of the model. */
  y: number;
  /** Depth of the shops on the sides +1 and −1. */
  depths: readonly [number, number];
}

export function baysOf(s: Seg, base: number, longest = 5.8): Bay[] {
  const n = Math.max(1, Math.ceil(s.len / longest)), long = s.len / n;
  return Array.from({ length: n }, (_, i) => {
    const at = (i + 0.5) * long;
    return { at, long, y: s.y0 + ((s.y1 - s.y0) * at) / s.len - base, depths: [shopDepth(s, at, 1), shopDepth(s, at, -1)] as const };
  });
}

export const hasShop = (bay: Bay, k: 0 | 1): boolean => bay.long >= 1.8 && bay.depths[k] >= 0.5;
/** How far the back of a show window lies behind the edge of the street. */
export const recessOf = (depth: number): number => (depth >= 0.95 ? 0.6 : 0.3);
/** Width of the pier between two windows. */
export const PIER = 0.36;
/** Width of one set of goods; `wares.ts` draws them a little narrower. */
export const SET = 1.2;

export interface Spot { kind: string; x: number; y: number; z: number; ry: number }

/** The sets of fine goods in the windows of some bays, in the frame of the model. */
export function setsOf(s: Seg, id: QuarterId, bays: readonly Bay[]): Spot[] {
  const [cx, cz] = QUARTERS[id], turn = Math.atan2(s.ux, s.uz), out: Spot[] = [];
  for (const bay of bays) for (const [k, side] of [[0, 1], [1, -1]] as const) {
    if (!hasShop(bay, k) || recessOf(bay.depths[k]) < 0.5) continue;
    const open = bay.long - PIER, n = Math.floor(open / SET), off = side * s.half;
    for (let i = 0; i < n; i++) {
      const at = bay.at - side * (i - (n - 1) / 2) * (open / n), x = s.x0 + s.ux * at + s.uz * off, z = s.z0 + s.uz * at - s.ux * off;
      out.push({ kind: `${s.kind}-${(Math.floor(hash2(x, z) * 3) + i) % 3}`, x: x - cx, y: bay.y, z: z - cz, ry: turn + (side * Math.PI) / 2 });
    }
  }
  return out;
}
