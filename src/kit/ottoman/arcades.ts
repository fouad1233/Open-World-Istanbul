import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { archRing, littleDome } from './domes.ts';
import { type Parts, withParts } from './parts.ts';
import { archCurve, CORNICE, moulding, rectOutline } from './shapes.ts';

/** The two stones of Ottoman arches. */
export const VOUSSOIRS: readonly [string, string] = ['#e6dfcf', '#b07a68'];

/** Height, stone and capital of a column. */
export interface ColumnOptions {
  h: number;
  /** Radius of the shaft. Default h / 16. */
  r?: number;
  shaft?: string;
  tint?: string;
  /** `muqarnas` classical, `lozenge` plain faceted, `corinthian` for the 19th century. */
  capital?: 'muqarnas' | 'lozenge' | 'corinthian';
}

/** Marble column with bronze collars and a stalactite capital; carries an arch from its square top. */
export function column(b: ModelBuilderApi, o: ColumnOptions): void {
  const { h } = o, r = o.r ?? h / 16, cap = r * 2.3, base = r * 1.1;
  b.at(0, 0, 0, () => {
    b.collideCylinder(r * 1.2, h);
    b.mat(o.shaft ?? 'marble', o.tint);
    const slight = h < 4.2;
    if (b.lod > 0) return void b.lathe([[r, 0], [r * 0.9, h - cap], [r * 1.7, h]], { segments: 4, caps: false });
    b.lathe([[r * 1.5, 0], [r * 1.5, base * 0.35], [r * 1.2, base * 0.6], [r, base]], { segments: slight ? 6 : 8, caps: false });
    b.lathe([[r, base], [r * 0.88, h - cap]], { segments: slight ? 6 : 10, caps: false });
    if (!slight) b.mat('brass', '#8f7440').cylinder(r * 1.07, r * 0.22, { y: base, segments: 8, caps: false }).cylinder(r * 0.98, r * 0.22, { y: h - cap - r * 0.1, segments: 8, caps: false });
    b.mat('marble');
    const y = h - cap;
    if (o.capital === 'corinthian') {
      b.lathe([[r * 0.88, y], [r * 0.95, y + cap * 0.5], [r * 1.45, y + cap * 0.86]], { segments: 10, caps: false });
      for (const [k, w, top] of [[0, 0.42, 0.45], [0.5, 0.5, 0.8]] as const) b.ring(6, r * 0.92, () => {
        b.quad([w * r, y, -0.01], [-w * r, y, -0.01], [-w * r * 0.7, y + cap * top * 0.8, -r * 0.35], [w * r * 0.7, y + cap * top * 0.8, -r * 0.35]);
        b.tri([w * r * 0.7, y + cap * top * 0.8, -r * 0.35], [-w * r * 0.7, y + cap * top * 0.8, -r * 0.35], [0, y + cap * top, -r * 0.7]);
      }, { start: Math.PI / 2 + k * (Math.PI / 3) });
      b.box(r * 3.1, cap * 0.14, r * 3.1, { y: h - cap * 0.14 });
      return;
    }
    // Eight-sided neck to a square top through one or two rows of facets.
    const rows = o.capital === 'lozenge' || slight ? 1 : 2, n = 8;
    const ring = (t: number): Vec3[] => Array.from({ length: n }, (_, i): Vec3 => {
      const a = (i / n) * Math.PI * 2, sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
      const R = r * (0.9 + 0.62 * t) * (1 + (sq - 1) * t);
      return [R * Math.cos(a), y + cap * 0.82 * t, -R * Math.sin(a)];
    });
    for (let k = 0; k < rows; k++) {
      const [low, high] = [ring(k / rows), ring((k + 1) / rows)];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, [A, B, C, D] = [low[i]!, low[j]!, high[j]!, high[i]!];
        if (slight) {
          b.ao(0.85).tri(A, B, D).ao(0.95).tri(B, C, D);
          continue;
        }
        const m: Vec3 = [(A[0] + B[0]) / 2 * 0.97, (A[1] + C[1]) / 2, (A[2] + B[2]) / 2 * 0.97];
        b.ao(0.75).tri(A, B, m).tri(B, C, m).tri(D, A, m).ao(0.9).tri(C, D, m);
      }
    }
    b.ao(1).box(r * 3.05, cap * 0.18, r * 3.05, { y: h - cap * 0.18 });
  });
}

