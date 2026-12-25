import type { ModelBuilderApi, Vec3 } from '@contracts';
import { hash2 } from '../../core/math/rng.ts';
import { clamp, smoothstep } from '../../core/math/scalar.ts';
import { noise } from './noise.ts';
import { PlanLine, type LinePoint } from './plan-line.ts';
import type { Course, Masonry } from './styles.ts';

/** A hole or a niche in a wall face. */
export interface WallOpening {
  /** Middle, measured along the wall from its left end seen from outside. */
  s: number;
  /** Sill, absolute height in the frame of the wall. */
  y: number;
  w: number;
  h: number;
  shape?: 'round' | 'rect';
  /** `dark` a window into a dark room, `through` a passage, `blind` a filled-up arch. */
  kind?: 'dark' | 'through' | 'blind';
  /** Depth of the reveal. Default 0.7 m; a passage always goes through. */
  depth?: number;
  /** Width of the brick arch around it. 0 = none. */
  ring?: number;
}

/** Everything `drawWall` needs; `curtainWall` and the towers fill it in. */
export interface WallSpec {
  line: PlanLine;
  /** Height of the crest at `s`, absolute. */
  top: (s: number) => number;
  style: Masonry;
  thickness: number;
  /** Inward lean of the outer face per metre of height. */
  batter?: number;
  /** Height where the lean and the courses start. Default 0. */
  datum?: number;
  /** The wall reaches this far below the ground. */
  footing?: number;
  openings?: readonly WallOpening[];
  /** 0..1: how much of the facing has fallen off. */
  worn?: number;
  /** Length of one patch at the highest detail. */
  cell?: number;
  /** Stretches with short columns, for ragged breaches. */
  fine?: ReadonlyArray<readonly [from: number, to: number]>;
  /** Leaves the inner face out: the inside of closed towers. */
  hollow?: boolean;
  seed?: number;
}

interface Batch { mat: string; tint: string; ao: number; p: number[]; n: number[]; uv: number[]; i: number[] }
interface Column { s: number; before: LinePoint; after: LinePoint; /** How far the joint may move from course to course, so that stones interlock. 0 = fixed. */ slack: number }
/** A corner of a patch. */
interface Node { p: Vec3; n: Vec3; s: number }
interface Row { y0: number; y1: number; course: Course; id: number }

/** Quads collected by surface, so that a wall of a thousand patches is written in a dozen calls. */
class Batches {
  readonly #all = new Map<string, Batch>();

  quad(course: Course, tint: string, ao: number, corners: readonly Vec3[], normals: readonly Vec3[], uv: ReadonlyArray<readonly [number, number]>): void {
    const key = `${course.mat}${tint}${ao}`, k = course.uv ?? 1;
    let q = this.#all.get(key);
    if (!q) this.#all.set(key, (q = { mat: course.mat, tint, ao, p: [], n: [], uv: [], i: [] }));
    const at = q.p.length / 3;
    for (let c = 0; c < corners.length; c++) {
      q.p.push(...corners[c]!);
      q.n.push(...normals[c]!);
      q.uv.push(uv[c]![0] * k, uv[c]![1] * k);
    }
    for (let c = 2; c < corners.length; c++) if (area(corners[0]!, corners[c - 1]!, corners[c]!) > 1e-5) q.i.push(at, at + c - 1, at + c);
  }

