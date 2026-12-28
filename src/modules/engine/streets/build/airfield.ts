/**
 * Paint and lamps of an airfield, after ICAO Annex 14, volume I. The lines come from `airfield.json` of a district
 * pack (world metres, x z); every tile draws the part that falls on it.
 */
import { groundIndex, TILE_SIZE } from '@kit/world/index.ts';
import { LAMP, MARK, type Mark } from './mark-kinds.ts';
import type { MarkWriter } from './marks.ts';
import { outline } from './paint.ts';
import type { Plan } from './plan.ts';

type P = readonly [number, number];

export interface Airfield {
  /** Both ends of a straight runway; `pavement` lies beyond a displaced `threshold`. */
  runways: ReadonlyArray<{ width: number; ends: ReadonlyArray<{ name: string; threshold: number[]; pavement: number[] }> }>;
  taxiways: ReadonlyArray<{ width: number; line: number[] }>;
  /** Lead-in lines of the parking positions. */
  stands: number[][];
  holds: number[][];
}

const found = import.meta.glob<Airfield>('/src/content/districts/*/airfield.json', { eager: true, import: 'default' });
export const AIRFIELDS: readonly Airfield[] = Object.values(found);

/** Metres between the joints of the concrete slabs on an apron. */
const SLAB = 7.5;
const APRON = groundIndex('apron'), PAVED = groundIndex('runway');

/** Seven segments of a designation digit: along (0 = near end, 1 = far end) and across (-1 = left), from and to. */
const SEGMENTS: Record<string, readonly number[]> = { A: [1, -1, 1, 1], B: [1, 1, 0.5, 1], C: [0.5, 1, 0, 1], D: [0, -1, 0, 1], E: [0.5, -1, 0, -1], F: [1, -1, 0.5, -1], G: [0.5, -1, 0.5, 1] };
const DIGITS = ['ABCDEF', 'BC', 'ABGED', 'ABGCD', 'FGBC', 'AFGCD', 'AFGECD', 'ABC', 'ABCDEFG', 'ABCDFG'];

const distance = (p: P, ax: number, az: number, bx: number, bz: number): number => {
  const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p[0] - ax - dx * t, p[1] - az - dz * t);
};

/** Keeps the part of a convex ring inside the tile. */
export function clipToTile(ring: number[]): number[] {
  let out = ring;
  for (const [axis, sign, limit] of [[0, -1, 0], [0, 1, TILE_SIZE], [1, -1, 0], [1, 1, TILE_SIZE]]) {
    const next: number[] = [];
    for (let i = 0, j = out.length - 2; i < out.length; j = i, i += 2) {
      const a = sign * (out[j + axis] - limit), b = sign * (out[i + axis] - limit);
      if (a <= 0 !== b <= 0) next.push(out[j] + ((out[i] - out[j]) * a) / (a - b), out[j + 1] + ((out[i + 1] - out[j + 1]) * a) / (a - b));
      if (b <= 0) next.push(out[i], out[i + 1]);
    }
    out = next;
    if (!out.length) break;
  }
  return out;
}

/** Flat pieces and lamps in tile coordinates; points come in as world coordinates. */
class Painter {
  readonly plan: Plan;
  readonly out: MarkWriter;

  constructor(plan: Plan, out: MarkWriter) {
    this.plan = plan;
    this.out = out;
  }

  /** Ring of world points, painted in the frame that starts at (cx, cz) and looks along (dx, dz). */
  area(ring: number[], cx: number, cz: number, dx: number, dz: number, kind: Mark, half: number, seed = 0.5): void {
    const { x, z } = this.plan.tile, local = clipToTile(ring.map((v, i) => v - (i % 2 ? z : x)));
    if (local.length >= 6) this.out.area(outline(local), cx - x, cz - z, dx, dz, { kind, half, seed, amount: 1 });
  }

