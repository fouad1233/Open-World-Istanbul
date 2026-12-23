/** Fuselages: one smooth surface from nose to tail, with panes, doors and painted zones that follow it exactly. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { clamp, curve, rounded, type Curve, type CurvePoint } from '../vehicle/curve.ts';
import { signedArea } from '../model/geometry2d.ts';
import { clipHalf, cutRegion, slice } from '../vehicle/region.ts';
import { bead, gridStep, holeEdge, normalAt, seam, skin, type SkinOptions, type Surface } from '../vehicle/surface.ts';
import { dip, type Paint } from '../boat/paint.ts';
import { across, hinged, onSide, type Side } from './frame.ts';

/** A constant or a line drawn from nose to tail, `[z, value]`. */
export type Line = number | readonly CurvePoint[];

const asCurve = (v: Line): Curve => curve(typeof v === 'number' ? [[0, v]] : v);

/** Lines of a fuselage. The nose looks to -z. */
export interface BodySpec {
  /** Upper and lower edge seen from the side. The ends of `top` are the ends of the body. */
  top: readonly CurvePoint[];
  bottom: readonly CurvePoint[];
  /** Half of the width seen from above. */
  half: readonly CurvePoint[];
  /** Height of the widest line, 0 = bottom, 1 = top. Default 0.5. */
  waist?: Line;
  /** Form of the upper and lower half: 2 = ellipse, 4 = box with round corners. Default 2. */
  upper?: Line;
  lower?: Line;
  /** How much narrower the roof is than the waist, 0..1. */
  lean?: Line;
  /** The last metres before each end close like an egg. */
  noseCap?: number;
  tailCap?: number;
}

/** A corner seen from the side `[z, y]`, or on the back or belly by its distance from the middle: `[z, x, 'top']`. */
export type SidePoint = readonly [z: number, at: number, where?: 'top' | 'bottom'];

/** Smooth surface of a fuselage. `u` = z, `v` = way round the right side in metres, from the middle of the belly to the middle of the back. */
export class Body implements Surface {
  readonly from: number;
  readonly to: number;
  readonly range: { readonly u: Vec2; readonly v: Vec2 };
  readonly creases: Surface['creases'];
  /** `v` of the middle of the back; the belly is at minus this. */
  readonly crown: number;
  readonly #top: Curve;
  readonly #bottom: Curve;
  readonly #half: Curve;
  readonly #waist: Curve;
  readonly #upper: Curve;
  readonly #lower: Curve;
  readonly #lean: Curve;
  readonly #caps: Vec2;
  readonly #radius: number;
  readonly #lines = new Map<number, { u: readonly number[]; v: readonly number[] }>();

