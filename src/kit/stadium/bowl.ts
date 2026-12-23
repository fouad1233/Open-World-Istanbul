/** The terraces of a stadium: concrete steps, rows of seats in the club's colours, spectators, box windows between the tiers. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { at, ROW_DEPTH, type Ring, type Segment, type Side, type Tier } from './plan.ts';

export type SeatPattern = 'blocks' | 'stripes' | 'bands' | 'checker' | 'plain';

export interface BowlOptions {
  /** Seat colours: main and second. */
  colours?: readonly [string, string];
  pattern?: SeatPattern;
  /** 0..1 share of places with a spectator (near view only). */
  crowd?: number;
  /** Share of the top tier's rows per side, 0..1: a lower end. */
  sides?: Partial<Record<Side, number>>;
  /** Upper tiers stop before the corners. */
  openCorners?: boolean;
  /** Offset of the outer wall: the top walkway reaches to it. */
  back?: number;
  /** Segment numbers where a passage leads through the lower tier to the pitch. */
  gates?: ReadonlySet<number>;
}

const PASSAGE = 4;

/** Which of the two colours a seat place has. */
function seatColour(pattern: SeatPattern, seg: Segment, row: number, rows: number): 0 | 1 {
  if (pattern === 'plain') return 0;
  if (pattern === 'stripes') return seg.block % 2 ? 1 : 0;
  if (pattern === 'bands') return row >= rows * 0.4 && row < rows * 0.65 ? 1 : 0;
  if (pattern === 'checker') return (seg.block + Math.floor(row / 5)) % 2 ? 1 : 0;
  // 'blocks': mostly the main colour, a chevron of the second in every third block.
  return seg.block % 3 === 1 && row > Math.abs((seg.block % 5) - 2) * 2 + 2 && row < rows - 3 ? 1 : 0;
}

/** Profile strip over one segment: the face looks out of the solid when `p` to `q` runs outwards or up. */
export function face(b: ModelBuilderApi, r: number, s: Segment, d0: number, y0: number, d1: number, y1: number): void {
  b.quad(at(r, s.a, d0, y0), at(r, s.a, d1, y1), at(r, s.b, d1, y1), at(r, s.b, d0, y0));
}

/** Rows of the top tier on a segment, after the per-side shares. */
function rowsOn(t: Tier, top: boolean, s: Segment, opts: BowlOptions): number {
  return top ? Math.max(3, Math.round(t.rows * (opts.sides?.[s.side] ?? 1))) : t.rows;
}

/** Draws all tiers of the bowl, front rows towards the pitch. */
export function terraces(b: ModelBuilderApi, ring: Ring, tiers: readonly Tier[], opts: BowlOptions = {}): void {
  const { colours = ['#b3202c', '#e8b92e'], pattern = 'blocks' } = opts;
  const r = ring.r;
  tiers.forEach((tier, ti) => {
    const top = ti === tiers.length - 1;
    ring.segments.forEach((s, i) => {
      if (ti > 0 && opts.openCorners && s.corner) return;
      const rows = rowsOn(tier, top, s, opts);
      const gate = ti === 0 && (opts.gates?.has(i) ?? false);
      const front = tier.d0, base = ti === 0 ? 0 : tier.y0 - 3.4;
      const dEnd = tier.d0 + rows * ROW_DEPTH, yEnd = tier.y0 + rows * tier.rise;
      // Front parapet, and between two tiers the glazed boxes.
      if (ti === 0) {
        if (!gate) { b.mat('concrete', '#c9c6bd'); face(b, r, s, front, 0, front, tier.y0); }
      } else {
        b.mat('concrete', '#d8d5cc'); face(b, r, s, front, tier.y0 - 0.9, front, tier.y0 + 0.2);
        b.mat('glass-lit'); face(b, r, s, front + 1.3, base + 0.4, front + 1.3, tier.y0 - 0.9);
        b.mat('concrete-dark'); face(b, r, s, front + 1.3, tier.y0 - 0.9, front, tier.y0 - 0.9);
      }
      if (b.lod > 0) {
        b.mat('plastic', colours[seatColour(pattern, s, Math.floor(rows / 2), rows)]);
        face(b, r, s, front, tier.y0, dEnd, yEnd);
      } else {
        for (let k = 0; k < rows; k++) {
          const d = tier.d0 + k * ROW_DEPTH, y = tier.y0 + k * tier.rise, h = y + tier.rise;
          if (gate && h <= PASSAGE) continue;
          b.mat('concrete', s.kind === 'aisle' ? '#d9d6cc' : '#9d9a92');
          face(b, r, s, d, gate && y < PASSAGE ? PASSAGE : y, d, h);
          face(b, r, s, d, h, d + ROW_DEPTH, h);
          if (s.kind !== 'seats') continue;
          b.mat('plastic', colours[seatColour(pattern, s, k, rows)]);
          face(b, r, s, d + 0.42, h, d + 0.5, h + 0.42);
          face(b, r, s, d + 0.5, h + 0.42, d + 0.72, h + 0.42);
        }
      }
      // Walkway behind the last row and the sloping underside of the upper tiers.
      b.mat('concrete', '#a8a59c'); face(b, r, s, dEnd, yEnd, top ? Math.max(dEnd + 2, opts.back ?? 0) : dEnd + 2, yEnd);
      // Where the next block is higher or lower, close the step between them.
      const next = ring.segments[(i + 1) % ring.segments.length]!, other = rowsOn(tier, top, next, opts);
      if (other !== rows && b.lod < 2) {
        const oEnd = tier.d0 + other * ROW_DEPTH, oy = tier.y0 + other * tier.rise;
        const q: [Vec3, Vec3, Vec3] = [at(r, s.b, front, tier.y0), at(r, s.b, dEnd, yEnd), at(r, s.b, oEnd, oy)];
        b.mat('concrete-dark').tri(q[0], q[1], q[2]).tri(q[0], q[2], q[1]);
      }
      if (ti > 0) { b.mat('concrete-dark'); face(b, r, s, dEnd + 1.4, yEnd - 1.6, front, tier.y0 - 0.9); }
      if (gate) passage(b, ring, s, tier);
    });
  });
  if (b.detail && (opts.crowd ?? 0) > 0) spectators(b, ring, tiers, opts);
}

