/** Blocks and turned bodies. */
import type { BoxOptions, RoundOptions, Vec2, Vec3 } from '@contracts';
import { quad, quadOf } from './flat.ts';
import { compose } from './matrix.ts';
import { CREASE_COS, HALF_PI, TAU, type Pen } from './pen.ts';

const BEVEL_COS = Math.cos((50 * Math.PI) / 180);

export function box(p: Pen, w: number, h: number, d: number, opts: BoxOptions = {}): void {
  p.need('w', w, 'h', h, 'd', d);
  const [tx, tz] = opts.taper === undefined ? [1, 1] : typeof opts.taper === 'number' ? [opts.taper, opts.taper] : opts.taper;
  const skip = opts.skip ?? '';
  const x = w / 2, y = h, z = d / 2;
  const bevel = p.detail ? Math.min(opts.bevel ?? 0, w / 2, h / 2, d / 2) : 0;
  p.placed(opts, () => {
    if (bevel <= 0) {
      const u = x * tx, v = z * tz;
      if (!skip.includes('f')) quadOf(p, x, 0, -z, -x, 0, -z, -u, y, -v, u, y, -v);
      if (!skip.includes('k')) quadOf(p, -x, 0, z, x, 0, z, u, y, v, -u, y, v);
      if (!skip.includes('r')) quadOf(p, x, 0, z, x, 0, -z, u, y, -v, u, y, v);
      if (!skip.includes('l')) quadOf(p, -x, 0, -z, -x, 0, z, -u, y, v, -u, y, -v);
      if (!skip.includes('t')) quadOf(p, -u, y, v, u, y, v, u, y, -v, -u, y, -v);
      if (!skip.includes('b')) quadOf(p, -x, 0, -z, x, 0, -z, x, 0, z, -x, 0, z);
      return;
    }
    const s = p.soup.start();
    const face = (...v: Vec3[]): void => {
      const first = s.vertexCount;
      for (const q of v) s.point(q[0] * (1 + ((tx - 1) * q[1]) / h), q[1], q[2] * (1 + ((tz - 1) * q[1]) / h));
      for (let i = 1; i < v.length - 1; i++) s.tri(first, first + i, first + i + 1);
    };
    // Six inset faces, twelve edge strips, eight corner triangles.
    const [X, Z, x1, z1, y0, y1] = [x, z, x - bevel, z - bevel, bevel, y - bevel];
    face([x1, y0, -Z], [-x1, y0, -Z], [-x1, y1, -Z], [x1, y1, -Z]);
    face([-x1, y0, Z], [x1, y0, Z], [x1, y1, Z], [-x1, y1, Z]);
    face([X, y0, z1], [X, y0, -z1], [X, y1, -z1], [X, y1, z1]);
    face([-X, y0, -z1], [-X, y0, z1], [-X, y1, z1], [-X, y1, -z1]);
    face([-x1, y, z1], [x1, y, z1], [x1, y, -z1], [-x1, y, -z1]);
    face([-x1, 0, -z1], [x1, 0, -z1], [x1, 0, z1], [-x1, 0, z1]);
    face([X, y0, -z1], [x1, y0, -Z], [x1, y1, -Z], [X, y1, -z1]);
    face([-x1, y0, -Z], [-X, y0, -z1], [-X, y1, -z1], [-x1, y1, -Z]);
    face([x1, y0, Z], [X, y0, z1], [X, y1, z1], [x1, y1, Z]);
    face([-X, y0, z1], [-x1, y0, Z], [-x1, y1, Z], [-X, y1, z1]);
    face([x1, y1, -Z], [-x1, y1, -Z], [-x1, y, -z1], [x1, y, -z1]);
    face([-x1, y1, Z], [x1, y1, Z], [x1, y, z1], [-x1, y, z1]);
    face([X, y1, z1], [X, y1, -z1], [x1, y, -z1], [x1, y, z1]);
    face([-X, y1, -z1], [-X, y1, z1], [-x1, y, z1], [-x1, y, -z1]);
    face([-x1, y0, -Z], [x1, y0, -Z], [x1, 0, -z1], [-x1, 0, -z1]);
    face([x1, y0, Z], [-x1, y0, Z], [-x1, 0, z1], [x1, 0, z1]);
    face([X, y0, -z1], [X, y0, z1], [x1, 0, z1], [x1, 0, -z1]);
    face([-X, y0, z1], [-X, y0, -z1], [-x1, 0, -z1], [-x1, 0, z1]);
    for (const sx of [1, -1]) for (const sz of [1, -1]) {
      const top: Vec3[] = [[sx * X, y1, sz * z1], [sx * x1, y, sz * z1], [sx * x1, y1, sz * Z]];
      const low: Vec3[] = [[sx * X, y0, sz * z1], [sx * x1, y0, sz * Z], [sx * x1, 0, sz * z1]];
      face(...(sx * sz > 0 ? top.reverse() : top));
      face(...(sx * sz > 0 ? low.reverse() : low));
    }
    p.facets(BEVEL_COS);
  });
}