  constructor(spec: BodySpec) {
    this.#top = asCurve(spec.top);
    this.#bottom = asCurve(spec.bottom);
    this.#half = asCurve(spec.half);
    this.#waist = asCurve(spec.waist ?? 0.5);
    this.#upper = asCurve(spec.upper ?? 2);
    this.#lower = asCurve(spec.lower ?? 2);
    this.#lean = asCurve(spec.lean ?? 0);
    this.#caps = [spec.noseCap ?? 0, spec.tailCap ?? 0];
    this.from = this.#top.from;
    this.to = this.#top.to;
    this.#radius = Math.max(...spec.half.map((p) => p[1]));
    this.crown = (Math.PI / 2) * this.#radius;
    this.range = { u: [this.from, this.to], v: [-this.crown - 0.2, this.crown + 0.2] };
    this.creases = { u: [...new Set([...this.#top.corners, ...this.#bottom.corners, ...this.#half.corners])].sort((a, b) => a - b), v: [] };
  }

  /** Section at z: middle height, heights above and below it, half width, forms. */
  section(z: number): { mid: number; up: number; down: number; half: number; upper: number; lower: number; lean: number } {
    const round = (d: number, l: number): number => (l <= 0 || d >= l ? 1 : Math.sqrt(Math.max(0, 1 - (1 - d / l) ** 2)));
    const k = Math.max(1e-3, round(z - this.from, this.#caps[0]) * round(this.to - z, this.#caps[1]));
    const t = this.#top(z), b = this.#bottom(z), mid = b + (t - b) * this.#waist(z);
    return { mid, up: Math.max(1e-4, (t - mid) * k), down: Math.max(1e-4, (mid - b) * k), half: Math.max(1e-4, this.#half(z) * k), upper: this.#upper(z), lower: this.#lower(z), lean: this.#lean(z) };
  }

  at(u: number, v: number): Vec3 {
    const s = this.section(u), a = v / this.#radius, c = Math.cos(a), q = Math.sin(a), n = q > 0 ? s.upper : s.lower;
    const r = (Math.abs(c) ** n + Math.abs(q) ** n) ** (-1 / n), h = q * r;
    return [s.half * c * r * (h > 0 ? 1 - s.lean * h * h : 1), s.mid + h * (h > 0 ? s.up : s.down), u];
  }

  /** Way round the side at a height; `[z, x, 'top']` finds the point on the back that far from the middle. */
  v([z, at, where]: SidePoint): number {
    const s = this.section(z);
    if (where) {
      const n = where === 'top' ? s.upper : s.lower, sign = where === 'top' ? 1 : -1;
      let x = clamp(at / s.half, 0, 0.9999), h = 1;
      // The roof is narrower than the waist; two rounds are close enough.
      for (let i = 0; i < 4; i++) {
        h = (1 - Math.min(1, x) ** n) ** (1 / n);
        x = clamp(at / (s.half * (sign > 0 ? 1 - s.lean * h * h : 1)), 0, 0.9999);
      }
      return sign * Math.atan2(h, x) * this.#radius;
    }
    const n = at > s.mid ? s.upper : s.lower, h = clamp((at - s.mid) / (at > s.mid ? s.up : s.down), -1, 1);
    return Math.atan2(h, (1 - Math.abs(h) ** n) ** (1 / n)) * this.#radius;
  }

  /** Outside of the right flank at this place. */
  side(z: number, y: number): Vec3 {
    return this.at(z, this.v([z, y]));
  }

  top(z: number): number {
    return this.at(z, this.crown)[1];
  }

  bottom(z: number): number {
    return this.at(z, -this.crown)[1];
  }

  /** Outline in surface coordinates. Edges follow straight lines of the side view; `corner` rounds them. */
  outline(points: readonly SidePoint[], corner = 0, step = 0.12): Vec2[] {
    const flat: Vec2[] = [];
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length]!, n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / step));
      const straight = p[2] !== q[2];
      for (let k = 0; k < (straight ? 1 : n); k++) {
        const t = k / n, at: SidePoint = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2]];
        flat.push([at[0], this.v(at)]);
      }
    });
    if (!corner) return flat;
    // Round only the drawn corners, not the points put between them.
    const sharp = flat.map((q, i) => {
      const a = flat[(i + flat.length - 1) % flat.length]!, c = flat[(i + 1) % flat.length]!;
      const turn = Math.abs(Math.atan2((q[0] - a[0]) * (c[1] - q[1]) - (q[1] - a[1]) * (c[0] - q[0]), (q[0] - a[0]) * (c[0] - q[0]) + (q[1] - a[1]) * (c[1] - q[1])));
      return turn > 0.3 && Math.abs(q[1]) < this.crown - 1e-3 ? corner : 0;
    });
    return rounded(flat, sharp, { steps: 3 });
  }

  /** Whole right half between two places. */
  whole(from = this.from, to = this.to): Vec2[] {
    return [[from, -this.crown], [to, -this.crown], [to, this.crown], [from, this.crown]];
  }

  lines(step: number): { u: readonly number[]; v: readonly number[] } {
    let l = this.#lines.get(step);
    if (!l) this.#lines.set(step, (l = this.#grid(step)));
    return l;
  }

  #grid(step: number): { u: number[]; v: number[] } {
    const slack = step * (step > 0.6 ? 0.12 : 0.05);
    const split = (f: (t: number) => readonly number[], a: number, b: number, longest: number, depth = 0): number[] => {
      const m = (a + b) / 2, [p, q, r] = [f(a), f(m), f(b)];
      const off = Math.hypot(...q.map((x, i) => x - (p[i]! + r[i]!) / 2));
      if ((off < slack && b - a <= longest) || depth > 7) return [b];
      return [...split(f, a, m, longest, depth + 1), ...split(f, m, b, longest, depth + 1)];
    };
    const u = [this.from], marks = [...this.creases.u, this.to];
    for (const z of marks) u.push(...split((t) => {
      const s = this.section(t);
      return [s.mid + s.up, s.mid - s.down, s.half];
    }, u[u.length - 1]!, z, Math.max(step * 5, (this.to - this.from) / (step > 0.6 ? 7 : 24))));
    // The fullest section decides how the way round is divided.
    let widest = this.from;
    for (const z of u) if (this.#half(z) + (this.#top(z) - this.#bottom(z)) / 2 > this.#half(widest) + (this.#top(widest) - this.#bottom(widest)) / 2) widest = z;
    const round = (a: number): readonly number[] => this.at(widest, a);
    const v = [-this.crown];
    for (const a of [-this.crown / 2, 0, this.crown / 2, this.crown]) v.push(...split(round, v[v.length - 1]!, a, Infinity));
    return { u, v };
  }
}

export interface Pane {
  outline: readonly SidePoint[];
  /** Radius of the corners. */
  corner?: number;
  glass?: string;
  /** Paint and width of the frame; `width: 0` = none. */
  frame?: Paint;
  width?: number;
  /** Which sides have it. Default both. */
  side?: Side;
  /** Name of the door it belongs to. */
  door?: string;
}

export interface BodyDoor {
  /** Node name without the side: `door` becomes `door.r` and `door.l`; with `side` the name is used as it is. */
  name: string;
  outline: readonly SidePoint[];
  corner?: number;
  side?: Side;
  /** Door handle on the outside. */
  handle?: SidePoint;
  /** Draws what is painted on the door and moves with it, in the coordinates of the aircraft. */
  sign?: (b: ModelBuilderApi, side: Side) => void;
}

export interface Zone {
  outline: readonly SidePoint[];
  paint: Paint;
  corner?: number;
  side?: Side;
  /** Large enough to be seen from kilometres away: stays at level 2. */
  broad?: boolean;
}

export interface BodyLook {
  paint: Paint;
  panes?: readonly Pane[];
  doors?: readonly BodyDoor[];
  /** Painted fields: stripes, anti-glare panel, colour of the tail. Later ones lie on top. */
  zones?: readonly Zone[];
  /** Inner skin between two places. */
  lining?: { from: number; to: number; paint: Paint; depth?: number };
  /** Lines between metal sheets at these places. */
  seams?: readonly number[];
  /** Openings without glass, for wheel bays and cargo doors. */
  holes?: ReadonlyArray<{ outline: readonly SidePoint[]; corner?: number; side?: Side }>;
  /** Grid size near by; larger bodies need less. Default 0.1. */
  step?: number;
}

/** Grid size per level: airliners have a wider one than trainers, but the same steps towards the horizon. */
export const gridOf = (b: ModelBuilderApi, near: number): number => (b.lod === 0 ? near : b.lod === 1 ? Math.max(0.3, near * 2.5) : Math.max(0.62, near * 6));

/** Thickness of paint that lies on other paint; grows with the distance so that the two never flicker. */
export const coat = (b: ModelBuilderApi, near = 0.003): number => (b.lod === 0 ? near : b.lod === 1 ? near * 4 : near * 10);

/** Skin of a fuselage with everything that is cut into it or painted on it. Doors become nodes near by. */
export function fuselage(b: ModelBuilderApi, body: Body, look: BodyLook): void {
  const step = gridOf(b, look.step ?? 0.1), near = b.detail, near2 = look.step ?? 0.1;
  const fine = b.lod === 0 ? Math.max(0.2, near2) : b.lod === 1 ? 0.6 : 1.5;
  for (const side of [1, -1] as const) {
    const mine = <T extends { side?: Side }>(list: readonly T[] | undefined): readonly T[] => (list ?? []).filter((x) => !x.side || x.side === side);
    const panes = mine(look.panes).map((p) => ({ ...p, line: body.outline(p.outline, b.lod === 2 ? 0 : (p.corner ?? 0.06), fine) })).filter((p) => b.lod < 2 || Math.abs(signedArea(p.line)) > 0.3);
    const doors = near ? mine(look.doors).map((d) => ({ ...d, id: d.side ? d.name : `${d.name}.${side > 0 ? 'r' : 'l'}`, line: body.outline(d.outline, d.corner ?? 0.05, fine) })) : [];
    const holes = near ? mine(look.holes).map((h) => body.outline(h.outline, h.corner ?? 0.02, fine)) : [];
    // From the horizon only broad fields of colour count.
    const zones = mine(look.zones).filter((z) => b.lod < 2 || z.broad).map((z) => ({ paint: z.paint, line: body.outline(z.outline, z.corner ?? 0, fine) }));
    const inDoor = (p: Pane): boolean => doors.some((d) => d.name === p.door);
    const fixed = panes.filter((p) => !inDoor(p)), whole = body.whole();
    const cuts = near ? [...fixed.map((p) => p.line), ...doors.map((d) => d.line), ...holes] : [];
    const drawZones = (c: ModelBuilderApi, inside: (line: Vec2[]) => Vec2[][]): void => {
      zones.forEach((z, i) => {
        dip(c, z.paint);
        for (const part of inside(z.line)) skin(c, body, part, { step, offset: coat(c) * (1 + i * 0.4) });
      });
    };
    onSide(b, side, (c) => {
      panel(dip(c, look.paint), body, whole, cuts, { step });
      drawZones(c, (line) => minus(line, cuts));
      for (const p of fixed) pane(c, body, p, step);
      if (!near) return;
      dip(c, look.paint);
      for (const h of [...doors.map((d) => d.line), ...holes]) {
        const { line, open } = rim(body, h);
        holeEdge(c, body, line, 0.03, { seal: 0.012, closed: !open, partOfLoop: true });
      }
      for (const z of look.seams ?? []) seam(c, body, [[z, -body.crown], [z, body.crown]], { width: 0.004 });
      if (look.lining) {
        const { from, to, paint, depth = 0.03 } = look.lining;
        dip(c, paint).ao(0.8);
        const room = cuts.map((l) => clipHalf(clipHalf(l, 0, from, true), 0, to, false)).filter((l) => l.length > 2);
        panel(c, body, body.whole(from, to), room, { step: step * 1.6, inside: true, offset: -depth });
      }
    });
    for (const d of doors) {
      const z = Math.min(...d.line.map((q) => q[0])), mids = d.line.filter((q) => q[0] < z + 0.05).map((q) => body.at(q[0], q[1]));
      const pivot = across(side, [Math.max(...mids.map((q) => q[0])), mids[0]![1], z]);
      hinged(b, d.id, pivot, 'y', [0, 1, 0], (n) => {
        d.sign?.(n, side);
        onSide(n, side, (c) => {
          const own = panes.filter((p) => p.door === d.name), glass = own.map((p) => p.line);
          panel(dip(c, look.paint), body, d.line, glass, { step });
          drawZones(c, (line) => both(line, d.line).flatMap((l) => minus(l, glass)));
          for (const p of own) pane(c, body, p, step);
          dip(c, look.paint);
          bead(c, body, d.line, [[0, -0.03], [0, 0]]);
          dip(c, look.lining?.paint ?? 'plastic#3a3d41').ao(0.8);
          panel(c, body, d.line, glass, { step: step * 1.6, inside: true, offset: -0.03 });
          if (d.handle) {
            const at = body.v(d.handle), p = body.at(d.handle[0], at);
            c.mat('chrome').box(0.02, 0.025, 0.11, { x: p[0] + 0.008, y: p[1], z: d.handle[0] });
          }
        });
      });
    }
  }
}

/** Skin of an outline without its openings. Hairline bridges between many openings can cost a triangle; then the piece is laid in strips instead. */
function panel(b: ModelBuilderApi, body: Body, outline: readonly Vec2[], cuts: readonly Vec2[][], opts: SkinOptions): void {
  const region = cutRegion(outline, cuts), grid = body.lines(gridStep(b, opts.step));
  let area = 0;
  slice(region, grid.u, grid.v, (p, tri) => {
    for (let i = 0; i < tri.length; i += 3) area += Math.abs(signedArea([p[tri[i]!]!, p[tri[i + 1]!]!, p[tri[i + 2]!]!]));
  });
  const whole = Math.abs(area - Math.abs(signedArea(region))) < 2e-4;
  for (const part of whole ? [region] : minus([...outline], [...cuts])) skin(b, body, part, opts);
}

/** Solid look of a pane from afar, where nobody can see into the cabin. */
export const FAR_GLASS: Paint = 'plastic#26323b';

function pane(b: ModelBuilderApi, body: Body, p: Pane & { line: Vec2[] }, step: number): void {
  if (!b.detail) {
    skin(dip(b, FAR_GLASS), body, p.line, { step, offset: coat(b, 0.005) });
    return;
  }
  skin(dip(b, p.glass ?? 'glass'), body, p.line, { step: step * 1.3, offset: -0.006 });
  const w = p.width ?? 0.022;
  if (!w) return;
  dip(b, p.frame ?? 'plastic#22262a');
  const { line, open } = rim(body, p.line);
  bead(b, body, line, [[-w * 0.5, 0], [-w * 0.35, 0.005], [w * 0.5, 0.004], [w * 0.4, -0.03], [-w * 0.6, -0.034]], { closed: !open, partOfLoop: true });
}

/** Way round an opening. The edge along the middle of the back is no edge: there the way starts and ends. */
function rim(body: Body, loop: Vec2[]): { line: Vec2[]; open: boolean } {
  const mid = (q: Vec2 | undefined): boolean => q !== undefined && Math.abs(q[1]) > body.crown - 2e-3, n = loop.length;
  const start = loop.findIndex((q, i) => mid(q) && !mid(loop[(i + 1) % n])), open = start >= 0;
  const line = open ? [...loop.slice(start), ...loop.slice(0, start)] : loop;
  while (open && line.length > 2 && mid(line[line.length - 2])) line.pop();
  return { line, open };
}

/** Belt of paint between two lines along the body, from `z0` to `z1`. */
export function belt(from: ReadonlyArray<readonly [z: number, y: number]>, to: ReadonlyArray<readonly [z: number, y: number]>, paint: Paint, side?: Side): Zone {
  return { outline: [...from, ...[...to].reverse()], paint, ...(side ? { side } : {}) };
}

/** Everything of the body between two places, for a coloured nose or tail. `slant` moves the upper end of the front edge back. */
export function ringZone(body: Body, from: number, to: number, paint: Paint, slant = 0): Zone {
  const n = 6, edge = (z: number, lean: number): SidePoint[] => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, at = z + lean * t, s = body.section(at);
    return i === 0 ? [at, 0, 'bottom'] : i === n ? [at, 0, 'top'] : [at, s.mid - s.down + (s.up + s.down) * t];
  });
  return { outline: [...edge(from, slant), ...edge(to, 0).reverse()], paint, broad: true };
}

