/** A football stadium from a few numbers: bowl, roof, facade, pitch, scoreboards, gates and plaza. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { terraces, type BowlOptions, type SeatPattern } from './bowl.ts';
import { floodMast } from './draw.ts';
import { stadiumFacade, type FacadeKind } from './facades.ts';
import { adBoards, dugout, footballPitch, playersTunnel, scoreboard, type ScoreboardOptions } from './pitch.ts';
import { at, bowlEnd, ringPlan, ROW_DEPTH, rowsFor, seatsOf, tierPlan, type Ring, type Side, type Tier } from './plan.ts';
import { stadiumRoof, type RoofKind, type RoofSpec } from './roofs.ts';
import { stadiumPlaza } from './plaza.ts';

export interface StadiumSpec {
  /** Seats, about. */
  capacity: number;
  tiers?: 1 | 2 | 3;
  roof?: RoofKind;
  facade?: FacadeKind;
  /** Facade light at night, gates. */
  accent?: string;
  colours?: readonly [string, string];
  pattern?: SeatPattern;
  /** 0..1 share of places with a spectator; 0.6 is a good match day. */
  crowd?: number;
  sides?: Partial<Record<Side, number>>;
  openCorners?: boolean;
  /** Corner radius of the front row. */
  corner?: number;
  /** Name on the two long sides of the facade. */
  name?: string;
  board?: ScoreboardOptions;
  /** Paved forecourt with booths, flags and lamps this many metres wide; 0 = none. */
  plaza?: number;
}

export interface StadiumPlan {
  ring: Pick<Ring, 'hx' | 'hz' | 'r'>;
  tiers: Tier[];
  rows: number;
  seats: number;
  roof: RoofSpec;
  /** Outer size without the plaza: x, height, z. */
  size: [number, number, number];
}

const HX = 59.5, HZ = 40;

/** The numbers of a stadium without drawing it: use `size` to place it and to clear its plot. */
export function stadiumPlan(spec: StadiumSpec): StadiumPlan {
  const count = spec.tiers ?? (spec.capacity > 30000 ? 3 : spec.capacity > 12000 ? 2 : 1);
  const ring = { hx: HX, hz: HZ, r: spec.corner ?? 14 };
  const rows = rowsFor(ring, spec.capacity, count), tiers = tierPlan(rows, count), end = bowlEnd(tiers);
  const kind = spec.roof ?? 'ring';
  const wall = end.y + 3.5, dOut = end.d + 4;
  const roof: RoofSpec = { kind, dIn: Math.min(8, end.d * 0.25), dOut, yIn: end.y + (kind === 'truss' ? 4.2 : 5.5), yOut: wall, wall };
  const extra = kind === 'girder' ? 9 : kind === 'truss' ? 7 : kind === 'membrane' ? 7 : kind === 'ring' ? 2 : 0;
  return { ring, tiers, rows, seats: seatsOf(ring, tiers), roof, size: [2 * (HX + dOut), roof.yIn + extra, 2 * (HZ + dOut)] };
}

/** One gate at the middle of every corner. */
function gateSegments(ring: Ring): Set<number> {
  const out = new Set<number>(), corners: number[][] = [];
  ring.segments.forEach((s, i) => {
    if (!s.corner || s.kind !== 'seats') return;
    const last = corners[corners.length - 1];
    if (last && i - last[last.length - 1]! <= 2) last.push(i); else corners.push([i]);
  });
  for (const c of corners) out.add(c[Math.floor(c.length / 2)]!);
  return out;
}