  /** Band from a to b. */
  band(a: P, b: P, width: number, kind: Mark = MARK.solid, seed = 0.5): void {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 0.05) return;
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, w = width / 2 + 0.05, nx = -dz * w, nz = dx * w;
    this.area([a[0] + nx, a[1] + nz, b[0] + nx, b[1] + nz, b[0] - nx, b[1] - nz, a[0] - nx, a[1] - nz], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dx, dz, kind, width / 2, seed);
  }

  lamp(p: P, colour: number): void {
    const x = p[0] - this.plan.tile.x, z = p[1] - this.plan.tile.z;
    if (x >= 0 && x < TILE_SIZE && z >= 0 && z < TILE_SIZE) this.out.lamp(x, z, colour);
  }

  ground(p: P): number {
    return this.plan.at(p[0] - this.plan.tile.x, p[1] - this.plan.tile.z);
  }
}

/** True when the box of the points, widened by `margin`, meets the tile. */
function near(plan: Plan, points: readonly number[], margin: number): boolean {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < points.length; i += 2) x0 = Math.min(x0, points[i]), x1 = Math.max(x1, points[i]), z0 = Math.min(z0, points[i + 1]), z1 = Math.max(z1, points[i + 1]);
  const { x, z } = plan.tile;
  return x0 - margin < x + TILE_SIZE && x1 + margin > x && z0 - margin < z + TILE_SIZE && z1 + margin > z;
}

export function buildAirfield(plan: Plan, out: MarkWriter, fields: readonly Airfield[] = AIRFIELDS): void {
  const paint = new Painter(plan, out);
  for (const field of fields) {
    for (const r of field.runways) if (near(plan, r.ends.flatMap((e) => e.pavement), 70)) runway(paint, r);
    for (const t of field.taxiways) if (near(plan, t.line, 30)) taxiway(paint, t);
    for (const s of field.stands) if (near(plan, s, 10)) stand(paint, field, s);
    for (const h of field.holds) if (near(plan, h, 30)) hold(paint, field, h);
    if (near(plan, field.taxiways.flatMap((t) => t.line), 100)) apronEdges(paint);
  }
}

/** Yellow line along every edge of a concrete apron; the cuts at the border of the tile get none. */
function apronEdges(paint: Painter): void {
  const { surfaces: s, x, z } = paint.plan.tile;
  const onBorder = (a: number, b: number): boolean => Math.abs(a - b) < 0.1 && (a < 0.1 || a > TILE_SIZE - 0.1);
  for (let p = 0; p < s.count; p++) {
    if (s.ground[p] !== APRON) continue;
    for (let r = s.polyStart[p]; r < s.polyStart[p + 1]; r++) {
      const from = s.ringStart[r], n = s.ringStart[r + 1] - from;
      for (let i = 0; i < n; i++) {
        const a = (from + i) * 2, b = (from + ((i + 1) % n)) * 2, ax = s.xz[a], az = s.xz[a + 1], bx = s.xz[b], bz = s.xz[b + 1];
        if (!onBorder(ax, bx) && !onBorder(az, bz) && Math.hypot(bx - ax, bz - az) > 2) paint.band([x + ax, z + az], [x + bx, z + bz], 0.6, MARK.yellow);
      }
    }
  }
}