const bounds = (l: readonly Vec2[]): readonly [number, number, number, number] => [Math.min(...l.map((q) => q[0])), Math.max(...l.map((q) => q[0])), Math.min(...l.map((q) => q[1])), Math.max(...l.map((q) => q[1]))];

/** Parts of a painted zone outside all cuts. */
function minus(zone: Vec2[], cuts: ReadonlyArray<readonly Vec2[]>): Vec2[][] {
  let parts = [zone];
  for (const cut of cuts) {
    const [a0, a1, b0, b1] = bounds(cut);
    parts = parts.flatMap((p) => {
      const [p0, p1, q0, q1] = bounds(p);
      return p1 <= a0 || p0 >= a1 || q1 <= b0 || q0 >= b1 ? [p] : clipPolygons(p, cut, false);
    });
  }
  return parts;
}

const both = (a: Vec2[], b: readonly Vec2[]): Vec2[][] => clipPolygons(a, b, true);

/**
 * Part of `a` inside (or outside) `b`. Both are cut into upright strips between all corners and crossings, where every edge is a straight
 * line from side to side; that needs no special cases. Neighbours that share a whole edge are joined again, so that few pieces come out.
 */
export function clipPolygons(a: readonly Vec2[], b: readonly Vec2[], inside: boolean): Vec2[][] {
  const xs = new Set<number>();
  const key = (x: number): number => Math.round(x * 1e6) / 1e6;
  for (const q of [...a, ...b]) xs.add(key(q[0]));
  a.forEach((p, i) => {
    const q = a[(i + 1) % a.length]!;
    b.forEach((r, k) => {
      const s = b[(k + 1) % b.length]!, d = (q[0] - p[0]) * (s[1] - r[1]) - (q[1] - p[1]) * (s[0] - r[0]);
      if (Math.abs(d) < 1e-12) return;
      const t = ((r[0] - p[0]) * (s[1] - r[1]) - (r[1] - p[1]) * (s[0] - r[0])) / d, w = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
      if (t > 0 && t < 1 && w > 0 && w < 1) xs.add(key(p[0] + (q[0] - p[0]) * t));
    });
  });
  const line = [...xs].sort((p, q) => p - q), [lo, hi] = bounds(a);
  /** Edges that cross a strip, from bottom to top: heights at both ends. */
  const crossings = (poly: readonly Vec2[], x0: number, x1: number): Vec2[] => {
    const out: Vec2[] = [], m = (x0 + x1) / 2;
    poly.forEach((p, i) => {
      const q = poly[(i + 1) % poly.length]!;
      if (p[0] > m === q[0] > m) return;
      const y = (x: number): number => p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0]);
      out.push([y(x0), y(x1)]);
    });
    return out.sort((p, q) => p[0] + p[1] - q[0] - q[1]);
  };
  const done: Array<{ low: Vec2[]; high: Vec2[] }> = [];
  let open: typeof done = [];
  const same = (p: Vec2, x: number, y: number): boolean => Math.abs(p[0] - x) < 3e-6 && Math.abs(p[1] - y) < 1e-6;
  for (let i = 0; i < line.length - 1; i++) {
    const [x0, x1] = [line[i]!, line[i + 1]!], next: typeof done = [];
    if (x1 - x0 < 2e-6 || x0 < lo - 1e-6 || x1 > hi + 1e-6) continue;
    const mine = crossings(a, x0, x1), other = crossings(b, x0, x1);
    const mid = (e: Vec2): number => e[0] + e[1];
    for (let k = 0; k + 1 < mine.length; k += 2) {
      const edges = [mine[k]!, ...other.filter((e) => mid(e) > mid(mine[k]!) && mid(e) < mid(mine[k + 1]!)), mine[k + 1]!];
      for (let j = 0; j + 1 < edges.length; j++) {
        const [e, f] = [edges[j]!, edges[j + 1]!], m = (mid(e) + mid(f)) / 2;
        const within = other.filter((o) => mid(o) < m).length % 2 === 1;
        if (within !== inside || mid(f) - mid(e) < 1e-6) continue;
        let chain = open.find((c) => same(c.low.at(-1)!, x0, e[0]) && same(c.high.at(-1)!, x0, f[0]));
        if (!chain) done.push(chain = { low: [[x0, e[0]]], high: [[x0, f[0]]] });
        chain.low.push([x1, e[1]]);
        chain.high.push([x1, f[1]]);
        next.push(chain);
      }
    }
    open = next;
  }
  return done.map(({ low, high }) => {
    const ring = [...low, ...high.reverse()];
    return ring.filter((q, n) => Math.hypot(q[0] - ring.at(n - 1)![0], q[1] - ring.at(n - 1)![1]) > 1e-7);
  }).filter((p) => p.length > 2);
}

