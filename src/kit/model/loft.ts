/** Skins over cross-sections: hulls, car bodies, fuselages. */
import type { LoftOptions, LoftSection, Vec2, Vec3 } from '@contracts';
import { cut, rim } from './cut.ts';
import { ModelError } from './errors.ts';
import { quad, tri } from './flat.ts';
import { crossingEdges, oriented, triangulate } from './geometry2d.ts';
import { CREASE_COS, FLAT, TAU, type Pen } from './pen.ts';
import { record, replay } from './sub-model.ts';

/** Between creases a body stays smooth even round a tight corner. */
const SOFT_COS = Math.cos((70 * Math.PI) / 180);

/** One line of the refined net and where it comes from. */
interface Row {
  z: number;
  ring: Vec2[];
  /** Given section this row starts or lies behind. */
  section: number;
  hard: boolean;
}

export function loft(p: Pen, sections: readonly LoftSection[], opts: LoftOptions = {}): void {
  if (sections.length < 2) throw new ModelError(`needs at least 2 sections, got ${sections.length}`);
  const count = sections[0]!.outline.length;
  sections.forEach((s, i) => {
    if (s.outline.length !== count) throw new ModelError(`every section needs the same number of points: section 0 has ${count}, section ${i} (z = ${s.z}) has ${s.outline.length}`);
  });
  if (opts.arches?.length && p.lod < 2) {
    const sub = record(p, () => skin(p, sections, count, opts));
    for (const arch of opts.arches) wheelArch(p, sub, arch);
    replay(p, sub);
  } else skin(p, sections, count, opts);
}

function skin(p: Pen, given: readonly LoftSection[], count: number, opts: LoftOptions): void {
  const backwards = given[0]!.z > given[given.length - 1]!.z;
  const sections = backwards ? [...given].reverse() : given;
  const detail = (n: number | undefined): number => (p.lod === 0 ? (n ?? 0) : p.lod === 1 ? Math.floor((n ?? 0) / 2) : 0);
  const ringed = opts.closed !== false;
  const { bands, rings, creased } = outlines(sections.map((s) => s.outline), opts, detail(opts.around), ringed);
  const rows = between(sections, rings, detail(opts.between));

  let area = 0;
  for (const { ring } of rows) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += ring[j]![0] * ring[i]![1] - ring[i]![0] * ring[j]![1];
  const flip = area < 0;
  const n = rings[0]!.length, row = ringed ? n + 1 : n;
  const soup = p.soup.start();
  const looks: Array<string | null | undefined> = [];
  const lookIds = new Map<string | null | undefined, number>();
  let zone = 0;
  rows.forEach((r, i) => {
    if (r.hard) zone++;
    let u = 0, strip = creased.length ? creased.length : 0;
    for (let k = 0; k < row; k++) {
      const at = k % n, q = r.ring[at]!;
      if (k > 0) u += Math.hypot(q[0] - r.ring[k - 1]![0], q[1] - r.ring[k - 1]![1]);
      const c = soup.pointUv(q[0], q[1], r.z, u, r.z);
      if (i === 0 || k === 0) continue;
      const patch = k - 1;
      if (creased.includes(patch)) strip = creased.indexOf(patch) + 1;
      soup.group = strip + (rows[i - 1]!.hard ? zone : r.hard ? zone - 1 : zone) * 1000;
      if (opts.skin) {
        const section = rows[i - 1]!.section;
        const look = opts.skin(bands[patch]!, backwards ? given.length - 2 - section : section);
        let id = lookIds.get(look);
        if (id === undefined) lookIds.set(look, (id = looks.push(look) - 1));
        soup.look = id;
      }
      if (flip) soup.quad(c - row, c - row - 1, c - 1, c);
      else soup.quad(c - row - 1, c - row, c, c - 1);
    }
  });
  p.withState(() => {
    const plain = p.look();
    p.facets(opts.smooth === false ? FLAT : opts.crease || opts.between || opts.around ? SOFT_COS : CREASE_COS, opts.skin && ((id) => {
      const look = looks[id];
      if (look) p.setMaterial(look);
      else p.setLook(plain);
      return look !== null;
    }));
  });
  if (!ringed) return;
  if (opts.capStart !== false) lid(p, rows[0]!, true);
  if (opts.capEnd !== false) lid(p, rows[rows.length - 1]!, false);
}

function lid(p: Pen, { ring, z }: Row, front: boolean): void {
  const bad = crossingEdges(ring);
  if (bad) p.doubt(`the section at z = ${z} crosses itself: ${bad}`);
  let outline: Vec2[];
  try {
    outline = oriented(ring, true);
  } catch {
    return; // The body ends in a point or an edge.
  }
  const tris = triangulate(outline);
  const pts = outline.map(([x, y]): Vec3 => [x, y, z]);
  for (let t = 0; t < tris.length; t += 3) tri(p, pts[tris[t]!]!, pts[tris[t + (front ? 2 : 1)]!]!, pts[tris[t + (front ? 1 : 2)]!]!);
}