/** Masonry of one arch. */
export interface ArchBayOptions {
  /** Centre to centre of the supports. */
  bay: number;
  /** Clear width of the arch. */
  w: number;
  /** Height of the crown above the feet. Default 0.56 w. */
  rise?: number;
  /** Height of the masonry above the feet. */
  top: number;
  depth: number;
  colors?: readonly [string, string] | null;
  stone?: string;
  /** Draw the inner side too. Default true. */
  back?: boolean;
}

/** One pointed arch of an arcade; y = 0 is the springing line on top of the columns. */
export function archBay(b: ModelBuilderApi, o: ArchBayOptions): void {
  const rise = o.rise ?? o.w * 0.56, { w, bay, top, depth } = o, z = depth / 2, H = bay / 2;
  b.at(0, 0, 0, () => {
    b.mat(o.stone ?? 'limestone-pale');
    const curve = archCurve(w, rise, b.lod ? 4 : bay < 3 ? 8 : 14);
    const outline: Vec2[] = [[H, 0], ...curve, [-H, 0], [-H, top], [H, top]];
    b.polygon(outline.map(([x, y]): Vec3 => [x, y, -z]));
    if (o.back !== false) b.polygon(outline.map(([x, y]): Vec3 => [-x, y, z]));
    b.ao(0.8);
    for (let i = 0; i < curve.length - 1; i++) {
      const [p, q] = [curve[i]!, curve[i + 1]!];
      b.quad([p[0], p[1], z], [q[0], q[1], z], [q[0], q[1], -z], [p[0], p[1], -z]);
    }
    b.ao(1);
    if (b.detail && o.colors !== null) {
      b.mat('marble');
      archRing(b, w, rise, 0, Math.min(0.42, (bay - w) * 0.6 + 0.12), -z - 0.015, 13, o.colors ?? VOUSSOIRS);
    }
  });
}

/** Row of arches. */
export interface ArcadeOptions {
  bays: number;
  bay: number;
  /** Height of the columns. */
  columnH: number;
  /** Height of the wall top above the ground. */
  top: number;
  depth?: number;
  colors?: readonly [string, string] | null;
  capital?: ColumnOptions['capital'];
  stone?: string;
  shaft?: string;
  /** Columns at both ends too. Default true. */
  ends?: boolean;
  /** Middle bay wider and higher by this factor. */
  middle?: number;
  tieRods?: boolean;
}

/** Row of pointed arches on columns, centred on x, looking to -Z; the middle of its thickness lies on z = 0. */
export function arcade(b: ModelBuilderApi, o: ArcadeOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const { bays, bay, columnH, top } = o, depth = o.depth ?? 0.75, r = Math.min(columnH / 15, bay / 9);
    const w = bay - r * 3, key = [bay, columnH, top, depth, o.stone, o.capital, o.shaft].join();
    if (b.lod === 2) return void b.mat(o.stone ?? 'limestone-pale').quad([(bays * bay) / 2, columnH * 1.2, -depth / 2], [(-bays * bay) / 2, columnH * 1.2, -depth / 2], [(-bays * bay) / 2, top, -depth / 2], [(bays * bay) / 2, top, -depth / 2]);
    for (let i = 0; i < bays; i++) {
      const x = (i - (bays - 1) / 2) * bay;
      parts.add(`arch${key}`, { x, y: columnH, z: 0 }, (p) => {
        archBay(p, { bay, w, top: top - columnH, depth, rise: Math.min(w * 0.56, top - columnH - 0.25), colors: o.colors, stone: o.stone });
        if (p.detail && o.tieRods !== false) p.mat('iron-black').box(w, 0.06, 0.06, { y: 0.1 });
      });
    }
    for (let i = o.ends === false ? 1 : 0; i <= bays - (o.ends === false ? 1 : 0); i++) {
      // Every third shaft is of darker stone, as in the re-used antique columns.
      const dark = i % 3 === 1;
      parts.add(`col${key}${dark}`, { x: (i - bays / 2) * bay, z: 0 }, (p) => column(p, { h: columnH, r, capital: o.capital, shaft: o.shaft ?? (dark ? 'granite' : 'marble'), tint: dark && !o.shaft ? '#a8a29a' : undefined }));
    }
  });
}

