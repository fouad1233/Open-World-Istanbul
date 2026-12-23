/** Things that run along a path: rows of parts, balustrades, ropes and chains. */
import type { BalustradeOptions, Vec2, Vec3 } from '@contracts';
import { ModelError } from './errors.ts';
import { compose, type Mat } from './matrix.ts';
import { lattice } from './panels.ts';
import { TAU, type Pen } from './pen.ts';
import { box, lathe } from './solids.ts';
import { hanging, sweep, tube, tubeRings } from './sweeps.ts';

/** Frame on a path: the front looks to the right of the way, which is outwards when the path runs counter-clockwise. */
function facing(at: Vec3, dx: number, dz: number): Mat {
  return compose(at, [0, Math.atan2(dz, -dx), 0], [1, 1, 1]);
}

interface Stretch {
  from: Vec3;
  to: Vec3;
  length: number;
}

function stretches(path: readonly Vec3[], closed: boolean): Stretch[] {
  if (path.length < 2) throw new ModelError(`the path needs at least 2 points, got ${path.length}`);
  return path.slice(0, closed ? path.length : -1).map((from, i) => {
    const to = path[(i + 1) % path.length]!;
    return { from, to, length: Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) };
  }).filter((s) => s.length > 1e-6);
}

/** Runs `fn` at even distances of about `step` metres over the whole path. */
export function along(p: Pen, path: readonly Vec3[], step: number, fn: (i: number) => void, opts: { closed?: boolean; ends?: boolean } = {}): void {
  p.need('step', step);
  const parts = stretches(path, opts.closed ?? false);
  const total = parts.reduce((sum, s) => sum + s.length, 0);
  const n = Math.max(1, Math.round(total / step));
  if (n > 5000) throw new ModelError(`step ${step} gives ${n} parts on a path of ${total.toFixed(1)} m`);
  // An open path has one post more than it has fields.
  const count = opts.closed || opts.ends === false ? n : n + 1, shift = opts.ends === false && !opts.closed ? 0.5 : 0;
  let k = 0, passed = 0;
  for (let i = 0; i < count; i++) {
    const at = (total * (i + shift)) / n;
    while (k < parts.length - 1 && at > passed + parts[k]!.length + 1e-6) passed += parts[k++]!.length;
    const { from, to, length } = parts[k]!, t = Math.min(1, (at - passed) / length);
    let dx = to[0] - from[0], dz = to[2] - from[2];
    // A post on a corner looks along the bisector.
    const next = parts[k + 1] ?? (opts.closed ? parts[0] : undefined), before = parts[k - 1] ?? (opts.closed ? parts[parts.length - 1] : undefined);
    const other = t > 1 - 1e-6 ? next : t < 1e-6 ? before : undefined;
    if (other) {
      const l = Math.hypot(dx, dz) || 1, m = Math.hypot(other.to[0] - other.from[0], other.to[2] - other.from[2]) || 1;
      dx = dx / l + (other.to[0] - other.from[0]) / m;
      dz = dz / l + (other.to[2] - other.from[2]) / m;
    }
    p.inside(facing([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t], dx, dz), () => fn(i));
  }
}

const slab = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];

