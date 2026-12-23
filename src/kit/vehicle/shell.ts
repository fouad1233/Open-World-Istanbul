/**
 * The three surfaces every closed body is made of: a wall that runs around the car, a lid on top of it and a rounded
 * shoulder between them. The lower body is one such pair (flanks + bonnet and boot), the glasshouse is another (glass + roof).
 */
import type { Vec2, Vec3 } from '@contracts';
import { clamp, lerp, smooth, type Curve } from './curve.ts';
import type { PlanCurve } from './plan.ts';
import type { Surface } from './surface.ts';

/** Height of a lid over the ground plan. */
export type Height = (x: number, z: number) => number;

/** Lid between a centre line and an edge line: bonnet, roof, boot. `crown` 0 = parabola, 1 = flat middle with falling edges. */
export function lidOf(centre: Curve, edge: Curve, width: Curve, crown = 0.5, sculpt?: Height): Height {
  return (x, z) => {
    const t = Math.abs(x) / width(z), t2 = t * t;
    const drop = centre(z) - edge(z);
    return centre(z) - drop * t2 * (1 - crown + crown * t2) + (sculpt?.(Math.abs(x), z) ?? 0);
  };
}

/** Top of a body part as a surface over (x, z). */
export class Lid implements Surface {
  readonly range: { u: Vec2; v: Vec2 };
  readonly creases: { u: number[]; v: number[] };
  readonly height: Height;
  /** Large bodies are drawn with a wider grid. */
  coarse = 1;

  constructor(height: Height, x: Vec2, z: Vec2, creases: { x?: readonly number[]; z?: readonly number[] } = {}) {
    this.height = height;
    this.range = { u: x, v: z };
    this.creases = { u: [...(creases.x ?? [])], v: [...(creases.z ?? [])] };
  }

  at(x: number, z: number): Vec3 {
    return [x, this.height(x, z), z];
  }

  lines(size: number): { u: number[]; v: number[] } {
    const step = size * this.coarse;
    return { u: spread(this.range.u, step * 1.15, this.creases.u), v: spread(this.range.v, step * 1.3, this.creases.v) };
  }
}

/** Evenly spaced grid lines that also hit the given values. */
export function spread([from, to]: Vec2, step: number, through: readonly number[] = []): number[] {
  const marks = [from, ...through.filter((x) => x > from + 1e-4 && x < to - 1e-4).sort((a, b) => a - b), to];
  const out: number[] = [];
  for (let i = 1; i < marks.length; i++) {
    const a = marks[i - 1]!, b = marks[i]!;
    const n = Math.max(1, Math.round((b - a) / step));
    for (let k = 0; k < n; k++) out.push(a + ((b - a) * k) / n);
  }
  out.push(to);
  return out;
}

/** Everything that depends on u alone; skins ask for the same few columns again and again. */
interface Column {
  /** Outward direction in plan. */
  n: Vec2;
  /** Control points of the shoulder. */
  arc?: readonly [Vec3, Vec3, Vec3, Vec3];
}

/** Wall + shoulder over (u = metres along the outline, v = metres upwards). */
export abstract class Wall<C extends Column = Column> implements Surface {
  /** v where the shoulder begins and where it reaches the lid. */
  readonly vEdge: number;
  readonly vRim: number;
  readonly creases: { u: number[]; v: number[] } = { u: [], v: [] };
  readonly plan: PlanCurve;
  protected readonly lid: Height;
  /** Fraction of the wall height where the shoulder begins. */
  protected readonly turn: number;
  /** Metres of v per unit of height fraction. */
  protected readonly scale: number;
  /** Width of the shoulder on the lid for a given outward direction in plan. */
  protected abstract shoulder(nx: number, nz: number): number;
  protected abstract createColumn(u: number): C;
  protected abstract wallAt(c: C, f: number): Vec3;
  readonly #columns = new Map<number, C>();
  coarse = 1;

  protected constructor(plan: PlanCurve, lid: Height, scale: number, turn: number) {
    this.plan = plan;
    this.lid = lid;
    this.scale = scale;
    this.turn = turn;
    this.vEdge = scale * turn;
    this.vRim = this.vEdge + Math.max(0.02, scale * (1 - turn) * 1.8);
  }

  get range(): { u: Vec2; v: Vec2 } {
    return { u: [0, this.plan.length], v: [0, this.vRim] };
  }