/** Completes half outlines and puts smooth points between the given ones. `bands[k]` = given edge that edge k belongs to. */
function outlines(given: ReadonlyArray<readonly Vec2[]>, opts: LoftOptions, extra: number, ringed: boolean): { rings: Vec2[][]; bands: number[]; creased: number[] } {
  const count = given[0]!.length;
  const crease = new Set(opts.crease ?? []);
  let source: number[] = Array.from({ length: count }, (_, i) => i);
  let rings = given.map((g) => g.map(([x, y]): Vec2 => [x, y]));
  let edge = (k: number): number => k;
  if (opts.mirror) {
    // Points on the middle line exist once.
    const skipEnd = given.every((g) => Math.abs(g[count - 1]![0]) < 1e-6), skipStart = given.every((g) => Math.abs(g[0]![0]) < 1e-6);
    const left = Array.from({ length: count }, (_, i) => count - 1 - i).slice(skipEnd ? 1 : 0, skipStart ? count - 1 : count);
    rings = given.map((g) => [...g.map(([x, y]): Vec2 => [x, y]), ...left.map((i): Vec2 => [-g[i]![0], g[i]![1]])]);
    source = [...source, ...left];
    const full = source;
    edge = (k) => Math.min(full[k]!, full[(k + 1) % full.length]!);
  }
  const n = source.length;
  if (!extra) return { rings, bands: Array.from({ length: n }, (_, k) => edge(k)), creased: [...source.keys()].filter((k) => crease.has(source[k]!)) };
  const edges = ringed ? n : n - 1;
  const bands: number[] = [], creased: number[] = [];
  const out = rings.map((): Vec2[] => []);
  for (let k = 0; k < n; k++) {
    if (crease.has(source[k]!)) creased.push(bands.length);
    rings.forEach((r, i) => {
      out[i]!.push(r[k]!);
      if (k >= edges) return;
      const [a, b] = [r[k]!, r[(k + 1) % n]!];
      // Splines stop at creases and at the ends of an open strip.
      const before = crease.has(source[k]!) || (!ringed && k === 0) ? null : r[(k + n - 1) % n]!;
      const after = crease.has(source[(k + 1) % n]!) || (!ringed && k + 2 > n - 1) ? null : r[(k + 2) % n]!;
      for (let e = 1; e <= extra; e++) out[i]!.push(spline(before, a, b, after, e / (extra + 1)));
    });
    for (let e = 0; e <= (k < edges ? extra : 0); e++) bands.push(edge(k));
  }
  return { rings: out, bands, creased };
}

/** Centripetal Catmull-Rom between a and b: follows uneven points without loops or overshoot. */
function spline(before: Vec2 | null, a: Vec2, b: Vec2, after: Vec2 | null, t: number): Vec2 {
  const gap = (p: Vec2, q: Vec2): number => Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1]));
  const d1 = gap(a, b);
  if (d1 < 1e-6) return a;
  const d0 = before ? gap(before, a) : 0, d2 = after ? gap(b, after) : 0;
  const axis = (k: 0 | 1): number => {
    const chord = b[k] - a[k];
    const m0 = d0 > 1e-6 ? ((a[k] - before![k]) / d0 - (b[k] - before![k]) / (d0 + d1) + chord / d1) * d1 : chord;
    const m1 = d2 > 1e-6 ? (chord / d1 - (after![k] - a[k]) / (d1 + d2) + (after![k] - b[k]) / d2) * d1 : chord;
    return hermite(a[k], b[k], m0, m1, t);
  };
  return [axis(0), axis(1)];
}

function hermite(a: number, b: number, m0: number, m1: number, t: number): number {
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b + (t3 - t2) * m1;
}

/** Puts smooth rows between the sections. Monotone in z: a roof never bulges higher than the sections say. */
function between(sections: readonly LoftSection[], rings: readonly Vec2[][], extra: number): Row[] {
  const rows: Row[] = [];
  const last = sections.length - 1;
  const slope = (i: number, k: number, axis: 0 | 1): number => (rings[i + 1]![k]![axis] - rings[i]![k]![axis]) / (sections[i + 1]!.z - sections[i]!.z);
  /** Slope at section i for the space after (`+1`) or before (`-1`) it. */
  const knot = (i: number, k: number, axis: 0 | 1, space: 1 | -1): number => {
    const own = space > 0 ? i : i - 1;
    const other = space > 0 ? i - 1 : i;
    const s = slope(own, k, axis);
    if (other < 0 || other >= last || sections[i]!.crease || sections[other + 1]!.z - sections[other]!.z < 1e-6) return s;
    const o = slope(other, k, axis);
    if (s * o <= 0) return 0;
    const w0 = 2 * (sections[own + 1]!.z - sections[own]!.z) + sections[other + 1]!.z - sections[other]!.z, w1 = sections[own + 1]!.z - sections[own]!.z + 2 * (sections[other + 1]!.z - sections[other]!.z);
    return (w0 + w1) / (w0 / o + w1 / s);
  };
  sections.forEach((s, i) => {
    rows.push({ z: s.z, ring: rings[i]!, section: i, hard: Boolean(s.crease) });
    if (i === last) return;
    const h = sections[i + 1]!.z - s.z;
    if (h < 1e-6) return;
    for (let e = 1; e <= extra; e++) {
      const t = e / (extra + 1);
      const ring = rings[i]!.map((a, k): Vec2 => {
        const b = rings[i + 1]![k]!;
        return [hermite(a[0], b[0], knot(i, k, 0, 1) * h, knot(i + 1, k, 0, -1) * h, t), hermite(a[1], b[1], knot(i, k, 1, 1) * h, knot(i + 1, k, 1, -1) * h, t)];
      });
      rows.push({ z: s.z + h * t, ring, section: i, hard: false });
    }
  });
  return rows;
}