/** Side walls, ceiling and floor of a way through the lower tier. */
function passage(b: ModelBuilderApi, ring: Ring, s: Segment, t: Tier): void {
  const r = ring.r, rows = Math.ceil((PASSAGE - t.y0) / t.rise), d = t.d0 + rows * ROW_DEPTH;
  const depth = t.d0 + t.rows * ROW_DEPTH;
  b.mat('concrete-dark');
  face(b, r, s, depth, PASSAGE - 0.05, d - ROW_DEPTH, PASSAGE - 0.05);
  for (const [station, flip] of [[s.a, false], [s.b, true]] as const) {
    const q: Vec3[] = [at(r, station, t.d0, 0), at(r, station, depth, 0), at(r, station, depth, PASSAGE), at(r, station, d - ROW_DEPTH, PASSAGE)];
    if (flip) q.reverse();
    b.polygon(q);
  }
}

/** A few people in coloured shirts per place of the rows, as instanced flat figures. */
function spectators(b: ModelBuilderApi, ring: Ring, tiers: readonly Tier[], opts: BowlOptions): void {
  const share = opts.crowd ?? 0, colours = opts.colours ?? ['#b3202c', '#e8b92e'];
  const shirts = [colours[0], colours[1], '#2b2d33', '#d9d9d4', colours[0]];
  const groups: Array<Array<{ x: number; y: number; z: number; ry: number }>> = shirts.map(() => []);
  tiers.forEach((t, ti) => {
    ring.segments.forEach((s, i) => {
      if (s.kind !== 'seats' || (ti > 0 && opts.openCorners && s.corner) || (ti === 0 && opts.gates?.has(i))) return;
      const rows = rowsOn(t, ti === tiers.length - 1, s, opts);
      for (let k = 0; k < rows; k++) {
        const d = t.d0 + k * ROW_DEPTH + 0.3, y = t.y0 + (k + 1) * t.rise;
        const p = at(ring.r, s.a, d, y), q = at(ring.r, s.b, d, y);
        const len = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.floor(len / 1.8);
        for (let j = 0; j < n; j++) {
          if (b.random() > share) continue;
          const u = (j + 0.5) / n;
          const x = p[0] + (q[0] - p[0]) * u, z = p[2] + (q[2] - p[2]) * u;
          groups[Math.floor(b.random() * shirts.length)]!.push({ x, y, z, ry: Math.atan2(s.a.nx + s.b.nx, s.a.nz + s.b.nz) });
        }
      }
    });
  });
  groups.forEach((places, g) => {
    if (!places.length) return;
    b.instances(places, (c) => {
      for (let j = 0; j < 3; j++) {
        const x = (j - 1) * 0.55, h = 0.62 + ((g + j) % 3) * 0.07;
        c.mat('fabric', shirts[(g + j) % 4 === 0 ? (g + 1) % shirts.length : g]!);
        c.quad([x + 0.19, 0.25, 0], [x - 0.19, 0.25, 0], [x - 0.19, h + 0.25, 0], [x + 0.19, h + 0.25, 0]);
        c.mat('skin', ['#d9a27e', '#b98563', '#e8bb95'][(g + j) % 3]);
        c.quad([x + 0.11, h + 0.27, 0], [x - 0.11, h + 0.27, 0], [x - 0.11, h + 0.52, 0], [x + 0.11, h + 0.52, 0]);
      }
    });
  });
}
