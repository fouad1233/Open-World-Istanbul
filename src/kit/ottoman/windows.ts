import type { ModelBuilderApi, OpeningSpec, Vec2, Vec3 } from '@contracts';
import { openingOutline } from '../model/geometry2d.ts';
import { type Parts, withParts } from './parts.ts';

/** Kind and clear size of one window. */
export interface WindowSpec {
  /**
   * `grille` lower row: marble frame, iron grille, relieving arch. `lattice` upper row: pointed, plaster grille
   * with round panes. `glass` pointed with coloured leaded glass. `tall` round-arched baroque sash with mouldings.
   * `round` oculus.
   */
  kind: 'grille' | 'lattice' | 'glass' | 'tall' | 'round';
  w: number;
  h: number;
  /** Depth of the pane behind the wall; a negative value sets the window on the wall without cutting it. */
  reveal?: number;
  /** Trim stone. */
  trim?: string;
  /** Few triangles, for ordinary buildings. */
  simple?: boolean;
}

const SHAPES: Record<WindowSpec['kind'], OpeningSpec['shape']> = { grille: 'rect', lattice: 'pointed', glass: 'pointed', tall: 'round', round: 'circle' };
/** Panes of old coloured glass: dull by day, warm at night. */
const PANES = ['#6b5a3c', '#75613c', '#42545e', '#6b5a3c', '#6a4438', '#75613c', '#4b5c4a'];

/** The hole a window needs in `b.wall`; `x` is measured from the left end seen from outside. */
export function windowHole(s: WindowSpec, x: number, y: number): OpeningSpec {
  return { x, y, w: s.w, h: s.h, shape: SHAPES[s.kind] };
}

/** One window centred on x = 0 with its sill on y = 0 and the wall face on z = 0; it does not cut the wall. */
export function ottomanWindow(b: ModelBuilderApi, s: WindowSpec): void {
  const { w, h } = s, reveal = b.lod === 0 ? (s.reveal ?? 0.35) : -0.03;
  const shape = SHAPES[s.kind], trim = s.trim ?? 'marble';
  const pane = s.kind === 'grille' || s.kind === 'tall' ? 'window' : s.kind === 'glass' && b.detail ? 'stained-glass' : 'glass-lit';
  b.at(0, 0, 0, () => {
    if (b.lod === 2) return void b.mat(pane, pane === 'glass-lit' ? '#6d5a3a' : undefined).quad([w / 2, 0, -0.05], [-w / 2, 0, -0.05], [-w / 2, h, -0.05], [w / 2, h, -0.05]);
    const ring = openingOutline(w, h, shape, b.lod ? 4 : s.simple ? 6 : 10);
    const face = (pts: readonly Vec2[], z: number): void => void b.polygon(pts.map(([x, y]): Vec3 => [-x, y, z]));
    if (s.kind === 'lattice' && b.detail && !s.simple) {
      b.mat('stucco-white', '#d9d2c0').ao(0.85);
      face(ring, reveal);
      b.ao(1);
      roundPanes(b, w, h, reveal - 0.02);
    } else {
      b.mat(pane, pane === 'glass-lit' ? '#6d5a3a' : undefined);
      face(ring, reveal);
    }
    if (!b.detail) return;
    const band = Math.min(0.24, w * 0.16), front = -0.07;
    if (s.kind === 'grille') {
      b.mat(trim);
      b.box(w + band * 2, band, 0.3, { y: -band, z: 0.05, skip: 'k' }).box(w + band * 2, band * 1.2, 0.24, { y: h, z: 0.05, skip: 'k' });
      for (const k of [1, -1]) b.box(band, h, 0.2, { x: k * (w / 2 + band / 2), z: 0.03, skip: 'ktb' });
      ironGrille(b, w, h, 0.06, s.simple ? 0.4 : 0.24);
      if (s.simple) return;
      // Relieving arch with a shallow tiled lunette.
      const rise = w * 0.5, foot = h + band * 1.2;
      const lun = openingOutline(w * 0.98, rise, 'pointed', 8);
      b.mat('limestone', '#bdb299');
      face(lun.map(([x, y]): Vec2 => [x, y + foot]), -0.02);
      hoodBand(b, lun, foot, band * 1.3, -0.05, ['#d8cfba', '#b98a78']);
      return;
    }
    b.mat(trim, trim === 'marble' ? '#e4ddca' : undefined);
    if (s.kind === 'round') {
      hoodBand(b, ring, 0, band, front, undefined, true);
      return;
    }
    hoodBand(b, ring, 0, band, front, undefined, false, s.kind === 'tall' && !s.simple);
    b.box(w + band * 2.6, band * 0.8, 0.3, { y: -band * 0.8, z: -0.02, skip: 'k' });
    if (s.simple) {
      b.mat('stucco-white', '#cfc7b4').box(0.07, h * 0.94, 0.05, { z: reveal - 0.04, skip: 'kbt' });
      b.box(w, 0.07, 0.05, { y: h * 0.5, z: reveal - 0.04, skip: 'klr' });
    } else if (s.kind === 'tall') {
      const r = w / 2;
      b.box(w + band * 4, band * 0.7, 0.34, { y: h + band * 1.5, z: -0.02, skip: 'k' }).box(band * 1.6, band * 2.4, 0.4, { y: h - band * 0.4, z: -0.05, skip: 'k' });
      b.mat('wood-painted', '#e9e3d6');
      b.box(0.08, h - 0.05, 0.06, { z: reveal - 0.05, skip: 'kbt' });
      for (let y = h * 0.2; y < h - r * 0.6; y += h * 0.2) b.box(w, 0.06, 0.05, { y, z: reveal - 0.05, skip: 'klr' });
    } else if (s.kind === 'glass') {
      b.mat('iron-black');
      for (let i = 1; i < 4; i++) b.box(0.03, h * 0.86, 0.03, { x: w * (i / 4 - 0.5), z: reveal - 0.03, skip: 'kbt' });
      for (let y = h * 0.14; y < h * 0.85; y += h * 0.14) b.box(w * 0.98, 0.03, 0.03, { y, z: reveal - 0.03, skip: 'klr' });
    }
  });
}