  protected column(u: number): C {
    let c = this.#columns.get(u);
    if (!c) {
      if (this.#columns.size > 6000) this.#columns.clear();
      this.#columns.set(u, (c = this.createColumn(u)));
    }
    return c;
  }

  protected wall(u: number, f: number): Vec3 {
    return this.wallAt(this.column(u), f);
  }

  at(u: number, v: number): Vec3 {
    const col = this.column(u);
    if (v <= this.vEdge) return this.wallAt(col, v / this.scale);
    const t = clamp((v - this.vEdge) / (this.vRim - this.vEdge), 0, 1);
    const [a, p, r, c] = this.#arc(col);
    const q = 1 - t, k0 = q * q * q, k1 = 3 * q * q * t, k2 = 3 * q * t * t, k3 = t * t * t;
    return [k0 * a[0] + k1 * p[0] + k2 * r[0] + k3 * c[0], k0 * a[1] + k1 * p[1] + k2 * r[1] + k3 * c[1], k0 * a[2] + k1 * p[2] + k2 * r[2] + k3 * c[2]];
  }

  /** Cubic from the wall to the lid that leaves and arrives along both surfaces. */
  #arc(col: C): readonly [Vec3, Vec3, Vec3, Vec3] {
    if (col.arc) return col.arc;
    const n = col.n, h = 0.004;
    const a = this.wallAt(col, this.turn), a0 = this.wallAt(col, this.turn - h), e = this.wallAt(col, 1);
    const w = this.shoulder(n[0], n[1]);
    const x = Math.max(0, e[0] - n[0] * w), z = e[2] - n[1] * w;
    const c: Vec3 = [x, this.lid(x, z), z];
    const inner = this.lid(x - n[0] * h, z - n[1] * h);
    const reach = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) * 0.42;
    const ta = unit([a[0] - a0[0], a[1] - a0[1], a[2] - a0[2]]), tc = unit([-n[0] * h, inner - c[1], -n[1] * h]);
    return (col.arc = [a, [a[0] + ta[0] * reach, a[1] + ta[1] * reach, a[2] + ta[2] * reach], [c[0] - tc[0] * reach, c[1] - tc[1] * reach, c[2] - tc[2] * reach], c]);
  }

  /** Point where the shoulder meets the lid. */
  rim(u: number): Vec3 {
    return this.#arc(this.column(u))[3];
  }

  /** Outward direction (x, z) of the plan outline. */
  outward(u: number): Vec2 {
    const h = 0.012;
    const dx = this.plan.x(u + h) - this.plan.x(u - h), dz = this.plan.z(Math.min(u + h, this.plan.length)) - this.plan.z(Math.max(0, u - h));
    if (u < h / 2) return [0, -1];
    if (u > this.plan.length - h / 2) return [0, 1];
    const l = Math.hypot(dx, dz) || 1;
    return [dz / l, -dx / l];
  }

  /** Surface coordinates of a height on the wall. */
  protected vOf(f: number): number {
    if (f <= this.turn) return f * this.scale;
    return Math.min(this.vRim, this.vEdge + ((f - this.turn) / (1 - this.turn)) * (this.vRim - this.vEdge));
  }

  lines(size: number): { u: number[]; v: number[] } {
    const far = size > 0.6, step = size * this.coarse;
    const v = spread([0, this.vEdge], step * 0.85, far ? [] : this.creases.v);
    const n = size < 0.2 ? 4 : far ? 1 : 2;
    for (let k = 1; k <= n; k++) v.push(lerp(this.vEdge, this.vRim, k / n));
    return { u: this.plan.lines(step), v };
  }

  /** u of the point with a given z at height fraction f. */
  protected uAtZ(z: number, f: number): number {
    let lo = 0, hi = this.plan.length;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (this.wall(mid, f)[2] < z) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  protected abstract fractionAt(u: number, y: number): number;

  /** Surface coordinates of a point drawn in the side view. */
  side(z: number, y: number): Vec2 {
    let f = 0.5, u = 0;
    for (let i = 0; i < 6; i++) {
      u = this.uAtZ(z, clamp(f, 0, 1));
      f = this.fractionAt(u, y);
    }
    return [u, this.vOf(clamp(f, 0, 1))];
  }

  /** Surface coordinates of a point given by the distance from the middle of the nose around the corner, and its height. */
  nose(a: number, y: number): Vec2 {
    return [a, this.vOf(clamp(this.fractionAt(a, y), 0, 1))];
  }

  /** The same measured from the middle of the tail. */
  tail(a: number, y: number): Vec2 {
    const u = this.plan.length - a;
    return [u, this.vOf(clamp(this.fractionAt(u, y), 0, 1))];
  }
}

const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