export function cylinder(p: Pen, radius: number, h: number, opts: RoundOptions & { top?: number } = {}): void {
  p.need('radius', radius, 'h', h);
  lathe(p, [[radius, 0], [opts.top ?? radius, h]], opts);
}

export function cone(p: Pen, radius: number, h: number, opts: RoundOptions = {}): void {
  p.need('radius', radius, 'h', h);
  lathe(p, [[radius, 0], [0, h]], opts);
}

export function sphere(p: Pen, radius: number, opts: RoundOptions & { squash?: number } = {}): void {
  p.need('radius', radius);
  const n = Math.max(4, Math.round(p.segments(opts) / 2));
  const k = opts.squash ?? 1;
  const profile = Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const a = (Math.PI * i) / n;
    return [i === 0 || i === n ? 0 : radius * Math.sin(a), radius * k * (1 - Math.cos(a))];
  });
  lathe(p, profile, { ...opts, caps: false });
}

export function torus(p: Pen, radius: number, tube: number, opts: RoundOptions = {}): void {
  p.need('radius', radius, 'tube', tube);
  const n = Math.max(6, Math.round(p.segments(opts) / 2));
  const profile = Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const a = (TAU * i) / n;
    return [radius + tube * Math.sin(a), tube * (1 - Math.cos(a))];
  });
  lathe(p, profile, { ...opts, caps: false });
}

export function dome(p: Pen, radius: number, opts: RoundOptions & { rise?: number; ribs?: number } = {}): void {
  const rise = opts.rise ?? radius;
  p.need('radius', radius, 'rise', rise);
  const n = Math.max(3, Math.round(p.segments(opts) / 4));
  const profile = Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const a = (HALF_PI * i) / n;
    return [i === n ? 0 : radius * Math.cos(a), rise * Math.sin(a)];
  });
  lathe(p, profile, { ...opts, caps: false });
  const ribs = opts.ribs ?? 0;
  if (!ribs || !p.detail) return;
  const width = Math.min(0.12, (radius * TAU) / ribs / 8), lift = width * 0.45;
  p.placed(opts, () => {
    for (let r = 0; r < ribs; r++) {
      const a = HALF_PI + (TAU * r) / ribs;
      p.inside(compose([0, 0, 0], [0, a - HALF_PI, 0], [1, 1, 1]), () => {
        for (let i = 0; i < n; i++) {
          const [r0, y0] = profile[i]!, [r1, y1] = profile[i + 1]!;
          const w0 = width * Math.max(0.25, r0 / radius), w1 = width * Math.max(0.25, r1 / radius);
          const c0: Vec3 = [0, y0 + (y0 / rise) * lift, -r0 - (r0 / radius) * lift], c1: Vec3 = [0, y1 + (y1 / rise) * lift, -r1 - (r1 / radius) * lift];
          quad(p, [w0, y0, -r0], c0, c1, [w1, y1, -r1]);
          quad(p, c0, [-w0, y0, -r0], [-w1, y1, -r1], c1);
        }
      });
    }
  });
}

interface Band {
  a: Vec2;
  b: Vec2;
  v0: number;
  v1: number;
  /** Outward normal of the band in (radius, y). */
  nr: number;
  ny: number;
}