/** Row of domed bays in front of a building. */
export interface PorticoOptions {
  bays: number;
  bay: number;
  depth: number;
  columnH?: number;
  /** Top of the walls. Default column + 0.75 bay. */
  top?: number;
  /** Arches at both short sides. Default true. */
  sides?: boolean;
  /** Radius of the domes. Default 0.4 of the smaller side of a bay. */
  domeR?: number;
  /** The middle dome sits higher. Default true. */
  middle?: boolean;
  capital?: ColumnOptions['capital'];
  /** `domes`, or a lean-to lead `shed` as on small mosques. */
  roof?: 'domes' | 'shed';
  stone?: string;
  lamps?: boolean;
}

/** Portico for latecomers: arches on columns, a dome over every bay, open to -Z; its back edge lies on z = depth. */
export function portico(b: ModelBuilderApi, o: PorticoOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const { bays, bay, depth } = o, h = o.columnH ?? bay * 1.1, top = o.top ?? h + bay * 0.78, length = bays * bay;
    const r = o.domeR ?? Math.min(bay, depth) * 0.4, stone = o.stone ?? 'limestone-pale';
    parts.at(b, { x: 0, z: 0.4 }, () => arcade(b, { bays, bay, columnH: h, top, capital: o.capital, stone }, parts));
    if (o.sides !== false) for (const s of [1, -1]) {
      const n = Math.max(1, Math.round((depth - 0.4) / bay)), side = (depth - 0.4) / n;
      parts.at(b, { x: s * (length / 2 - 0.02), z: 0.4 + (depth - 0.4) / 2, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => arcade(b, { bays: n, bay: side, columnH: h, top, capital: o.capital, stone, ends: false }, parts));
    }
    b.at(0, 0, 0, () => {
      const z = depth / 2;
      b.mat(stone);
      moulding(b, rectOutline(length + 0.75, depth + 0.02).map(([x, y]): Vec2 => [x, y + z]), top - 0.45, 0.8, CORNICE);
      if (o.roof === 'shed') {
        b.mat('lead').quad([length / 2 + 0.7, top, -0.5], [-length / 2 - 0.7, top, -0.5], [-length / 2 - 0.7, top + depth * 0.32, depth], [length / 2 + 0.7, top + depth * 0.32, depth]);
        for (const s of [1, -1]) b.mat(stone).polygon((s > 0 ? [[s * length / 2, top, depth], [s * length / 2, top, 0], [s * length / 2, top + depth * 0.3, depth]] : [[s * length / 2, top, 0], [s * length / 2, top, depth], [s * length / 2, top + depth * 0.3, depth]]) as Vec3[]);
      } else {
        b.mat('lead').box(length + 0.9, 0.14, depth + 0.4, { y: top, z: z - 0.2, skip: 'b' });
        for (let i = 0; i < bays; i++) {
          const raised = o.middle !== false && bays % 2 === 1 && i === (bays - 1) / 2;
          parts.add(`dome${r.toFixed(2)}${raised}`, { x: (i - (bays - 1) / 2) * bay, y: top + 0.1, z: z + 0.1 }, (p) => littleDome(p, raised ? r * 1.06 : r, { drum: raised ? r * 0.6 : r * 0.2, alem: raised }));
        }
      }
      if (b.lod < 2) b.mat('plaster', '#d8cdb8').ao(0.6).quad([-length / 2, top - 0.1, 0.4], [length / 2, top - 0.1, 0.4], [length / 2, top - 0.1, depth], [-length / 2, top - 0.1, depth]).ao(1);
      if (o.lamps !== false) for (let i = 0; i < bays; i += 2) lantern(b, (i - (bays - 1) / 2) * bay, h + 0.2, z, top);
    });
  });
}

/** Hanging brass lantern with a warm light. */
export function lantern(b: ModelBuilderApi, x: number, y: number, z: number, ceiling: number): void {
  if (b.lod === 0) b.at(x, y, z, () => {
    b.mat('brass').box(0.025, ceiling - y - 0.5, 0.025, { y: 0.5, skip: 'tb' }).cone(0.2, 0.2, { y: 0.42, segments: 6, caps: false });
    b.mat('lamp').cylinder(0.15, 0.36, { top: 0.19, y: 0.06, segments: 6, flat: true });
  });
  b.light([x, y + 0.2, z], { color: '#ffcf8a', intensity: 90, range: 14 });
}