function runway(paint: Painter, { width, ends }: Airfield['runways'][number]): void {
  const half = width / 2;
  ends.forEach((end, k) => {
    const [tx, tz] = end.threshold, [ox, oz] = ends[1 - k].threshold, length = Math.hypot(ox - tx, oz - tz), ux = (ox - tx) / length, uz = (oz - tz) / length;
    const before = Math.hypot(end.pavement[0] - tx, end.pavement[1] - tz);
    /** `s` metres past the threshold, `t` metres to the right of the centre line. */
    const at = (s: number, t: number): P => [tx + ux * s - uz * t, tz + uz * s + ux * t];
    const bar = (s: number, long: number, t: number, wide: number, kind: Mark = MARK.solid, seed = 0.5): void => paint.band(at(s, t), at(s + long, t), wide, kind, seed);

    // Threshold: sixteen stripes on a 60 m runway, then the designation, read from the approach.
    for (let i = 0; i < 8; i++) for (const side of [-1, 1]) bar(6, 30, side * (2.7 + i * 3.6), 1.8);
    [...end.name].forEach((digit, i) => {
      const middle = (i - (end.name.length - 1) / 2) * 4.8;
      for (const segment of DIGITS[Number(digit)] ?? '') {
        const [a0, c0, a1, c1] = SEGMENTS[segment], p = at(48 + a0 * 9, middle + c0 * 1.3), q = at(48 + a1 * 9, middle + c1 * 1.3);
        paint.band(p, q, 0.8);
      }
    });
    // Aiming point and the groups of the touchdown zone.
    for (const side of [-1, 1]) {
      bar(400, 50, side * 14.5, 9);
      for (const [s, n] of [[150, 3], [300, 3], [600, 2], [750, 2], [900, 1]]) for (let i = 0; i < n; i++) bar(s, 22.5, side * (9.9 + i * 3.3), 1.8);
      bar(-before, before + length / 2, side * (half - 1.5), 0.9);
    }
    // Rubber left by the main wheels, thickest a little before the aiming point.
    for (let s = 110; s < 720; s += 34) {
      const strength = Math.max(0.15, 1 - Math.abs(s - 340) / 420);
      for (const side of [-1, 1]) bar(s, 50, side * 4.8, 9.6, MARK.rubber, strength);
    }
    // Displaced threshold: a bar across and arrows that lead up to it.
    if (before > 20) {
      paint.band(at(-0.9, 1.5 - half), at(-0.9, half - 1.5), 1.8);
      for (let s = -30; s > 16 - before; s -= 34) {
        bar(s - 16, 12, 0, 0.9);
        const tip = at(s, 0);
        paint.area([...at(s - 5, -2.2), ...tip, ...at(s - 5, 2.2)], tip[0], tip[1], ux, uz, MARK.solid, 5);
      }
    }
    for (let s = 75; s + 30 <= length / 2 + 15; s += 50) bar(s, 30, 0, 0.9);

    // Lamps: white edges, green threshold, red end of the pavement, approach angle lamps on the left.
    for (let s = 0; s <= length / 2; s += 60) for (const side of [-1, 1]) paint.lamp(at(s, side * (half + 1.5)), LAMP.white);
    for (let t = -half; t <= half; t += 4) {
      paint.lamp(at(-2.5, t), LAMP.green);
      paint.lamp(at(-before - 1.5, t), LAMP.red);
    }
    for (let i = 0; i < 4; i++) paint.lamp(at(400, -(half + 15 + i * 9)), i < 2 ? LAMP.white : LAMP.red);
  });
}

function taxiway(paint: Painter, { width, line }: Airfield['taxiways'][number]): void {
  let run = 0;
  for (let i = 0; i + 3 < line.length; i += 2) {
    const [ax, az, bx, bz] = line.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az);
    if (l < 0.1) continue;
    const dx = (bx - ax) / l, dz = (bz - az) / l;
    // A little past the node, so that curves show no gaps.
    paint.band([ax - dx * 0.1, az - dz * 0.1], [bx + dx * 0.1, bz + dz * 0.1], 0.4, MARK.yellow);
    for (run = run || 15; run < l; run += 30) for (const side of [-1, 1]) {
      const p: P = [ax + dx * run - dz * side * (width / 2 + 1), az + dz * run + dx * side * (width / 2 + 1)];
      // Blue edge lamps stop where another paved way joins.
      if (paint.ground(p) !== PAVED && paint.ground(p) !== APRON) paint.lamp(p, LAMP.blue);
    }
    run -= l;
  }
}

/** Distance from a point to the nearest taxiway. */
const toTaxiway = (field: Airfield, p: P): number => Math.min(...field.taxiways.flatMap((t) => Array.from({ length: t.line.length / 2 - 1 }, (_, i) => distance(p, t.line[i * 2], t.line[i * 2 + 1], t.line[i * 2 + 2], t.line[i * 2 + 3]))));