/** Point and outward direction on a flank, for lamps, aerials and letters. */
export function onFlank(body: Body, side: Side, z: number, y: number): { at: Vec3; out: Vec3 } {
  const v = body.v([z, y]);
  return { at: across(side, body.at(z, v)), out: across(side, normalAt(body, z, v)) };
}

/** A closed wall across the body at `z`: firewall, end of the cabin. Looks both ways. */
export function bulkhead(b: ModelBuilderApi, body: Body, z: number, paint: Paint, inset = 0.03): void {
  if (!b.detail) return;
  const n = 14, right = Array.from({ length: n + 1 }, (_, i): Vec3 => {
    const p = body.at(z, -body.crown + (2 * body.crown * i) / n), s = body.section(z);
    return [p[0] * (1 - inset / s.half), s.mid + (p[1] - s.mid) * (1 - inset / (p[1] > s.mid ? s.up : s.down)), z];
  });
  const ring = [...right, ...right.slice(1, -1).reverse().map(([x, y]): Vec3 => [-x, y, z])];
  dip(b, paint).polygon(ring).polygon([...ring].reverse());
}

/** Floor of the cabin between two places, as wide as the body there. */
export function cabinFloor(b: ModelBuilderApi, body: Body, from: number, to: number, y: number, paint: Paint): void {
  if (!b.detail) return;
  const n = 5, at = (i: number): Vec2 => {
    const z = from + ((to - from) * i) / n;
    return [Math.max(0.05, body.side(z, y)[0] - 0.03), z];
  };
  dip(b, paint);
  for (let i = 0; i < n; i++) {
    const [[w0, z0], [w1, z1]] = [at(i), at(i + 1)];
    b.quad([-w1, y, z1], [w1, y, z1], [w0, y, z0], [-w0, y, z0]);
  }
}
