import type { LoftSection, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { lerp } from '../../core/math/index.ts';
import { clamp01 } from './layout.ts';
import type { HullForm } from './hull.ts';
import { dip, PALETTE, type Paint } from './paint.ts';

export interface HullPaint {
  side?: Paint;
  /** Below the waterline, or below the chine of planing boats. */
  bottom?: Paint;
  /** Band above the waterline. */
  boot?: { paint: Paint; height: number };
  /** Band `below` the top edge. */
  stripe?: { paint: Paint; height: number; below: number };
}

type Level = (z: number) => number;

/** Curved strip of the hull between two heights, both sides. */
function strip(b: ModelBuilderApi, form: HullForm, zs: readonly number[], lo: Level, hi: Level, rows: number, inwards = 0): void {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const e = 0.004;
  for (const z of zs) {
    const k = form.keel(z), top = form.sheer(z);
    const [a, c] = [Math.min(top, Math.max(k, lo(z))), Math.min(top, Math.max(k, hi(z)))];
    for (let r = 0; r <= rows; r++) {
      const y = a + (c - a) * (r / rows) ** 1.3;
      const x = form.half(z, y);
      const [y0, y1] = [Math.max(a, y - e), Math.min(c, y + e)];
      const [z0, z1] = [Math.max(form.bow, z - e * 5), Math.min(form.stern, z + e * 5)];
      const fy = y1 > y0 ? (form.half(z, y1) - form.half(z, y0)) / (y1 - y0) : 0;
      const fz = (form.half(z1, y) - form.half(z0, y)) / (z1 - z0);
      const s = (inwards ? -1 : 1) / Math.hypot(1, fy, fz);
      pos.push(Math.max(0, x - inwards), y, z);
      nor.push(s, -fy * s, -fz * s);
      uv.push(z, y);
    }
  }
  const n = rows + 1;
  for (let i = 0; i < zs.length - 1; i++) for (let r = 0; r < rows; r++) {
    const [p, q] = [i * n + r, (i + 1) * n + r];
    inwards ? idx.push(p, q, q + 1, p, q + 1, p + 1) : idx.push(p, q + 1, q, p, p + 1, q + 1);
  }
  b.mirrorX((m) => m.mesh(pos, idx, { normals: nor, uvs: uv }));
}

/** Outer skin of a hull with its paint; transoms are closed. `b, hullForm({ length: 7, beam: 2.4, draft: .5, freeboard: .8 })`. */
export function hull(b: ModelBuilderApi, form: HullForm, paint: HullPaint = {}): void {
  const side = paint.side ?? PALETTE.white, bottom = paint.bottom ?? PALETTE.antifouling;
  const zs = form.stations([30, 14, 7][b.lod]!);
  const rows = (n: number): number => Math.max(1, Math.round(n / (1 + b.lod * 1.5)));
  const chined = form.lines.chine !== undefined;
  const water: Level = (z) => (chined ? form.chine(z)! : 0);
  const bands: Array<{ paint: Paint; to: Level; rows: number }> = [{ paint: bottom, to: water, rows: chined ? 2 : rows(7) }];
  if (paint.boot) bands.push({ paint: paint.boot.paint, to: (z) => water(z) + paint.boot!.height, rows: 1 });
  if (paint.stripe && b.lod < 2) {
    const s = paint.stripe;
    bands.push({ paint: side, to: (z) => form.sheer(z) - s.below - s.height, rows: rows(4) }, { paint: s.paint, to: (z) => form.sheer(z) - s.below, rows: 1 });
    if (s.below > 0) bands.push({ paint: side, to: form.sheer, rows: 1 });
  } else bands.push({ paint: side, to: form.sheer, rows: rows(5) });
  let from: Level = form.keel;
  for (const band of bands) {
    dip(b, band.paint);
    strip(b, form, zs, from, band.to, band.rows);
    if (form.lines.stern !== 'canoe' && form.lines.stern !== 'cruiser') {
      const z = form.stern, k = form.keel(z);
      for (let r = 0; r < band.rows; r++) {
        const [y0, y1] = [r / band.rows, (r + 1) / band.rows].map((t) => { const a = Math.max(k, from(z)); return a + (Math.max(k, band.to(z)) - a) * t; }) as [number, number];
        const [x0, x1] = [form.half(z, y0), form.half(z, y1)];
        b.quad([-x0, y0, z], [x0, y0, z], [x1, y1, z], [-x1, y1, z]);
      }
    }
    from = band.to;
  }
}

export interface DeckOptions {
  /** Height; a function follows the sheer. */
  y: number | Level;
  from?: number;
  to?: number;
  /** Distance from the outer skin. */
  inset?: number;
  /** Half width instead of the one of the hull: upper decks. */
  half?: Level;
  paint?: Paint;
  /** Open wells and stair heads, centres in x and z. */
  holes?: ReadonlyArray<{ x: number; z: number; w: number; d: number }>;
  /** Slab thickness, with an underside in this paint: for decks one walks beneath. */
  thickness?: number;
  /** Height of the middle above the edges: foredecks that shed water. */
  camber?: number;
  ceiling?: Paint;
  edge?: Paint;
  /** People can stand on it. */
  collide?: boolean;
}

interface Tile { z0: number; z1: number; a0: number; c0: number; a1: number; c1: number }

/** Deck plan cut into four-cornered tiles around its holes. */
function tiles(zs: readonly number[], half: Level, holes: NonNullable<DeckOptions['holes']>): Tile[] {
  const cuts = [...zs, ...holes.flatMap((h) => [h.z - h.d / 2, h.z + h.d / 2]).filter((z) => z > zs[0]! && z < zs[zs.length - 1]!)].sort((p, q) => p - q);
  const out: Tile[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const [z0, z1] = [cuts[i]!, cuts[i + 1]!];
    if (z1 - z0 < 1e-4) continue;
    const mid = (z0 + z1) / 2, [w0, w1] = [half(z0), half(z1)];
    let left: [number, number] = [-w0, -w1];
    for (const h of holes.filter((o) => mid > o.z - o.d / 2 && mid < o.z + o.d / 2).sort((p, q) => p.x - q.x)) {
      const x = h.x - h.w / 2;
      out.push({ z0, z1, a0: left[0], a1: left[1], c0: x, c1: x });
      left = [x + h.w, x + h.w];
    }
    out.push({ z0, z1, a0: left[0], a1: left[1], c0: w0, c1: w1 });
  }
  return out;
}

/** Deck inside a hull, or an upper deck with an edge and a ceiling. `deck(b, form, { y: 1.7, holes: [{ x: 0, z: 4, w: 1.2, d: 3.4 }], collide: true })`. */
export function deck(b: ModelBuilderApi, form: HullForm, o: DeckOptions): void {
  const level: Level = typeof o.y === 'number' ? () => o.y as number : o.y;
  const inset = o.inset ?? 0.05;
  const half: Level = o.half ?? ((z) => Math.max(0, form.half(z, Math.min(level(z), form.sheer(z))) - inset));
  const [from, to] = [o.from ?? form.bow, o.to ?? form.stern];
  const zs = form.stations([24, 12, 6][b.lod]!, from, to);
  const holes = b.lod === 2 ? [] : (o.holes ?? []);
  const t = o.thickness ?? 0;
  const lay = (up: boolean, drop: number): void => {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (const { z0, z1, a0, c0, a1, c1 } of tiles(zs, half, holes)) {
      const cells = up && o.camber ? (b.detail ? 8 : 4) : 1;
      const rise = (x: number, z: number): number => (up && o.camber ? o.camber * Math.min(1, half(z) * 2) * (1 - (x / Math.max(0.01, half(z))) ** 2) : 0);
      for (let i = 0; i < cells; i++) {
        const n = pos.length / 3, [s, t1] = [i / cells, (i + 1) / cells];
        for (const [x, z] of [[lerp(a0, c0, s), z0], [lerp(a0, c0, t1), z0], [lerp(a1, c1, t1), z1], [lerp(a1, c1, s), z1]] as const) {
          pos.push(x, level(z) - drop + rise(x, z), z);
          uv.push(x, z);
        }
        up ? idx.push(n, n + 2, n + 1, n, n + 3, n + 2) : idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
    }
    b.mesh(pos, idx, { uvs: uv });
  };
  dip(b, o.paint ?? PALETTE.teak);
  lay(true, 0);
  if (o.camber && half(to) > 0.2) {
    // Closes the lens between the curved deck and the straight top of the transom.
    const w = half(to), n = 8;
    for (let i = 0; i < n; i++) {
      const [x0, x1] = [w * ((2 * i) / n - 1), w * ((2 * (i + 1)) / n - 1)], up = (x: number): number => level(to) + o.camber! * (1 - (x / w) ** 2);
      b.quad([x0, level(to), to], [x1, level(to), to], [x1, up(x1), to], [x0, up(x0), to]);
    }
  }
  if (t > 0) {
    if (b.lod < 2) {
      dip(b, o.ceiling ?? PALETTE.white);
      lay(false, t);
    }
    dip(b, o.edge ?? PALETTE.white);
    const rim = (x: number, z: number): [Vec3, Vec3] => [[x, level(z) - t, z], [x, level(z), z]];
    b.mirrorX((m) => {
      for (let i = 0; i < zs.length - 1; i++) {
        const [a, c] = [rim(half(zs[i]!), zs[i]!), rim(half(zs[i + 1]!), zs[i + 1]!)];
        m.quad(c[0], a[0], a[1], c[1]);
      }
    });
    for (const [z, s] of [[from, 1], [to, -1]] as const) if (half(z) > 0.05) {
      const w = half(z) * s;
      b.quad([w, level(z) - t, z], [-w, level(z) - t, z], [-w, level(z), z], [w, level(z), z]);
    }
    for (const h of holes) b.at(h.x, level(h.z) - t, h.z, (m) => {
      const [x, z] = [h.w / 2, h.d / 2];
      m.quad([x, 0, z], [x, t, z], [x, t, -z], [x, 0, -z]).quad([-x, 0, -z], [-x, t, -z], [-x, t, z], [-x, 0, z]);
      m.quad([-x, 0, z], [-x, t, z], [x, t, z], [x, 0, z]).quad([x, 0, -z], [x, t, -z], [-x, t, -z], [-x, 0, -z]);
    });
  }
  if (o.collide) {
    const coarse = Array.from({ length: 9 }, (_, i) => from + ((to - from) * i) / 8);
    const d = Math.max(t, 0.12);
    for (const { z0, z1, a0, c0, a1, c1 } of tiles(coarse, half, o.holes ?? [])) {
      const [y0, y1] = [level(z0), level(z1)];
      b.collide({ shape: 'hull', points: Float32Array.of(a0, y0, z0, c0, y0, z0, a1, y1, z1, c1, y1, z1, a0, y0 - d, z0, c0, y0 - d, z0, a1, y1 - d, z1, c1, y1 - d, z1) });
    }
  }
}

/** Inner side and cap rail of the planking above a deck. `drop` = height of the bulwark. */
export function bulwark(b: ModelBuilderApi, form: HullForm, o: { deck: number | Level; paint?: Paint; cap?: Paint; capWidth?: number; thickness?: number; from?: number; to?: number }): void {
  if (b.lod === 2) return;
  const level: Level = typeof o.deck === 'number' ? () => o.deck as number : o.deck;
  const t = o.thickness ?? 0.06, w = o.capWidth ?? t + 0.05;
  const [from, to] = [o.from ?? form.bow, o.to ?? form.stern];
  const zs = form.stations(b.lod ? 12 : 24, from, to);
  dip(b, o.paint ?? PALETTE.white).ao(0.85);
  strip(b, form, zs, level, form.sheer, form.sheer(0) - level(0) > 0.4 && b.detail ? 4 : 1, t);
  b.ao(1);
  dip(b, o.cap ?? PALETTE.varnish);
  // Paths run from the stern to the bow so that the profile's x points outboard.
  const path = form.edge({ from, to, count: b.lod ? 12 : 24, inset: t / 2 }).reverse();
  b.mirrorX((m) => m.sweep([[-w / 2, 0], [w / 2, 0], [w / 2, 0.045], [-w / 2, 0.045], [-w / 2, 0]], path));
  const z = form.stern;
  if (to === z && form.half(z, form.sheer(z)) > 0.2) {
    const x = form.half(z, form.sheer(z)), h = form.sheer(z) - level(z);
    dip(b, o.paint ?? PALETTE.white).box(2 * x - t, h, t, { y: level(z), z: z - t / 2, skip: 'tbk' });
    dip(b, o.cap ?? PALETTE.varnish).box(2 * x, 0.045, w, { y: form.sheer(z), z: z - t / 2 });
  }
}

/** Rubbing strake: a half-round bar along both sides, `below` the top edge or at a height. */
export function strake(b: ModelBuilderApi, form: HullForm, o: { below?: number; y?: number; radius?: number; paint?: Paint; from?: number; to?: number } = {}): void {
  if (b.lod === 2) return;
  const r = o.radius ?? 0.06;
  const y = (z: number): number => (o.y !== undefined ? Math.min(o.y, form.sheer(z)) : form.sheer(z) - (o.below ?? r));
  const path = form.edge({ y, from: o.from, to: o.to, count: b.lod ? 12 : 24, inset: 0.01 }).reverse();
  const profile: Vec2[] = b.detail ? [[0, -r], [r * 0.75, -r * 0.6], [r, 0], [r * 0.75, r * 0.6], [0, r]] : [[0, -r], [r, 0], [0, r]];
  dip(b, o.paint ?? PALETTE.varnish).mirrorX((m) => m.sweep(profile, path, { smooth: true }));
  const z = o.to ?? form.stern, x = form.half(z, y(z));
  if (z === form.stern && x > 0.2) b.box(2 * x + r, 2 * r, r, { y: y(z) - r, z: z + r / 2 });
}

/** Wooden stem post that follows the bow from below the water and ends `rise` above the planking. */
export function stemPost(b: ModelBuilderApi, form: HullForm, o: { r?: number; rise?: number; paint?: Paint } = {}): void {
  if (b.lod === 2) return;
  const r = o.r ?? 0.05, rise = o.rise ?? 0.15, top = form.sheer(form.bow);
  const path = form.stations(16, form.bow, form.bow + (form.lines.rake ?? form.lines.length * 0.08)).map((z): Vec3 => [0, form.keel(z), z - r * 0.4]).filter((p) => p[1] < top - 0.02).reverse();
  dip(b, o.paint ?? PALETTE.varnish).tube([...path, [0, top, form.bow - r * 0.4], [0, top + rise, form.bow - r * 0.4 - rise * 0.15]], r, { segments: 4 });
}

/** Convex collision bodies of the hull up to a floor; people stand on top of them. */
export function hullColliders(b: ModelBuilderApi, form: HullForm, floor: number | Level, pieces = 3): void {
  const top: Level = typeof floor === 'number' ? () => floor : floor;
  const L = form.stern - form.bow;
  for (let i = 0; i < pieces; i++) {
    const points: number[] = [];
    for (let k = 0; k <= 3; k++) {
      const z = form.bow + (L * (i + k / 3)) / pieces;
      const y1 = Math.min(top(z), form.sheer(z)), k0 = Math.min(form.keel(z), y1 - 0.02);
      for (const t of [0, 0.3, 1]) {
        const y = k0 + (y1 - k0) * t, x = Math.max(0.02, form.half(z, y));
        points.push(x, y, z, -x, y, z);
      }
    }
    b.collide({ shape: 'hull', points: Float32Array.from(points) });
  }
}

/** Loft sections of a slim body such as an outboard cowling, a RIB tube or a float: `[z, half width, bottom, top]`. */
export function podSections(rows: ReadonlyArray<readonly [z: number, half: number, y0: number, y1: number]>, power = 2.6, points = 12): LoftSection[] {
  return rows.map(([z, w, y0, y1]) => ({
    z,
    outline: Array.from({ length: points }, (_, i): Vec2 => {
      const a = (Math.PI * 2 * i) / points, [c, s] = [Math.cos(a), Math.sin(a)];
      const curve = (v: number): number => Math.sign(v) * clamp01(Math.abs(v)) ** (2 / power);
      return [w * curve(c), (y0 + y1) / 2 + ((y1 - y0) / 2) * curve(s)];
    }),
  }));
}