/** Railing with its foot on the path. Straight parts are divided evenly, posts stand on every corner. */
export function balustrade(p: Pen, path: readonly Vec3[], opts: BalustradeOptions = {}): void {
  const { style = 'bars', closed = false } = opts;
  const h = opts.h ?? (style === 'turned' ? 0.9 : 1.05);
  p.need('h', h);
  const heavy = style === 'turned' || style === 'lattice';
  if (p.lod === 2 && !heavy) return;
  const parts = stretches(path, closed);
  const rail = (profile: readonly Vec2[], y: number): void => sweep(p, profile, path.map(([x, py, z]): Vec3 => [x, py + y, z]), { closed, capEnds: !closed });
  if (heavy && p.lod > 0) {
    // From far away stone reads as one low wall.
    rail(slab(-0.08, 0, 0.08, h), 0);
    return;
  }
  const postWidth = heavy ? 0.24 : 0.05, foot = heavy ? 0.14 : 0.09, cap = heavy ? 0.12 : 0.045;
  if (heavy) {
    rail(slab(-0.12, 0, 0.12, foot), 0);
    rail([[-0.09, 0], [0.09, 0], [0.13, 0.03], [0.13, 0.09], [0.1, 0.12], [-0.1, 0.12], [-0.13, 0.09], [-0.13, 0.03], [-0.09, 0]], h - cap);
  } else {
    rail(slab(-0.025, 0, 0.025, cap), h - cap);
    if (style === 'bars') rail(slab(-0.015, 0, 0.015, 0.03), foot);
  }
  const post = opts.post ?? (heavy ? 2.2 : 1.8);
  const step = opts.step ?? (style === 'turned' ? 0.24 : 0.12);
  parts.forEach(({ from, to, length }, i) => {
    const fields = Math.max(1, Math.round(length / post)), field = length / fields;
    const dx = to[0] - from[0], dz = to[2] - from[2];
    const slope = (to[1] - from[1]) / length;
    const place = (s: number, fn: () => void): void => {
      const t = s / length;
      p.inside(facing([from[0] + dx * t, from[1] + (to[1] - from[1]) * t, from[2] + dz * t], dx, dz), fn);
    };
    const last = i === parts.length - 1 && !closed;
    for (let f = 0; f <= (last ? fields : fields - 1); f++) {
      place(f * field, () => box(p, postWidth, h + (heavy ? 0.06 : -cap), heavy ? postWidth : 0.05, { bevel: heavy ? 0.015 : 0, skip: 'b' }));
    }
    for (let f = 0; f < fields; f++) {
      const clear = field - postWidth, n = Math.max(1, Math.round(clear / step) - 1), from1 = f * field + postWidth / 2;
      if (style === 'glass' || style === 'lattice') {
        place(from1 + clear / 2, () => {
          // The panel follows a ramp by shear, as a real one does.
          p.inside(Float64Array.of(1, -slope, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0), () => {
            if (style === 'lattice') lattice(p, clear, h - foot - cap, { pattern: 'hex', step: 0.18, bar: 0.035, depth: 0.07, y: foot, ...opts.lattice });
            else {
              p.setMaterial('glass');
              box(p, clear - 0.04, h - foot - cap - 0.05, 0.012, { y: foot, skip: 'tb' });
            }
          });
        });
        continue;
      }
      if (p.lod > 0) continue;
      for (let k = 0; k < n; k++) place(from1 + (clear * (k + 0.5)) / n, () => (style === 'turned' ? baluster(p, foot, h - cap) : box(p, 0.014, h - foot - cap, 0.014, { y: foot, skip: 'tb' })));
    }
  });
}

/** Vase-shaped baluster between two heights. */
function baluster(p: Pen, y0: number, y1: number): void {
  const h = y1 - y0;
  const at = (r: number, t: number): Vec2 => [r, y0 + h * t];
  lathe(p, [at(0.055, 0), at(0.055, 0.07), at(0.035, 0.1), at(0.068, 0.3), at(0.06, 0.42), at(0.03, 0.72), at(0.045, 0.82), at(0.03, 0.88), at(0.055, 0.94), at(0.055, 1)], { segments: 10, caps: false });
}

/* ------------------------------------------------------------ ropes */

/** Two points and a sag make a hanging line; more points are taken as they are. */
function course(p: Pen, path: readonly Vec3[], sag: number, pieces: number): readonly Vec3[] {
  if (path.length < 2) throw new ModelError(`the path needs at least 2 points, got ${path.length}`);
  return path.length === 2 && sag ? hanging(path[0]!, path[1]!, sag, Math.max(3, p.lod === 0 ? pieces : Math.ceil(pieces / (p.lod * 2)))) : path;
}