export interface BodyWallShape {
  plan: PlanCurve;
  width: Curve;
  /** Lower edge of the body along z. */
  sill: Curve;
  lid: Height;
  /** Inset of the flank against the plan outline over the height fraction 0..1. */
  flank: Curve;
  /** Set-back of nose and tail over the height fraction. */
  nose: Curve;
  tail: Curve;
  /** Shoulder width on the lid: flanks, nose, tail. */
  shoulder: readonly [number, number, number];
  /** Height fraction where the shoulder begins. */
  turn: number;
  /** Extra outward metres on the flanks at (z, y): wheel arch flares, scoops, dents. */
  sculpt?: (z: number, y: number) => number;
}

interface BodyColumn extends Column {
  x: number;
  z: number;
  w: number;
  /** Share of the nose and tail set-back that applies here. */
  nose: number;
  tail: number;
  y0: number;
  y1: number;
}

/** Flanks, nose and tail of the lower body. Above the shoulder a narrow belt strip leads to the foot of the side glass. */
export class BodyWall extends Wall<BodyColumn> {
  readonly vBelt: number;
  readonly #o: BodyWallShape;
  /** Half width of the glasshouse foot at a given z; set once the glasshouse exists. */
  glassFoot: ((z: number) => number) | null = null;

  constructor(o: BodyWallShape) {
    const mid = (o.plan.z(0) + o.plan.z(o.plan.length)) / 2;
    super(o.plan, o.lid, o.lid(o.width(mid), mid) - o.sill(mid), o.turn);
    this.#o = o;
    this.vBelt = this.vRim + 0.06;
    this.creases.v = [...new Set([...o.flank.corners, ...o.nose.corners, ...o.tail.corners])].filter((f) => f < o.turn).map((f) => f * this.scale);
  }

  override get range(): { u: Vec2; v: Vec2 } {
    return { u: [0, this.plan.length], v: [0, this.vBelt] };
  }

  override at(u: number, v: number): Vec3 {
    if (v <= this.vRim || !this.glassFoot) return super.at(u, v);
    const c = this.rim(u), t = (v - this.vRim) / (this.vBelt - this.vRim);
    const x = lerp(c[0], this.glassFoot(c[2]), t);
    return [x, this.lid(x, c[2]), c[2]];
  }

  protected shoulder(nx: number, nz: number): number {
    const [side, nose, tail] = this.#o.shoulder;
    return lerp(nz < 0 ? nose : tail, side, smooth(Math.abs(nx)));
  }

  /** Bottom edge and top edge heights at u. */
  span(u: number): Vec2 {
    const c = this.column(u);
    return [c.y0, c.y1];
  }

  protected createColumn(u: number): BodyColumn {
    const o = this.#o, x = this.plan.x(u), z = this.plan.z(u);
    const [z0, z1] = [this.plan.z(0), this.plan.z(this.plan.length)];
    const reach = (z1 - z0) * 0.26;
    const c: BodyColumn = { n: this.outward(u), x, z, w: o.width(z), nose: smooth(1 - (z - z0) / reach), tail: smooth(1 - (z1 - z) / reach), y0: o.sill(z), y1: 0 };
    const [ex, ez] = this.#ground(c, 1);
    c.y1 = this.lid(ex, ez);
    return c;
  }

  #ground(c: BodyColumn, f: number): Vec2 {
    const o = this.#o;
    return [c.x * (1 - o.flank(f) / c.w), c.z + (c.nose > 0 ? o.nose(f) * c.nose : 0) - (c.tail > 0 ? o.tail(f) * c.tail : 0)];
  }

  protected wallAt(c: BodyColumn, f: number): Vec3 {
    const [x, z] = this.#ground(c, f);
    const y = lerp(c.y0, c.y1, f);
    const s = this.#o.sculpt?.(z, y) ?? 0;
    return s === 0 ? [x, y, z] : [x + c.n[0] * s, y, z + c.n[1] * s * 0.3];
  }

  protected fractionAt(u: number, y: number): number {
    const [y0, y1] = this.span(u);
    return (y - y0) / (y1 - y0);
  }

  /** Coordinates of a point of the front view; x up to the start of the corner. */
  front(x: number, y: number): Vec2 {
    let u = x;
    for (let i = 0; i < 12; i++) u += x - this.wall(u, clamp(this.fractionAt(u, y), 0, 1))[0];
    return this.nose(u, y);
  }

  /** Coordinates of a point of the rear view. */
  rear(x: number, y: number): Vec2 {
    let a = x;
    for (let i = 0; i < 12; i++) a += x - this.wall(this.plan.length - a, clamp(this.fractionAt(this.plan.length - a, y), 0, 1))[0];
    return this.tail(a, y);
  }
}