  write(b: ModelBuilderApi): void {
    for (const q of this.#all.values()) if (q.i.length) b.mat(q.mat, q.tint).ao(q.ao).mesh(q.p, q.i, { normals: q.n, uvs: q.uv });
    b.ao(1);
  }
}

function area(a: Vec3, b: Vec3, c: Vec3): number {
  const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return (uy * vz - uz * vy) ** 2 + (uz * vx - ux * vz) ** 2 + (ux * vy - uy * vx) ** 2;
}

/**
 * Draws a wall along a plan line: outer and inner face in level courses that follow the ground and the broken crest, the crest, the
 * ends, the openings with their reveals. Patches differ in colour and depth, fallen facing shows the core, single blocks stand proud.
 */
export function drawWall(b: ModelBuilderApi, w: WallSpec): void {
  const { line, top, style, thickness } = w, { batter = 0, datum = 0, footing = 0.8, worn = 0.2, seed = 0 } = w, lod = b.lod;
  const holes = (w.openings ?? []).filter((o) => lod === 0 || (o.w >= 1.6 && (lod === 1 || (o.kind === 'through' && o.w > 2.4))));
  const reach = holes.map((o) => ({ ...o, a: o.s - o.w / 2, b: o.s + o.w / 2 }));
  const cell = lod === 0 ? w.cell ?? 1.15 : lod === 1 ? Math.max(6, (w.cell ?? 1) * 4) : 24;
  const columns = columnsOf(line, cell, reach, lod, w.fine ?? []);
  const out = (s: number, y: number): number => {
    let d = -batter * (y - datum);
    if (lod > 0) return d;
    let calm = 1;
    for (const o of reach) calm = Math.min(calm, smoothstep(0.2, 1.4, Math.hypot(Math.max(0, o.a - s, s - o.b), Math.max(0, o.y - y, y - o.y - o.h))));
    d += calm * style.bump * 2 * (noise(s / 2.3, y / 1.9, seed) + 0.5 * noise(s / 0.9, y / 0.8, seed + 1) - 0.75);
    return d - 0.34 * calm * fallen(s, y);
  };
  const edge = 0.86 - worn * 0.42;
  const fallen = (s: number, y: number): number => {
    const large = worn <= 0 ? 0 : noise(s / 5.5, (y - datum) / 3.4, seed + 2) * 0.78;
    return large + 0.22 < edge ? 0 : smoothstep(edge, edge + 0.09, large + noise(s / 1.5, y / 1.3, seed + 3) * 0.22);
  };
  const ground = columns.map((c) => c.before.y - footing), crest = columns.map((c) => Math.max(top(c.s), c.before.y - footing));
  const rows = rowsOf(style, datum, Math.min(...ground), Math.max(...crest), lod);
  const coarse = lod === 0 ? rowsOf(style, datum, Math.min(...ground), Math.max(...crest), 1) : rows;
  const batches = new Batches();
  const wave = (s: number, row: number, y: number): number => (lod === 0 ? y + style.bump * 1.6 * (noise(s / 3.1, row * 1.7, seed + 4) - 0.5) : y);

  const place = (p: LinePoint, o: number, y: number): Vec3 => [p.x + p.mx * o, y, p.z + p.mz * o];
  const normal = (p: LinePoint, s: number, y: number): Vec3 => {
    if (lod > 0) return [p.nx, batter, p.nz];
    const e = 0.45, ds = (out(s + e, y) - out(s - e, y)) / (2 * e), dy = (out(s, y + e) - out(s, y - e)) / (2 * e);
    return [p.nx - p.tx * ds, -dy, p.nz - p.tz * ds];
  };

  // Upright joints move from course to course; not where the facing has fallen, there the courses must meet exactly.
  const joint = (i: number, r: Row): number => {
    const c = columns[i]!;
    if (lod > 0 || !c.slack || worn > 0 && noise(c.s / 5.5, ((r.y0 + r.y1) / 2 - datum) / 3.4, seed + 2) * 0.78 + 0.22 > edge) return c.s;
    return c.s + c.slack * (2 * hash2(i, r.id, seed + 9) - 1);
  };
  const corner = (i: number, side: 0 | 1, s: number, y: number, back: number): Node => {
    const c = columns[i]!, p = s !== c.s ? line.at(s) : side ? c.after : c.before;
    return { p: place(p, out(s, y) - back, y), n: normal(p, s, y), s };
  };

  const face = (inner: boolean): void => {
    for (let i = 0; i + 1 < columns.length; i++) {
      const [A, B] = [columns[i]!, columns[i + 1]!], mid = (A.s + B.s) / 2;
      for (const [la, lb, ha, hb] of spans(reach, A.s, B.s, mid, [ground[i]!, ground[i + 1]!, crest[i]!, crest[i + 1]!], inner)) for (const r of inner ? coarse : rows) {
        const sa = inner ? A.s : joint(i, r), sb = inner ? B.s : joint(i + 1, r);
        const y00 = clamp(inner ? r.y0 : wave(sa, r.id, r.y0), la, ha), y01 = clamp(inner ? r.y1 : wave(sa, r.id + 1, r.y1), la, ha);
        const y10 = clamp(inner ? r.y0 : wave(sb, r.id, r.y0), lb, hb), y11 = clamp(inner ? r.y1 : wave(sb, r.id + 1, r.y1), lb, hb);
        if (y01 - y00 < 1e-3 && y11 - y10 < 1e-3) continue;
        const y = (y00 + y01 + y10 + y11) / 4, foot = y - (A.before.y + B.before.y) / 2;
        const gone = !inner && lod === 0 && fallen(mid, y) > 0.5, course = gone ? style.core : r.course;
        // Neighbouring patches often share a colour: larger areas of one repair.
        const pick = noise(mid / 4, y / 2.2, seed + 8) * 0.65 + hash2(i, r.id, seed) * 0.35;
        const tint = course.tints[Math.floor(pick * course.tints.length * 0.999)]!;
        const ao = foot < 1 ? 0.76 : gone ? 0.84 : lod === 0 && hash2(i * 7, r.id, seed) > 0.8 ? 0.9 : 1;
        const uv = [[A.s, y00], [B.s, y10], [B.s, y11], [A.s, y01]] as const;
        if (inner) {
          const n: Vec3 = [-A.after.nx, 0, -A.after.nz], m: Vec3 = [-B.before.nx, 0, -B.before.nz];
          batches.quad(course, tint, ao, [place(B.before, -thickness, y10), place(A.after, -thickness, y00), place(A.after, -thickness, y01), place(B.before, -thickness, y11)], [m, n, n, m], [uv[1], uv[0], uv[3], uv[2]]);
        } else {
          // Along openings and the crest a patch keeps to its column. The foot of every course tucks in behind the head of the one below.
          const tuck = lod === 0 && !gone ? 0.03 : 0, free = (s: number, own: number, y: number, l: number, h: number): number => (y > l + 1e-3 && y < h - 1e-3 ? s : own);
          const low = (y: number, l: number, h: number): number => (tuck && y > l + 0.1 && y < h ? tuck : 0), da = low(y00, la, ha), db = low(y10, lb, hb);
          const q = [corner(i, 1, free(sa, A.s, y00, la, ha), y00 - da, da), corner(i + 1, 0, free(sb, B.s, y10, lb, hb), y10 - db, db), corner(i + 1, 0, free(sb, B.s, y11, lb, hb), y11, 0), corner(i, 1, free(sa, A.s, y01, la, ha), y01, 0)];
          batches.quad(course, tint, ao, q.map((c) => c.p), q.map((c) => c.n), q.map((c, k) => [c.s, uv[k]![1]] as const));
        }
      }
      // Crest.
      const [ya, yb] = [crest[i]!, crest[i + 1]!], [pa, pb] = [place(A.after, out(A.s, ya), ya), place(B.before, out(B.s, yb), yb)], [qa, qb] = [place(A.after, -thickness, ya), place(B.before, -thickness, yb)];
      const tint = style.core.tints[0]!, slope = (yb - ya) / Math.max(0.01, B.s - A.s), up: Vec3 = [-A.after.tx * slope, 1, -A.after.tz * slope], v = [0, thickness] as const;
      batches.quad(style.core, tint, 1, [pa, pb, qb, qa], [up, up, up, up], [[A.s, v[0]], [B.s, v[0]], [B.s, v[1]], [A.s, v[1]]]);
    }
  };
  face(false);
  if (!w.hollow) face(true);
  if (!line.closed) for (const end of [0, 1] as const) {
    const i = end ? columns.length - 1 : 0, c = columns[i]!, p = end ? c.before : c.after, n: Vec3 = end ? [p.tx, 0, p.tz] : [-p.tx, 0, -p.tz];
    for (const r of coarse) {
      const [y0, y1] = [clamp(r.y0, ground[i]!, crest[i]!), clamp(r.y1, ground[i]!, crest[i]!)];
      if (y1 - y0 < 1e-3) continue;
      const q = [place(p, out(c.s, y0), y0), place(p, -thickness, y0), place(p, -thickness, y1), place(p, out(c.s, y1), y1)], t = [[0, y0], [thickness, y0], [thickness, y1], [0, y1]] as const;
      batches.quad(r.course, r.course.tints[0]!, 0.95, end ? q : [q[1]!, q[0]!, q[3]!, q[2]!], [n, n, n, n], end ? t : [t[1], t[0], t[3], t[2]]);
    }
  }
  batches.write(b);
  for (const o of reach) drawOpening(b, w, o, out);
  // Small windows from far away: a dark spot, no hole.
  if (lod === 1) for (const o of w.openings ?? []) if (o.w < 1.6 && o.w > 0.5 && o.kind !== 'blind') b.mat('black', '#2a2621').at(line.frame(o.s, o.y, out(o.s, o.y + o.h / 2) + 0.05), () => void b.quad([o.w / 2, 0, 0], [-o.w / 2, 0, 0], [-o.w / 2, o.h, 0], [o.w / 2, o.h, 0]));
  if (lod === 0 && style.density > 0) proudBlocks(b, w, reach, out);
}

/** Cuts the line into columns: even steps, corners, the sides and the arch of every opening. */
function columnsOf(line: PlanLine, cell: number, holes: ReadonlyArray<WallOpening & { a: number; b: number }>, lod: number, fine: NonNullable<WallSpec['fine']>): Column[] {
  const marks = new Set<number>(line.corners);
  for (let i = 0; i + 1 < line.corners.length; i++) {
    const [a, b] = [line.corners[i]!, line.corners[i + 1]!], n = Math.max(1, Math.round((b - a) / cell));
    for (let k = 1; k < n; k++) {
      const s = a + ((b - a) * k) / n;
      if (!holes.some((o) => s > o.a - 0.35 && s < o.b + 0.35)) marks.add(s);
    }
  }
  const fixed = new Set<number>();
  if (lod === 0) for (const [from, to] of fine) for (let s = Math.max(0.3, from); s < Math.min(to, line.length - 0.3); s += 0.55) if (!holes.some((o) => s > o.a - 0.3 && s < o.b + 0.3)) marks.add(s), fixed.add(s);
  for (const o of holes) {
    const n = o.shape === 'rect' ? 1 : lod === 0 ? (o.w > 1.2 ? 8 : 4) : lod === 1 ? 4 : 2;
    for (let k = 0; k <= n; k++) {
      const s = clamp(n === 1 ? (k ? o.b : o.a) : o.s - (o.w / 2) * Math.cos((Math.PI * k) / n), 0, line.length);
      marks.add(s);
      fixed.add(s);
    }
  }
  const all = [...marks].sort((p, q) => p - q).filter((s, i, q) => i === 0 || s - q[i - 1]! > 1e-4);
  return all.map((s, i) => {
    const seam = line.closed && (s < 1e-6 || s > line.length - 1e-6);
    const before = line.at(seam ? line.length : s, -1), after = line.at(seam ? 0 : s, 1), sharp = before.nx * after.nx + before.nz * after.nz < 0.999;
    // Never past the middle to a neighbour, or patches would fold over.
    const slack = sharp || seam || i === 0 || i === all.length - 1 || fixed.has(s) ? 0 : 0.42 * Math.min(s - all[i - 1]!, all[i + 1]! - s);
    return { s, before, after, slack };
  });
}

/** Level layers between two heights; tall courses are divided near the player. */
function rowsOf(style: Masonry, datum: number, low: number, high: number, lod: number): Row[] {
  if (lod === 2) return [{ y0: low - 1, y1: high + 1, course: style.far, id: 0 }];
  const period = style.courses.reduce((h, c) => h + c.h, 0), rows: Row[] = [];
  let y = datum + Math.floor((low - datum) / period) * period, id = 0;
  while (y < high) for (const course of style.courses) {
    const n = lod === 0 ? Math.max(1, Math.round(course.h / 0.85)) : 1;
    for (let k = 0; k < n; k++) rows.push({ y0: y + (course.h * k) / n, y1: y + (course.h * (k + 1)) / n, course, id: id++ });
    y += course.h;
  }
  return rows.filter((r) => r.y1 > low - 1 && r.y0 < high + 1);
}

/** Lower edge of an arch at `s`. */
function soffit(o: WallOpening, s: number): number {
  if (o.shape === 'rect') return o.y + o.h;
  const r = o.w / 2;
  return o.y + o.h - r + Math.sqrt(Math.max(0, r * r - (s - o.s) ** 2));
}

/** Pieces of masonry in one column, above and below its openings: heights left low, right low, left high, right high. */
function* spans(holes: ReadonlyArray<WallOpening & { a: number; b: number }>, sa: number, sb: number, mid: number, [la, lb, ha, hb]: readonly [number, number, number, number], inner: boolean): Generator<[number, number, number, number]> {
  const here = holes.filter((o) => mid > o.a && mid < o.b && (!inner || o.kind === 'through')).sort((p, q) => p.y - q.y);
  let [a, b] = [la, lb];
  for (const o of here) {
    if (o.y > Math.min(a, b)) yield [a, b, Math.min(o.y, ha), Math.min(o.y, hb)];
    [a, b] = [soffit(o, sa), soffit(o, sb)];
  }
  if (ha > a || hb > b) yield [Math.min(a, ha), Math.min(b, hb), ha, hb];
}

/** Reveals, the dark room or the filling behind an opening, and its brick arch. */
function drawOpening(b: ModelBuilderApi, w: WallSpec, o: WallOpening, out: (s: number, y: number) => number): void {
  const { line, style } = w, kind = o.kind ?? 'dark', r = o.w / 2, spring = o.y + o.h - (o.shape === 'rect' ? 0 : r), n = o.shape === 'rect' ? 0 : b.lod === 0 ? (o.w > 1.2 ? 8 : 4) : b.lod === 1 ? 4 : 2;
  const depth = kind === 'through' ? w.thickness : kind === 'blind' ? 0.22 : o.depth ?? 0.7;
  // Outline seen from outside: left foot, over the arch, right foot.
  const rim: Array<[number, number]> = [[o.s - r, o.y], ...Array.from({ length: n + 1 }, (_, k): [number, number] => [o.s - r * Math.cos((Math.PI * k) / Math.max(1, n)), spring + r * Math.sin((Math.PI * k) / Math.max(1, n))]), [o.s + r, o.y]];
  if (n === 0) rim.splice(1, 1, [o.s - r, spring], [o.s + r, spring]);
  const clean = rim.filter(([s, y], i) => i === 0 || Math.hypot(s - rim[i - 1]![0], y - rim[i - 1]![1]) > 1e-3);
  const front = ([s, y]: readonly [number, number]): Vec3 => line.point(s, y, out(s, y)), back = ([s, y]: readonly [number, number]): Vec3 => line.point(s, y, kind === 'through' ? -depth : out(s, y) - depth);
  b.mat(style.arch.mat, style.arch.tints[0]).ao(0.72);
  for (let i = 0; i + 1 < clean.length; i++) b.quad(front(clean[i + 1]!), front(clean[i]!), back(clean[i]!), back(clean[i + 1]!));
  if (kind !== 'through') {
    b.mat(style.courses[0]!.mat, style.courses[0]!.tints[1]);
    b.quad(front(clean[0]!), front(clean[clean.length - 1]!), back(clean[clean.length - 1]!), back(clean[0]!));
    if (kind === 'dark') b.mat('black', '#1c1915');
    b.ao(kind === 'dark' ? 0.4 : 0.85);
    const c: [number, number] = [o.s, Math.min(spring, o.y + o.h * 0.5)];
    const closed = [...clean, clean[0]!];
    for (let i = 0; i + 1 < closed.length; i++) b.tri(back(c), back(closed[i + 1]!), back(closed[i]!));
  }
  b.ao(1);
  const ring = o.ring ?? (o.shape === 'rect' ? 0 : Math.min(0.55, 0.18 + o.w * 0.12));
  if (ring <= 0 || b.lod > 0 || n === 0) return;
  const m = Math.max(6, Math.round(o.w * 4)), spot = (rad: number, a: number, lift: number): Vec3 => {
    const s = o.s - rad * Math.cos(a), y = spring + rad * Math.sin(a);
    return line.point(s, y, out(clamp(s, 0, line.length), y) + lift);
  };
  for (let k = 0; k < m; k++) {
    // Voussoirs of two colours; the ends stay a little ragged.
    const [a0, a1] = [(Math.PI * k) / m, (Math.PI * (k + 1)) / m], R = r + ring * (0.9 + 0.2 * hash2(k, Math.round(o.s * 10), 3));
    b.mat(style.arch.mat, style.arch.tints[k % style.arch.tints.length]);
    b.quad(spot(r, a0, 0.05), spot(r, a1, 0.05), spot(R, a1, 0.05), spot(R, a0, 0.05));
    b.quad(spot(R, a0, 0.05), spot(R, a1, 0.05), spot(R, a1, -0.12), spot(R, a0, -0.12));
    b.quad(spot(r, a1, 0.05), spot(r, a0, 0.05), spot(r, a0, -0.02), spot(r, a1, -0.02));
  }
}

/** Single stones that stand out of the face, and quoins at sharp corners. */
function proudBlocks(b: ModelBuilderApi, w: WallSpec, holes: ReadonlyArray<WallOpening & { a: number; b: number }>, out: (s: number, y: number) => number): void {
  const { line, style, seed = 0 } = w, blocks = style.courses.find((c) => c.mat !== 'brick-old' && c.mat !== 'brick')!;
  const stone = (s: number, y: number, l: number, h: number, lift: number, tint: string): void => {
    if (y + h > w.top(s) - 0.1 || y < line.at(s).y - 0.3 || holes.some((o) => s > o.a - l && s < o.b + l && y > o.y - h - 0.5 && y < o.y + o.h + 0.6)) return;
    b.mat(blocks.mat, tint).uvScale(0.8).at(line.frame(s, y, out(s, y + h / 2) + lift), () => void b.at({ rz: b.random(-0.02, 0.02) }, () => void b.box(l, h, 0.3, { z: 0.15, skip: 'kb', taper: [0.96, 1] })));
  };
  const low = Math.min(...line.corners.map((s) => line.at(s).y)), n = Math.min(900, Math.round(line.length * (w.top(line.length / 2) - low) * style.density));
  for (let i = 0; i < n; i++) {
    const s = hash2(i, 1, seed + 20) * line.length, y = low + hash2(i, 2, seed + 20) * (w.top(s) - low), size = 0.55 + hash2(i, 3, seed + 20) * 0.7;
    // Only on whole facing, on the level of a course.
    stone(s, Math.round(y / 0.3) * 0.3, size * 0.62, size * 0.36, 0.02 + 0.06 * hash2(i, 4, seed), style.blocks[i % style.blocks.length]!);
  }
  // Loose stones on the broken crest.
  for (const [from, to] of w.fine ?? []) for (let s = Math.max(0.4, from); s < Math.min(to, line.length - 0.4); s += 0.38) {
    const size = 0.28 + hash2(Math.round(s * 50), 5, seed) * 0.45, across = hash2(Math.round(s * 50), 6, seed) * (w.thickness - 0.5), brick = hash2(Math.round(s * 50), 7, seed) > 0.7;
    b.mat(brick ? 'brick-old' : blocks.mat, brick ? '#94583f' : style.blocks[Math.round(s * 9) % style.blocks.length]).uvScale(0.8);
    b.at(line.frame(s, Math.min(w.top(s), w.top(s - 0.3), w.top(s + 0.3)) - size * 0.3, -0.25 - across), () => void b.at({ ry: b.random(-0.5, 0.5), rz: b.random(-0.25, 0.25), rx: b.random(-0.2, 0.2) }, () => void b.box(size * 1.2, size * 0.7, size, { skip: 'b', taper: [0.9, 0.85] })));
  }
  line.corners.forEach((s, c) => {
    if (!line.closed && (c === 0 || c === line.corners.length - 1) || (line.closed && c === line.corners.length - 1)) return;
    const [p, q] = [line.at(s || line.length, -1), line.at(s, 1)];
    // Outer corners only, and sharp ones.
    if (p.nx * q.nx + p.nz * q.nz > 0.6 || p.tx * q.nx + p.tz * q.nz < 0) return;
    for (let y = p.y + 0.1; y < w.top(s) - 0.6; y += 0.5) {
      if (hash2(c, Math.round(y * 10), seed) < 0.35) continue;
      const long = hash2(c, Math.round(y * 10), seed + 1) > 0.5, o = out(s, y) + 0.05, l = long ? 1.1 : 0.6, d = long ? 0.6 : 1.1;
      b.mat(blocks.mat, style.blocks[Math.floor(hash2(c, y, seed) * style.blocks.length)]).uvScale(0.8);
      b.at({ x: q.x + q.mx * o, y, z: q.z + q.mz * o, ry: Math.atan2(-q.nx, -q.nz) }, () => void b.box(l, 0.46, d, { x: -l / 2, z: d / 2, skip: 'kb' }));
    }
  });
}

/** Collision boxes along a wall, with the passages left open. */
export function collideWall(b: ModelBuilderApi, w: WallSpec): void {
  const { line, top, thickness } = w, footing = w.footing ?? 0.8, gaps = (w.openings ?? []).filter((o) => o.kind === 'through');
  const marks = [...line.corners, ...gaps.flatMap((o) => [o.s - o.w / 2, o.s + o.w / 2])];
  for (let i = 0; i + 1 < line.corners.length; i++) {
    const [a, e] = [line.corners[i]!, line.corners[i + 1]!], n = Math.ceil((e - a) / 5);
    for (let k = 1; k < n; k++) marks.push(a + ((e - a) * k) / n);
  }
  marks.sort((p, q) => p - q);
  const box = (s: number, l: number, y0: number, y1: number): void => {
    if (y1 - y0 > 0.2) b.at(line.frame(s, y0, -thickness / 2), () => void b.collideBox(l, y1 - y0, thickness));
  };
  for (let i = 0; i + 1 < marks.length; i++) {
    const [a, e] = [marks[i]!, marks[i + 1]!], mid = (a + e) / 2;
    if (e - a < 0.05) continue;
    const low = Math.min(line.at(a).y, line.at(e, -1).y) - footing, high = (top(a) + top(e) + top(mid)) / 3, here = gaps.filter((o) => Math.abs(mid - o.s) < o.w / 2).sort((p, q) => p.y - q.y);
    let y = low;
    for (const o of here) {
      box(mid, e - a, y, o.y);
      y = o.y + o.h - o.w * 0.1;
    }
    box(mid, e - a, y, high);
  }
}