/** Staggered round panes of a plaster grille. */
function roundPanes(b: ModelBuilderApi, w: number, h: number, z: number): void {
  const pitch = Math.min(0.54, w / 3), r = pitch * 0.38, rows = Math.max(2, Math.floor((h - pitch * 0.3) / (pitch * 0.92)));
  const half = w / 2, spring = h - w * 0.62;
  let k = 0;
  b.mat('glass-lit');
  for (let j = 0; j < rows; j++) {
    const y = pitch * 0.62 + (j * (h - pitch * 1.1)) / Math.max(1, rows - 1) * 0.94;
    const free = y > spring ? half * Math.sqrt(Math.max(0, 1 - ((y - spring) / (h - spring)) ** 1.6)) : half;
    const count = Math.floor((free * 2) / pitch + (j % 2 ? -0.02 : 0.4) );
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * pitch;
      if (Math.abs(x) + r > free) continue;
      b.tint(PANES[k++ % PANES.length]!).polygon(Array.from({ length: 6 }, (_, q): Vec3 => {
        const a = Math.PI / 6 + (q * Math.PI) / 3;
        return [x - r * Math.cos(a), y + r * Math.sin(a), z];
      }));
    }
  }
}

/** Forged grille with knots, as in every lower mosque window; centred, foot on y = 0. */
export function ironGrille(b: ModelBuilderApi, w: number, h: number, z = 0, pitch = 0.24, material = 'iron-black'): void {
  if (b.lod > 0) return;
  b.at({ z }, () => {
    b.mat(material);
    const nx = Math.max(2, Math.round(w / pitch)), ny = Math.max(2, Math.round(h / pitch));
    for (let i = 1; i < nx; i++) b.box(0.03, h, 0.03, { x: w * (i / nx - 0.5), skip: 'kbt' });
    for (let j = 1; j < ny; j++) b.box(w, 0.03, 0.036, { y: (h * j) / ny - 0.015, skip: 'klr' });
  });
}

/** Flat raised band around an opening outline (without its sill), optionally with two stone colours. */
function hoodBand(b: ModelBuilderApi, ring: readonly Vec2[], y: number, band: number, z: number, colors?: readonly [string, string], closed = false, edge = true): void {
  const c: Vec2 = [0, ring.reduce((s, p) => s + p[1], 0) / ring.length];
  const pts = closed ? [...ring, ring[0]!] : [...ring.slice(1), ring[0]!];
  const out = pts.map((p, i): Vec2 => {
    const a = pts[Math.max(0, i - 1)]!, q = pts[Math.min(pts.length - 1, i + 1)]!;
    if (closed) {
      const l = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1;
      return [p[0] + ((p[0] - c[0]) / l) * band, p[1] + ((p[1] - c[1]) / l) * band];
    }
    const [dx, dy] = [q[0] - a[0], q[1] - a[1]], l = Math.hypot(dx, dy) || 1;
    return [p[0] + (dy / l) * band, p[1] - (dx / l) * band];
  });
  for (let i = 0; i < pts.length - 1; i++) {
    if (colors) b.tint(colors[i % 2]!);
    const [p, q, r, s] = [pts[i]!, pts[i + 1]!, out[i + 1]!, out[i]!];
    if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-5) continue;
    b.quad([-p[0], p[1] + y, z], [-s[0], s[1] + y, z], [-r[0], r[1] + y, z], [-q[0], q[1] + y, z]);
    if (edge) b.quad([-s[0], s[1] + y, z], [-s[0], s[1] + y, 0], [-r[0], r[1] + y, 0], [-r[0], r[1] + y, z]);
  }
}