export interface GlassWallShape {
  /** Outline where the glass stands on the body, and outline of the roof edge. */
  foot: PlanCurve;
  roof: PlanCurve;
  footHeight: Height;
  lid: Height;
  /** Outward bulge of side glass, windscreen and rear window. */
  bulge: readonly [number, number, number];
  /** Rounding of the roof edge measured on the roof: sides, front, back. */
  shoulder: readonly [number, number, number];
  turn: number;
  /** Maps the foot outline to the roof outline. */
  match: Curve;
}

interface GlassColumn extends Column {
  foot: Vec3;
  top: Vec3;
  /** Direction and size of the bulge at half height. */
  swell: Vec3;
}

/** Windscreen, pillars, side windows and rear window. */
export class GlassWall extends Wall<GlassColumn> {
  readonly #o: GlassWallShape;

  constructor(o: GlassWallShape) {
    const mid = o.foot.length / 2, r = o.match(mid);
    super(o.foot, o.lid, Math.hypot(o.lid(o.roof.x(r), o.roof.z(r)) - o.footHeight(o.foot.x(mid), o.foot.z(mid)), o.foot.x(mid) - o.roof.x(r)), o.turn);
    this.#o = o;
  }

  protected shoulder(nx: number, nz: number): number {
    const [side, front, back] = this.#o.shoulder;
    return lerp(nz < 0 ? front : back, side, smooth(Math.abs(nx)));
  }

  protected createColumn(u: number): GlassColumn {
    const o = this.#o, r = o.match(u), n = this.outward(u);
    const [x0, z0, x1, z1] = [o.foot.x(u), o.foot.z(u), o.roof.x(r), o.roof.z(r)];
    const foot: Vec3 = [x0, o.footHeight(x0, z0) - 0.004, z0], top: Vec3 = [x1, o.lid(x1, z1), z1];
    const [side, front, back] = o.bulge;
    const k = lerp(n[1] < 0 ? front : back, side, n[0] * n[0]);
    // Raked glass bulges mostly upwards, upright glass mostly outwards.
    const rise = top[1] - foot[1], run = Math.hypot(x1 - x0, z1 - z0), l = Math.hypot(rise, run) || 1;
    return { n, foot, top, swell: [(n[0] * k * rise) / l, (k * run) / l, (n[1] * k * rise) / l] };
  }

  protected wallAt({ foot: a, top: c, swell }: GlassColumn, f: number): Vec3 {
    const k = 4 * f * (1 - f);
    return [lerp(a[0], c[0], f) + swell[0] * k, lerp(a[1], c[1], f) + swell[1] * k, lerp(a[2], c[2], f) + swell[2] * k];
  }

  protected fractionAt(u: number, y: number): number {
    const { foot: a, top: c } = this.column(u);
    let f = (y - a[1]) / (c[1] - a[1]);
    for (let i = 0; i < 4; i++) f += (y - this.wall(u, f)[1]) / (c[1] - a[1]);
    return f;
  }

  override outward(u: number): Vec2 {
    // The roof corner turns the glass as much as the foot does.
    const a = super.outward(u), r = this.#o.match(u), h = 0.012;
    const roof = this.#o.roof;
    const dx = roof.x(r + h) - roof.x(r - h), dz = roof.z(Math.min(r + h, roof.length)) - roof.z(Math.max(0, r - h));
    const l = Math.hypot(dx, dz) || 1;
    if (u < h / 2 || u > this.plan.length - h / 2) return a;
    const s: Vec2 = [a[0] + dz / l, a[1] - dx / l], k = Math.hypot(s[0], s[1]) || 1;
    return [s[0] / k, s[1] / k];
  }

  /** u of the point on the foot line with a given z. */
  uFoot(z: number): number {
    return this.plan.sAt(z);
  }

  /** Coordinates on the windscreen: x across, f = 0..1 upwards. */
  screen(x: number, f: number): Vec2 {
    let u = Math.abs(x);
    for (let i = 0; i < 12; i++) u += Math.abs(x) - this.wall(u, f)[0];
    return [Math.max(0, u), f * this.scale];
  }

  /** Coordinates on the rear window: x across, f = 0..1 upwards. */
  backlight(x: number, f: number): Vec2 {
    let a = Math.abs(x);
    for (let i = 0; i < 12; i++) a += Math.abs(x) - this.wall(this.plan.length - a, f)[0];
    return [this.plan.length - Math.max(0, a), f * this.scale];
  }
}