/** Laid rope: strands that wind round each other. A plain line from LOD 1 on. */
export function rope(p: Pen, path: readonly Vec3[], radius: number, opts: { sag?: number; strands?: number; pitch?: number; closed?: boolean } = {}): void {
  p.need('radius', radius);
  const line = course(p, path, opts.sag ?? 0, 20);
  if (p.lod > 0) {
    tube(p, line, radius, { segments: 5, closed: opts.closed });
    return;
  }
  const strands = opts.strands ?? 3, sides = strands * 3, pitch = opts.pitch ?? radius * 7;
  // Enough rings to show the twist, but a long mooring line must stay cheap.
  const length = stretches(line, opts.closed ?? false).reduce((s, q) => s + q.length, 0);
  const pieces = Math.min(400, Math.max(line.length - 1, Math.ceil((length / pitch) * 5)));
  const rings = tubeRings(resample(line, pieces, opts.closed ?? false), opts.closed ?? false);
  let before = -1;
  for (const r of rings) {
    let first = -1;
    for (let k = 0; k <= sides; k++) {
      const a = (TAU * k) / sides, turn = (TAU * r.s) / pitch;
      const bulge = Math.cos(a * strands), rr = radius * (0.86 + 0.14 * bulge);
      const ca = Math.cos(a + turn), sa = Math.sin(a + turn), t = 0.55 * Math.sin(a * strands);
      const cn = ca - sa * t, sn = sa + ca * t;
      const n: Vec3 = [r.u[0] * cn + r.v[0] * sn, r.u[1] * cn + r.v[1] * sn, r.u[2] * cn + r.v[2] * sn];
      const id = p.vertex(r.c[0] + (r.u[0] * ca + r.v[0] * sa) * rr, r.c[1] + (r.u[1] * ca + r.v[1] * sa) * rr, r.c[2] + (r.u[2] * ca + r.v[2] * sa) * rr, n[0], n[1], n[2], k / sides * TAU * radius, r.s);
      if (first < 0) first = id;
    }
    if (before >= 0) for (let k = 0; k < sides; k++) {
      p.triangle(before + k, before + k + 1, first + k + 1);
      p.triangle(before + k, first + k + 1, first + k);
    }
    before = first;
  }
}

/** Chain of round wire; every second link stands on edge. A plain line from LOD 1 on. */
export function chain(p: Pen, path: readonly Vec3[], wire: number, opts: { sag?: number; link?: number } = {}): void {
  p.need('wire', wire);
  const line = course(p, path, opts.sag ?? 0, 24);
  if (p.lod > 0) {
    tube(p, line, wire * 1.2, { segments: 4 });
    return;
  }
  const link = opts.link ?? wire * 9, pitch = link - wire * 2;
  const length = stretches(line, false).reduce((s, q) => s + q.length, 0);
  const n = Math.max(1, Math.round(length / pitch));
  if (n > 3000) throw new ModelError(`${n} links are too many; use a longer link than ${link} m or cable()`);
  const points = resample(line, n, false);
  const w = link * 0.36 - wire, l = link / 2 - wire;
  // One link: a flat ring of eight pieces.
  const oval: Vec2[] = [[-w, -l + w], [-w * 0.7, -l + w * 0.3], [0, -l], [w * 0.7, -l + w * 0.3], [w, -l + w], [w, l - w], [w * 0.7, l - w * 0.3], [0, l], [-w * 0.7, l - w * 0.3], [-w, l - w]];
  for (let i = 0; i < n; i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = Math.hypot(dx, dz);
    p.inside(compose([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0, Math.atan2(dx, dz), 0], [1, 1, 1]), () => {
      p.inside(compose([0, 0, 0], [-Math.atan2(dy, flat), 0, 0], [1, 1, 1]), () => {
        tube(p, oval.map(([x, z]): Vec3 => (i % 2 ? [0, x, z] : [x, 0, z])), wire, { segments: 5, closed: true });
      });
    });
  }
}

/** `pieces` even steps along a line. */
function resample(line: readonly Vec3[], pieces: number, closed: boolean): Vec3[] {
  const parts = stretches(line, closed), total = parts.reduce((s, q) => s + q.length, 0);
  let k = 0, passed = 0;
  return Array.from({ length: closed ? pieces : pieces + 1 }, (_, i): Vec3 => {
    const at = (total * i) / pieces;
    while (k < parts.length - 1 && at > passed + parts[k]!.length) passed += parts[k++]!.length;
    const { from, to, length } = parts[k]!, t = Math.min(1, (at - passed) / length);
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t];
  });
}