/** Cuts a wheel opening through both flanks and lines it, so the cut fits the skin exactly. */
function wheelArch(p: Pen, sub: ReturnType<typeof record>, { z, y, r, depth = 0.3, lining = 'black' }: NonNullable<LoftOptions['arches']>[number]): void {
  p.need('arches.r', r, 'arches.depth', depth);
  const sides = p.lod === 0 ? 28 : 12;
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const { buf } of sub.meshes) buf.expand(box, Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0));
  const inner = Math.max(0.05, Math.max(-box[0]!, box[3]!) - depth);
  // The opening is a prism with `sides` faces round the wheel axis; its corners lie on the circle.
  const reach = r * Math.cos(Math.PI / sides);
  const faces = Array.from({ length: sides }, (_, i) => {
    const a = (TAU * (i + 0.5)) / sides, n: Vec3 = [0, Math.sin(a), Math.cos(a)];
    return { n, d: n[1] * y + n[2] * z + reach };
  });
  const edges: Array<[Vec3, Vec3]> = [];
  let cutAway = 0;
  for (const side of [1, -1]) {
    const removed: Array<{ buf: (typeof sub.meshes)[number]['buf']; tris: number[] }> = [];
    for (const m of sub.meshes) {
      const kept: number[] = [];
      let left: ArrayLike<number> = m.tris;
      for (const plane of [{ n: [-side, 0, 0] as Vec3, d: -inner }, ...faces]) {
        const { front, back } = cut(m.buf, left, plane);
        for (const v of front) kept.push(v);
        left = back;
      }
      m.tris = kept;
      removed.push({ buf: m.buf, tris: Array.from(left) });
      cutAway += left.length;
    }
    edges.push(...rim(removed, () => true));
  }
  if (!cutAway) {
    p.doubt(`the wheel arch at z = ${z}, y = ${y} with r = ${r} does not touch the skin`);
    return;
  }
  const onCircle = (q: Vec3): boolean => Math.hypot(q[1] - y, q[2] - z) > reach - 1e-3;
  // The end wall reaches down to where the floor was cut; without a floor it is a whole disc.
  const cutLine = edges.flat().filter((q) => Math.abs(q[0]) < inner + 1e-4);
  const floorAt = (side: number, at: number): number => {
    const line = cutLine.filter((q) => q[0] * side > 0).sort((a, b) => a[2] - b[2]);
    const i = line.findIndex((q) => q[2] > at);
    if (!line.length) return -Infinity;
    if (i <= 0) return (i < 0 ? line[line.length - 1]! : line[0]!)[1];
    const [a, b] = [line[i - 1]!, line[i]!];
    return a[1] + ((b[1] - a[1]) * (at - a[2])) / (b[2] - a[2]);
  };
  const wall = record(p, () => {
    p.setMaterial(lining);
    for (const [a, b] of edges) {
      const side = Math.sign(a[0] + b[0]);
      // Only the edge along the skin; edges along the floor would fold back on themselves.
      if (!onCircle(a) || !onCircle(b) || Math.abs(a[0]) < inner + 1e-4 || Math.abs(b[0]) < inner + 1e-4) continue;
      const a1: Vec3 = [side * inner, a[1], a[2]], b1: Vec3 = [side * inner, b[1], b[2]];
      // The rim runs counter-clockwise round the removed skin seen from outside, so the lining goes the same way inwards.
      quad(p, a, b, b1, a1);
    }
    for (const side of [1, -1]) {
      const disc = Array.from({ length: sides }, (_, i): Vec3 => {
        const a = (TAU * (side > 0 ? -i : i)) / sides, at = z + r * Math.cos(a);
        return [side * inner, Math.max(floorAt(side, at), y + r * Math.sin(a)), at];
      });
      // Fan from the crown: from there every corner can be seen, the lowered ones as well.
      const crown = Math.round((side > 0 ? 3 : 1) * (sides / 4));
      for (let i = 1; i < sides - 1; i++) {
        const [a, b, c] = [disc[crown]!, disc[(crown + i) % sides]!, disc[(crown + i + 1) % sides]!];
        if (Math.abs((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1])) > 1e-7) tri(p, a, b, c);
      }
    }
  });
  sub.meshes.push(...wall.meshes);
}