/** Puts a window into the shared collection at `x`, sill `y` of the current wall. */
export function addWindow(b: ModelBuilderApi, parts: Parts, s: WindowSpec, x: number, y: number, scale = 1): void {
  // Sizes are rounded so that near-equal windows share one geometry.
  const q = (v: number): number => Math.round(v * 10) / 10;
  const spec = { ...s, w: Math.max(0.3, q(s.w)), h: Math.max(0.4, q(s.h)) };
  if (b.lod === 2) spec.w *= scale;
  parts.add(`win:${spec.kind}:${spec.w}:${spec.h}:${spec.reveal ?? ''}:${spec.trim ?? ''}:${spec.simple ?? ''}`, { x, y, z: 0 }, (p) => ottomanWindow(p, spec));
}

/** One row of equal windows on a facade. */
export interface WindowRow extends WindowSpec {
  /** Sill height. */
  y: number;
  /** Number of windows, spread evenly over the wall. */
  count: number;
  /** Leaves out some places, for doors. */
  skip?: (i: number) => boolean;
}

/** Size, windows and doors of a wall. */
export interface FacadeOptions {
  length: number;
  h: number;
  thickness?: number;
  rows?: readonly WindowRow[];
  /** Extra openings such as doors; `x` from the middle, positive to the model's +X. */
  doors?: ReadonlyArray<{ x: number; w: number; h: number; shape?: OpeningSpec['shape'] }>;
  /** Free space without windows at both ends. */
  margin?: number;
  stone?: string;
  tint?: string;
  /** Also draw the inner face, for walls that people see from both sides. */
  back?: boolean;
  collide?: boolean;
}

/** Stone wall centred on x with rows of windows; the outer face lies on z = 0 and looks to -Z. */
export function facade(b: ModelBuilderApi, o: FacadeOptions, shared?: Parts): void {
  withParts(b, shared, (parts) => {
    const t = o.thickness ?? 1.2, free = o.length - (o.margin ?? 0) * 2;
    const holes: OpeningSpec[] = (o.doors ?? []).map((d) => ({ x: o.length / 2 - d.x, y: 0, w: d.w, h: d.h, shape: d.shape ?? 'segmental' }));
    for (const r of o.rows ?? []) for (let i = 0; i < r.count; i++) {
      if (r.skip?.(i)) continue;
      const x = (free * (i + 0.5)) / r.count - free / 2;
      const spec = { ...r, w: Math.round(r.w * 10) / 10, h: Math.round(r.h * 10) / 10 };
      if ((r.reveal ?? 0) >= 0) holes.push(windowHole(spec, o.length / 2 - x, r.y));
      if (b.lod < 2 || r.w * r.h > 6) addWindow(b, parts, spec, x, r.y);
    }
    b.at(0, 0, 0, () => {
      b.mat(o.stone ?? 'limestone', o.tint);
      if (b.lod === 0) b.wall(o.length, o.h, t, holes, { glass: 'none', frame: 'none', reveal: 0.35 });
      else b.quad([o.length / 2, 0, 0], [-o.length / 2, 0, 0], [-o.length / 2, o.h, 0], [o.length / 2, o.h, 0]);
      if (o.back) b.at({ z: t, ry: Math.PI }, () => {
        const mirrored = holes.map((k) => ({ ...k, x: o.length - k.x }));
        if (b.lod === 0) b.wall(o.length, o.h, 0.3, mirrored, { glass: 'window', frame: 'none', reveal: 0.3 });
        else b.quad([o.length / 2, 0, 0], [-o.length / 2, 0, 0], [-o.length / 2, o.h, 0], [o.length / 2, o.h, 0]);
      });
      if (o.doors?.length) for (const d of o.doors) if (b.lod) b.mat('black').quad([d.x + d.w / 2, 0, -0.04], [d.x - d.w / 2, 0, -0.04], [d.x - d.w / 2, d.h, -0.04], [d.x + d.w / 2, d.h, -0.04]);
    });
    if (o.collide === false) return;
    // Solid pieces between the doors, and the masonry above them.
    const doors = [...(o.doors ?? [])].sort((p, q) => p.x - q.x);
    let from = -o.length / 2;
    for (const d of [...doors, { x: o.length / 2, w: 0, h: 0 }]) {
      const to = d.x - d.w / 2;
      if (to - from > 0.05) b.collideBox(to - from, o.h, t, { x: (from + to) / 2, z: t / 2 });
      if (d.w && o.h - d.h > 0.05) b.collideBox(d.w, o.h - d.h, t, { x: d.x, y: d.h, z: t / 2 });
      from = d.x + d.w / 2;
    }
  });
}
