/** The curves a car designer draws: smooth lines through a few points, with optional sharp corners. */
import type { Vec2 } from '@contracts';

/** `[x, y]`, or `[x, y, 'corner']` for a crease that must stay sharp. */
export type CurvePoint = readonly [x: number, y: number, corner?: 'corner'];

/** A drawn line `y(x)`; constant outside its ends. */
export interface Curve {
  (x: number): number;
  readonly from: number;
  readonly to: number;
  /** Places where the line has a sharp corner. */
  readonly corners: readonly number[];
}

export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};

/** Smooth line through points sorted by x; it never overshoots and keeps `corner` points sharp. */
export function curve(points: readonly CurvePoint[], opts: { blur?: number } = {}): Curve {
  const first = points[0], last = points[points.length - 1];
  if (!first || !last) throw new Error('A curve needs at least one point');
  for (let i = 1; i < points.length; i++) if (points[i]![0] <= points[i - 1]![0]) throw new Error(`Curve points must be sorted by x: ${points[i - 1]![0]} comes before ${points[i]![0]}`);
  if (points.length === 1) return Object.assign(() => first[1], { from: first[0], to: first[0], corners: [] });
  const parts: Table[] = [];
  let start = 0;
  for (let i = 1; i < points.length; i++) {
    if (i < points.length - 1 && points[i]![2] !== 'corner') continue;
    parts.push(smoothTable(points.slice(start, i + 1), opts.blur ?? 2));
    start = i;
  }
  const corners = parts.slice(1).map((p) => p.x0);
  const evaluate = (x: number): number => {
    let k = 0;
    while (k < parts.length - 1 && x > parts[k]!.x1) k++;
    return read(parts[k]!, x);
  };
  return Object.assign(evaluate, { from: first[0], to: last[0], corners });
}

/** A constant or a drawn line. */
export const asCurve = (v: number | readonly CurvePoint[] | Curve): Curve => (typeof v === 'number' ? curve([[0, v]]) : typeof v === 'function' ? v : curve(v));

interface Table {
  x0: number;
  x1: number;
  y: Float64Array;
}

const SAMPLES = 96;

/** Monotone cubic, resampled and softened so that reflections flow over the points. */
function smoothTable(p: readonly CurvePoint[], passes: number): Table {
  const n = p.length;
  const d = Array.from({ length: n - 1 }, (_, i) => (p[i + 1]![1] - p[i]![1]) / (p[i + 1]![0] - p[i]![0]));
  const m = p.map((_, i) => {
    if (i === 0) return n > 2 ? clampSlope((3 * d[0]! - (d[0]! + d[1]!) / 2) / 2, d[0]!) : d[0]!;
    if (i === n - 1) return n > 2 ? clampSlope((3 * d[n - 2]! - (d[n - 2]! + d[n - 3]!) / 2) / 2, d[n - 2]!) : d[n - 2]!;
    const [a, b] = [d[i - 1]!, d[i]!];
    if (a * b <= 0) return 0;
    const h0 = p[i]![0] - p[i - 1]![0], h1 = p[i + 1]![0] - p[i]![0];
    const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
    return (w0 + w1) / (w0 / a + w1 / b);
  });
  const x0 = p[0]![0], x1 = p[n - 1]![0];
  let y = new Float64Array(SAMPLES + 1);
  let k = 0;
  for (let i = 0; i <= SAMPLES; i++) {
    const x = x0 + ((x1 - x0) * i) / SAMPLES;
    while (k < n - 2 && x > p[k + 1]![0]) k++;
    const h = p[k + 1]![0] - p[k]![0];
    const t = (x - p[k]![0]) / h;
    const [t2, t3] = [t * t, t * t * t];
    y[i] = (2 * t3 - 3 * t2 + 1) * p[k]![1] + (t3 - 2 * t2 + t) * h * m[k]! + (3 * t2 - 2 * t3) * p[k + 1]![1] + (t3 - t2) * h * m[k + 1]!;
  }
  if (n > 2) {
    for (let pass = 0; pass < passes; pass++) {
      const s = Float64Array.from(y);
      for (let i = 2; i < SAMPLES - 1; i++) s[i] = (y[i - 2]! + 4 * y[i - 1]! + 6 * y[i]! + 4 * y[i + 1]! + y[i + 2]!) / 16;
      y = s;
    }
  }
  return { x0, x1, y };
}