/** Collision of the terraces: the front wall and one slope per tier, open where the gates lead through. */
function bowlCollision(b: ModelBuilderApi, ring: Ring, tiers: readonly Tier[], opts: BowlOptions): void {
  const positions: number[] = [], indices: number[] = [];
  const quad = (p: readonly Vec3[]): void => {
    const n = positions.length / 3;
    for (const v of p) positions.push(...v);
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const r = ring.r;
  tiers.forEach((t, ti) => ring.segments.forEach((s, i) => {
    if (ti > 0 && opts.openCorners && s.corner) return;
    const rows = ti === tiers.length - 1 ? Math.round(t.rows * (opts.sides?.[s.side] ?? 1)) : t.rows;
    const dEnd = t.d0 + rows * ROW_DEPTH, yEnd = t.y0 + rows * t.rise;
    let d = t.d0, y = t.y0;
    if (ti === 0 && opts.gates?.has(i)) {
      const k = Math.ceil((4 - t.y0) / t.rise);
      d += (k - 1) * ROW_DEPTH; y += k * t.rise;
      for (const st of [s.a, s.b]) quad([at(r, st, t.d0, 0), at(r, st, dEnd, 0), at(r, st, dEnd, 4), at(r, st, d, 4)]);
    } else quad([at(r, s.a, d, ti === 0 ? 0 : y - 3.4), at(r, s.a, d, y), at(r, s.b, d, y), at(r, s.b, d, ti === 0 ? 0 : y - 3.4)]);
    quad([at(r, s.a, d, y), at(r, s.a, dEnd, yEnd), at(r, s.b, dEnd, yEnd), at(r, s.b, d, y)]);
  }));
  b.collide({ shape: 'mesh', positions: Float32Array.from(positions), indices: Uint32Array.from(indices) });
}

/** Whole football stadium centred on the pitch, main stand and name towards -Z, goals at both x ends. */
export function stadium(b: ModelBuilderApi, spec: StadiumSpec): void {
  const plan = stadiumPlan(spec), { tiers, roof } = plan;
  const ring = ringPlan(plan.ring.hx, plan.ring.hz, plan.ring.r, b.lod === 0 ? {} : b.lod === 1 ? { blockLength: 24, cornerCuts: 3 } : { blockLength: 0, cornerCuts: 2 });
  const colours = spec.colours ?? ['#b3202c', '#e8b92e'];
  const gates = b.lod < 2 ? gateSegments(ring) : new Set<number>();
  const bowl: BowlOptions = { colours, pattern: spec.pattern, crowd: spec.crowd, sides: spec.sides, openCorners: spec.openCorners, gates, back: roof.dOut - 2.6 };

  // Floor inside the bowl, then the pitch on it.
  b.mat('concrete', '#8d9288');
  b.polygon(ring.segments.map((s) => at(ring.r, s.a, 0.2, 0.01)));
  footballPitch(b);
  terraces(b, ring, tiers, bowl);
  if (b.lod < 2) bowlCollision(b, ring, tiers, bowl);
  stadiumRoof(b, ring, roof);
  stadiumFacade(b, ring, roof.dOut - 1.5, roof.wall, { kind: spec.facade, accent: spec.accent ?? colours[0], gates, name: spec.name });
  if (roof.kind === 'none') {
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      b.at({ x: sx * (ring.hx + roof.dOut * 0.7), z: sz * (ring.hz + roof.dOut * 0.7), ry: Math.atan2(sx, sz) }, () => floodMast(b, { h: roof.wall + 14, lamps: [7, 5], intensity: 1400, range: 190 }));
    }
  }
  if (b.lod === 2) return;

  // Screens over both ends, turned to the pitch.
  const t = tiers[tiers.length - 1]!;
  for (const s of [-1, 1]) {
    b.at({ x: s * (ring.hx + roof.dIn + 1), y: Math.max(t.y0 + 2, roof.yIn - 8.5), ry: (s * Math.PI) / 2 }, () => scoreboard(b, spec.board));
  }
  adBoards(b, 42, -37.5, -42, -37.5, { from: 3 });
  adBoards(b, -44, 37.5, 44, 37.5);
  for (const s of [-1, 1]) adBoards(b, s * 57, s * 30, s * 57, s * 7, { from: s + 5 });
  for (const s of [-1, 1]) b.at({ x: s * 9, z: -37.9, ry: Math.PI }, () => dugout(b, { colour: s > 0 ? colours[0] : '#34495e', id: s > 0 ? 'bench.home' : 'bench.away' }));
  b.at({ z: -37.5 }, () => playersTunnel(b, { length: 5, colour: colours[0] }));
  b.anchor('gate.main', [0, 0, -(ring.hz + roof.dOut + 4)]);
  b.anchor('tunnel', [0, 0, -36]);
  if (spec.plaza) stadiumPlaza(b, { w: 2 * (ring.hx + roof.dOut - 1.5), d: 2 * (ring.hz + roof.dOut - 1.5), apron: spec.plaza, accent: colours[0] });
}

/** The three big grounds of the city, from numbers: capacity, shape, roof, facade, colours. */
export const STADIUMS = {
  /** Beşiktaş, by the Dolmabahçe palace: black and white, tall stone colonnade, white cable roof. */
  dolmabahce: { capacity: 42600, tiers: 2, roof: 'ring', facade: 'colonnade', accent: '#ffe2b0', colours: ['#17181b', '#e9e9e6'], pattern: 'blocks', sides: { east: 0.6 }, name: 'DOLMABAHÇE STADI', corner: 18 },
  /** Kadıköy: yellow and navy, four steep stands under trussed roofs. */
  kadikoy: { capacity: 47800, tiers: 2, roof: 'truss', facade: 'frame', accent: '#f4c71d', colours: ['#14285c', '#f4c71d'], pattern: 'stripes', name: 'KADIKÖY STADI', corner: 7 },
  /** Seyrantepe: red and yellow, three tiers, giant girders over a lit skin. */
  seyrantepe: { capacity: 52200, tiers: 3, roof: 'girder', facade: 'skin', accent: '#ff3a24', colours: ['#a8101c', '#f2b318'], pattern: 'blocks', name: 'SEYRANTEPE STADI', corner: 24 },
} satisfies Record<string, StadiumSpec>;