export function lathe(p: Pen, profile: readonly Vec2[], opts: RoundOptions = {}): void {
  const n = p.segments(opts);
  const sweep = opts.sweep ?? TAU;
  const start = opts.start ?? HALF_PI + (opts.flat ? sweep / n / 2 : 0);
  const flat = opts.flat ?? false;
  const bands: Band[] = [];
  let run = 0;
  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1]!, b = profile[i]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > 1e-9) bands.push({ a, b, v0: run, v1: run + l, nr: (b[1] - a[1]) / l, ny: -(b[0] - a[0]) / l });
    run += l;
  }
  const first = profile[0]!, last = profile[profile.length - 1]!;
  const closed = Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-9;
  p.placed(opts, () => {
    bands.forEach((s, i) => {
      const n0 = joined(s, bands[i - 1] ?? (closed ? bands[bands.length - 1] : undefined));
      const n1 = joined(s, bands[i + 1] ?? (closed ? bands[0] : undefined));
      band(p, s, flat ? [s.nr, s.ny] : n0, flat ? [s.nr, s.ny] : n1, n, start, sweep, flat);
    });
    if (opts.caps === false || closed) return;
    const rising = last[1] >= first[1];
    disc(p, first, rising ? -1 : 1, n, start, sweep);
    disc(p, last, rising ? 1 : -1, n, start, sweep);
  });
}

/** Normal at the edge between two bands: shared when they meet softly. */
function joined(s: Band, next: Band | undefined): Vec2 {
  if (!next || s.nr * next.nr + s.ny * next.ny < CREASE_COS) return [s.nr, s.ny];
  const l = Math.hypot(s.nr + next.nr, s.ny + next.ny) || 1;
  return [(s.nr + next.nr) / l, (s.ny + next.ny) / l];
}

function band(p: Pen, s: Band, n0: Vec2, n1: Vec2, n: number, start: number, sweep: number, flat: boolean): void {
  const tipA = s.a[0] === 0, tipB = s.b[0] === 0;
  if (tipA && tipB) return;
  const uScale = Math.max(s.a[0], s.b[0]);
  const angle = (k: number): number => start + (sweep * k) / n;
  /** Writes one edge and returns its first corner: a tip has one per side, a faceted edge two, a smooth edge shares them. */
  const edge = ([r, y]: Vec2, [nr, ny]: Vec2, v: number): number => {
    const put = (a: number, na: number): number => p.vertex(r * Math.cos(a), y, -r * Math.sin(a), nr * Math.cos(na), ny, -nr * Math.sin(na), (a - start) * uScale, v);
    const tip = r === 0;
    const first = put(angle(tip ? 0.5 : 0), angle(tip || flat ? 0.5 : 0));
    if (flat && !tip) put(angle(1), angle(0.5));
    for (let k = 1; k < n; k++) {
      put(angle(tip ? k + 0.5 : k), angle(tip || flat ? k + 0.5 : k));
      if (flat && !tip) put(angle(k + 1), angle(k + 0.5));
    }
    if (!flat && !tip) put(angle(n), angle(n));
    return first;
  };
  const A = edge(s.a, n0, s.v0), B = edge(s.b, n1, s.v1);
  const step = flat ? 2 : 1;
  for (let k = 0; k < n; k++) {
    const a = A + (tipA ? k : k * step), b = B + (tipB ? k : k * step);
    if (!tipA) p.triangle(a, a + 1, tipB ? b : b + 1);
    if (!tipB) p.triangle(a, b + 1, b);
  }
}

function disc(p: Pen, [r, y]: Vec2, up: 1 | -1, n: number, start: number, sweep: number): void {
  if (r <= 1e-9) return;
  const c = p.vertex(0, y, 0, 0, up, 0, 0, 0);
  const rim = c + 1;
  for (let k = 0; k <= n; k++) {
    const x = r * Math.cos(start + (sweep * k) / n), z = r * Math.sin(start + (sweep * k) / n);
    p.vertex(x, y, -z, 0, up, 0, x, z);
  }
  for (let k = 0; k < n; k++) p.triangle(c, up > 0 ? rim + k : rim + k + 1, up > 0 ? rim + k + 1 : rim + k);
}