const clampSlope = (m: number, d: number): number => (m * d <= 0 ? 0 : Math.abs(m) > 3 * Math.abs(d) ? 3 * d : m);

/** Catmull-Rom between samples: continuous slope, so finite-difference normals are clean. */
function read(t: Table, x: number): number {
  return sampleTable(t.y, clamp((x - t.x0) / (t.x1 - t.x0), 0, 1) * (t.y.length - 1));
}

/** Reads a table of equally spaced samples at a fractional index with continuous slope. */
export function sampleTable(y: ArrayLike<number>, at: number): number {
  const n = y.length - 1;
  const i = Math.min(n - 1, Math.floor(at));
  const f = at - i;
  const b = y[i]!, c = y[i + 1]!;
  const a = i > 0 ? y[i - 1]! : 2 * b - c, d = i < n - 1 ? y[i + 2]! : 2 * c - b;
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
}

/** Dense polyline of a rounded shape: every corner is replaced by a soft arc that starts `radius` before it. */
export function rounded(points: readonly Vec2[], radius: number | readonly number[], opts: { closed?: boolean; steps?: number } = {}): Vec2[] {
  const n = points.length, closed = opts.closed ?? true, steps = opts.steps ?? 5;
  const out: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const p = points[i]!;
    const r = typeof radius === 'number' ? radius : (radius[i] ?? 0);
    if (r <= 0 || (!closed && (i === 0 || i === n - 1))) {
      out.push(p);
      continue;
    }
    const a = points[(i + n - 1) % n]!, b = points[(i + 1) % n]!;
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ra = Math.min(r, la * 0.48), rb = Math.min(r, lb * 0.48);
    const s: Vec2 = [lerp(p[0], a[0], ra / la), lerp(p[1], a[1], ra / la)], e: Vec2 = [lerp(p[0], b[0], rb / lb), lerp(p[1], b[1], rb / lb)];
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, q = 1 - t;
      out.push([q * q * s[0] + 2 * q * t * p[0] + t * t * e[0], q * q * s[1] + 2 * q * t * p[1] + t * t * e[1]]);
    }
  }
  return out;
}

/** Splits long edges so that no step is longer than `max`. */
export function densify(points: readonly Vec2[], max: number, closed = true): Vec2[] {
  const out: Vec2[] = [];
  const n = points.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = points[i]!, b = points[(i + 1) % n]!;
    const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / max));
    for (let j = 0; j < k; j++) out.push([lerp(a[0], b[0], j / k), lerp(a[1], b[1], j / k)]);
  }
  if (!closed) out.push(points[n - 1]!);
  return out;
}

/** Drops the points of a closed loop that lie within `tolerance` of the line between their neighbours. */
export function thin(loop: readonly Vec2[], tolerance: number): Vec2[] {
  const reduce = (p: readonly Vec2[]): Vec2[] => {
    const a = p[0]!, b = p[p.length - 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let far = 0, at = 0;
    for (let i = 1; i < p.length - 1; i++) {
      const d = Math.abs((p[i]![0] - a[0]) * (b[1] - a[1]) - (p[i]![1] - a[1]) * (b[0] - a[0])) / l;
      if (d > far) [far, at] = [d, i];
    }
    return far <= tolerance ? [a] : [...reduce(p.slice(0, at + 1)), ...reduce(p.slice(at))];
  };
  // Split at the two points that lie furthest apart, so that both halves have a real chord.
  let k = 1;
  loop.forEach((q, i) => {
    if (Math.hypot(q[0] - loop[0]![0], q[1] - loop[0]![1]) > Math.hypot(loop[k]![0] - loop[0]![0], loop[k]![1] - loop[0]![1])) k = i;
  });
  return [...reduce(loop.slice(0, k + 1)), ...reduce([...loop.slice(k), loop[0]!])];
}