/** Yellow lead-in line with a stop bar at the end that lies away from the taxiways. */
function stand(paint: Painter, field: Airfield, line: number[]): void {
  const n = line.length;
  for (let i = 0; i + 3 < n; i += 2) paint.band([line[i], line[i + 1]], [line[i + 2], line[i + 3]], 0.4, MARK.yellow);
  const first: P = [line[0], line[1]], last: P = [line[n - 2], line[n - 1]], back = toTaxiway(field, first) > toTaxiway(field, last);
  const end = back ? first : last, prev: P = back ? [line[2], line[3]] : [line[n - 4], line[n - 3]], l = Math.hypot(end[0] - prev[0], end[1] - prev[1]) || 1;
  const nx = (-(end[1] - prev[1]) / l) * 3, nz = ((end[0] - prev[0]) / l) * 3;
  paint.band([end[0] + nx, end[1] + nz], [end[0] - nx, end[1] - nz], 0.5, MARK.yellow);
}

/** Holding position before a runway: two solid lines on the side of the taxiway, two broken ones towards the runway. */
function hold(paint: Painter, field: Airfield, at: number[]): void {
  const p: P = [at[0], at[1]];
  let best = 8, dx = 0, dz = 0, width = 23;
  for (const t of field.taxiways) for (let i = 0; i + 3 < t.line.length; i += 2) {
    const [ax, az, bx, bz] = t.line.slice(i, i + 4), d = distance(p, ax, az, bx, bz), l = Math.hypot(bx - ax, bz - az);
    if (d < best && l > 0.5) [best, dx, dz, width] = [d, (bx - ax) / l, (bz - az) / l, t.width];
  }
  if (!dx && !dz) return;
  const runways = (q: P): number => Math.min(...field.runways.map((r) => distance(q, r.ends[0].pavement[0], r.ends[0].pavement[1], r.ends[1].pavement[0], r.ends[1].pavement[1])));
  if (runways([p[0] + dx * 10, p[1] + dz * 10]) > runways([p[0] - dx * 10, p[1] - dz * 10])) [dx, dz] = [-dx, -dz];
  const across = (s: number, t0: number, t1: number): void => paint.band([p[0] + dx * s - dz * t0, p[1] + dz * s + dx * t0], [p[0] + dx * s - dz * t1, p[1] + dz * s + dx * t1], 0.4, MARK.yellow);
  for (const s of [-0.9, -0.3]) across(s, -width / 2, width / 2);
  for (const s of [0.3, 0.9]) for (let t = -width / 2; t < width / 2; t += 1.8) across(s, t, Math.min(t + 0.9, width / 2));
}

/** Joints between the slabs of an apron, square to the first runway. Fine detail: seen from near only. */
export function buildSlabJoints(plan: Plan, out: MarkWriter, fields: readonly Airfield[] = AIRFIELDS): void {
  const paint = new Painter(plan, out), { x, z } = plan.tile;
  for (const field of fields) {
    if (!near(plan, field.taxiways.flatMap((t) => t.line), 100)) continue;
    const [a, b] = field.runways[0].ends, l = Math.hypot(b.threshold[0] - a.threshold[0], b.threshold[1] - a.threshold[1]), ux = (b.threshold[0] - a.threshold[0]) / l, uz = (b.threshold[1] - a.threshold[1]) / l;
    for (const [dx, dz] of [[ux, uz], [-uz, ux]]) {
      const corners = [[0, 0], [TILE_SIZE, 0], [0, TILE_SIZE], [TILE_SIZE, TILE_SIZE]].map(([cx, cz]) => [(x + cx) * dx + (z + cz) * dz, (z + cz) * dx - (x + cx) * dz]);
      const along = corners.map((c) => c[0]), side = corners.map((c) => c[1]), from = Math.min(...along), to = Math.max(...along);
      for (let v = Math.ceil(Math.min(...side) / SLAB) * SLAB; v < Math.max(...side); v += SLAB) {
        const at = (u: number): P => [dx * u - dz * v, dz * u + dx * v];
        for (let u = from, start = NaN; u <= to + 3; u += 3) {
          const [px, pz] = at(u), on = u <= to && px >= x && px < x + TILE_SIZE && pz >= z && pz < z + TILE_SIZE && paint.ground([px, pz]) === APRON;
          if (on && Number.isNaN(start)) start = u;
          else if (!on && !Number.isNaN(start)) {
            paint.band(at(start - 1.5), at(u - 1.5), 0.14, MARK.slabJoint);
            start = NaN;
          }
        }
      }
    }
  }
}
