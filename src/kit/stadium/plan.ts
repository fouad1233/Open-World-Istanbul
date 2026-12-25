/**
 * The plan of a stadium bowl, pure numbers: rings of rounded rectangles round the pitch. A "station" is a point of the innermost ring
 * with its outward normal; a segment runs from one station to the next, counter-clockwise seen from above.
 */

/** Sides of the bowl in model space: north = -Z (main stand), east = +X. */
export type Side = 'north' | 'south' | 'east' | 'west';

export interface Station { cx: number; cz: number; nx: number; nz: number }
export interface Segment {
  a: Station;
  b: Station;
  side: Side;
  kind: 'seats' | 'aisle';
  corner: boolean;
  /** Running number of the seating block, for colour patterns. */
  block: number;
}
export interface Ring {
  /** Half sizes of the innermost ring and its corner radius. */
  hx: number;
  hz: number;
  r: number;
  segments: Segment[];
}
export interface Tier {
  /** Offset from the innermost ring to the first row, and the height of its floor. */
  d0: number;
  y0: number;
  rows: number;
  rise: number;
}

export const ROW_DEPTH = 0.8;
const SEAT_WIDTH = 0.5;
const SEAT_SHARE = 0.86;

/** Point of a station at offset `d` and height `y`. */
export function at(r: number, s: Station, d: number, y: number): [number, number, number] {
  return [s.cx + s.nx * (r + d), y, s.cz + s.nz * (r + d)];
}

/** Length of the ring at offset `d`. */
export function perimeter(ring: Pick<Ring, 'hx' | 'hz' | 'r'>, d: number): number {
  return 4 * (ring.hx - ring.r) + 4 * (ring.hz - ring.r) + 2 * Math.PI * (ring.r + d);
}

/** Cuts the bowl into segments. `blockLength` = wished width of a seating block; `cornerCuts` = blocks per corner. */
export function ringPlan(hx: number, hz: number, r: number, opts: { blockLength?: number; cornerCuts?: number; aisle?: number } = {}): Ring {
  const { blockLength = 11, cornerCuts = 3, aisle = 1.1 } = opts;
  const segments: Segment[] = [];
  let block = 0;
  const push = (a: Station, b: Station, side: Side, corner: boolean, kind: Segment['kind']): void => {
    segments.push({ a, b, side, corner, kind, block });
  };
  const sides: ReadonlyArray<[Side, number]> = [['east', 0], ['north', 1], ['west', 2], ['south', 3]];
  for (const [side, q] of sides) {
    const angle = (q * Math.PI) / 2;
    const nx = Math.round(Math.cos(angle)), nz = -Math.round(Math.sin(angle));
    // Straight part: from the corner before to the corner after.
    const half = nx !== 0 ? hz - r : hx - r;
    const tx = nz, tz = -nx;
    const mx = nx * (hx - r), mz = nz * (hz - r);
    const station = (s: number): Station => ({ cx: mx + tx * s, cz: mz + tz * s, nx, nz });
    const n = blockLength > 0 ? Math.max(1, Math.round((2 * half) / blockLength)) : 1;
    const len = (2 * half) / n, gap = blockLength > 0 ? Math.min(aisle, len * 0.2) : 0;
    for (let i = 0; i < n; i++, block++) {
      const s = -half + i * len;
      if (gap > 0) push(station(s), station(s + gap), side, false, 'aisle');
      push(station(s + gap), station(s + len), side, false, 'seats');
    }
    // Corner: the next quarter turn, half of it counted to each neighbour side.
    const next = sides[(q + 1) % 4]![0];
    const cx = Math.sign(nx + Math.round(Math.cos(angle + Math.PI / 2))) * (hx - r);
    const cz = Math.sign(nz - Math.round(Math.sin(angle + Math.PI / 2))) * (hz - r);
    const turn = (t: number): Station => ({ cx, cz, nx: Math.cos(angle + (t * Math.PI) / 2), nz: -Math.sin(angle + (t * Math.PI) / 2) });
    for (let i = 0; i < cornerCuts; i++, block++) {
      const owner = i < cornerCuts / 2 ? side : next;
      const g = blockLength > 0 ? 0.08 / cornerCuts : 0;
      if (g > 0) push(turn(i / cornerCuts), turn(i / cornerCuts + g), owner, true, 'aisle');
      push(turn(i / cornerCuts + g), turn((i + 1) / cornerCuts), owner, true, 'seats');
    }
  }
  return { hx, hz, r, segments };
}

const TIER_SHARES: ReadonlyArray<readonly number[]> = [[1], [0.55, 0.45], [0.45, 0.2, 0.35]];
const RISE = [0.4, 0.5, 0.58];

/** Tiers of a bowl with `rows` rows in all, each upper one hanging a little over the one below. */
export function tierPlan(rows: number, count: number): Tier[] {
  const shares = TIER_SHARES[Math.min(3, Math.max(1, Math.round(count))) - 1]!;
  const tiers: Tier[] = [];
  let d = 0, y = 1.4, left = rows;
  shares.forEach((share, i) => {
    const n = i === shares.length - 1 ? left : Math.round(rows * share);
    left -= n;
    const rise = RISE[i]!;
    tiers.push({ d0: d, y0: y, rows: n, rise });
    d += n * ROW_DEPTH - 1.4;
    y += n * rise + 3.4;
  });
  return tiers;
}

/** Seats of a bowl; an open share of the corners is not counted. */
export function seatsOf(ring: Pick<Ring, 'hx' | 'hz' | 'r'>, tiers: readonly Tier[]): number {
  let seats = 0;
  for (const t of tiers) for (let k = 0; k < t.rows; k++) seats += Math.floor((perimeter(ring, t.d0 + k * ROW_DEPTH) * SEAT_SHARE) / SEAT_WIDTH);
  return seats;
}

/** The smallest number of rows that holds `capacity` people. */
export function rowsFor(ring: Pick<Ring, 'hx' | 'hz' | 'r'>, capacity: number, tiers: number): number {
  for (let rows = 6; rows < 90; rows++) if (seatsOf(ring, tierPlan(rows, tiers)) >= capacity) return rows;
  return 90;
}

/** Back edge and top of the highest row. */
export function bowlEnd(tiers: readonly Tier[]): { d: number; y: number } {
  const t = tiers[tiers.length - 1]!;
  return { d: t.d0 + t.rows * ROW_DEPTH, y: t.y0 + t.rows * t.rise };
}
