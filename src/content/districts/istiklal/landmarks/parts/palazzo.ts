import type { ModelBuilderApi, Vec2 } from '@contracts';
import {
  balconyOn, bayOn, chimney, cornice, dice, edges, garland, growPlan, medallion, pilaster, row, rustication, satelliteDish, shade, shopfront, stringCourse, wallsOn,
  type BalconyOptions, type BayOptions, type CorniceOptions, type Opening, type Site, type WindowOptions,
} from '@kit/houses/index.ts';

export interface Storey {
  h: number;
  window?: WindowOptions;
  /** Foot of the window above the floor. */
  sill?: number;
  /** Shops instead of windows, from left to right; an empty name leaves the board blank. */
  shops?: readonly string[];
  /** Window axes that one shop covers. */
  span?: number;
  /** Small windows above the shops. */
  mezzanine?: { window: WindowOptions; sill: number };
  rustic?: boolean;
  balcony?: 'each' | 'long' | readonly number[];
  rail?: BalconyOptions['railing'];
  garlands?: boolean;
  mat?: string;
  color?: string;
}

export interface PalazzoOptions {
  /** Corners from the left end of the front, seen from outside, once around the house. */
  plan: readonly Vec2[];
  /** Sides with the full elevation; the first one is the street front. */
  fronts: readonly number[];
  /** Sides with plain windows; all others are party walls. */
  backs?: readonly number[];
  axes: number;
  storeys: readonly Storey[];
  color: string;
  stone: string;
  mat?: string;
  /** Giant order from storey `from` up to storey `to`, not included. */
  order?: { from: number; to: number; fluted?: boolean; w?: number };
  /** Arched passage through storey 0, from one axis of the street front to the opposite side (side 2 of a plan with four corners). */
  gate?: { axis: number; w: number; h: number };
  bays?: { axes: readonly number[]; from: number; floors: number; shape?: BayOptions['shape']; w?: number; depth?: number; window: WindowOptions };
  cornice?: { h?: number; out?: number; style?: CorniceOptions['style'] };
  /** Height of a steep lead roof with dormers behind the cornice; without it a terrace. */
  mansard?: number;
  /** Height of a low tiled roof instead. */
  tiles?: number;
  /** Drawn on top of the cornice, in the middle of the street front, looking out. */
  crown?: (b: ModelBuilderApi, width: number) => void;
  /** Walls below y = 0, for the side where the hill falls away. */
  cellar?: number;
  seed: number;
}

/** Large stone and stucco house of the Grande Rue de Péra on any plan: shops, window axes, giant order, balconies, cornice, roof. */
export function palazzo(s: Site, o: PalazzoOptions): number {
  const { b } = s, rng = dice(b, o.seed), sides = edges(o.plan), mat = o.mat ?? 'plaster';
  const main = sides[o.fronts[0]!]!, pitch = main.length / o.axes;
  const at = (i: number, fn: (length: number, n: number, p: number) => void): void => {
    const e = sides[i]!, n = Math.max(1, Math.round(e.length / pitch));
    b.at({ x: e.x, z: e.z, ry: e.ry }, () => fn(e.length, n, e.length / n));
  };
  const axisX = (length: number, n: number, a: number): number => length / 2 - ((a + 0.5) * length) / n;
  const cellar = o.cellar ?? 1.5;
  b.mat('limestone', shade(o.stone, 0.9)).sweep([[0, -cellar], [0, 0.02]], o.plan.map(([x, z]) => [x, 0, z]), { closed: true });
  let y = 0;
  o.storeys.forEach((st, k) => {
    const gateOn = (i: number): boolean => k === 0 && !!o.gate && i === o.fronts[0];
    const shopsOf = (i: number, length: number, n: number): Array<{ x: number; w: number }> => {
      if (!st.shops || !o.fronts.includes(i)) return [];
      const span = st.span ?? 1, out: Array<{ x: number; w: number }> = [];
      const blocks: Array<[number, number]> = gateOn(i) ? [[0, o.gate!.axis], [o.gate!.axis + 1, n]] : [[0, n]];
      for (const [from, to] of blocks) for (let a = from; a < to; a += span) {
        const m = Math.min(span, to - a);
        out.push({ x: length / 2 - ((a + m / 2) * length) / n, w: (m * length) / n - 0.9 });
      }
      return out;
    };
    const wall = shade(st.color ?? (st.rustic ? o.stone : o.color), 1);
    b.at({ y }, () => {
      wallsOn(s, o.plan, { h: st.h, mat: st.mat ?? (st.rustic ? 'limestone' : mat), color: wall, thickness: 0.35 }, rng, (e, i): Opening[] => {
        const n = Math.max(1, Math.round(e.length / pitch)), list: Opening[] = [];
        if (k === 0 && i === 2 && o.gate) return [{ x: -axisX(main.length, o.axes, o.gate.axis), y: 0, hole: { w: o.gate.w, h: o.gate.h, shape: 'round' } }];
        if (o.backs?.includes(i)) return k === 0 || !st.window ? [] : row(n, e.length, st.sill ?? 0.8, { w: Math.min(1.2, st.window.w), h: Math.min(2, st.window.h), trim: 'sill', bars: 'cross' });
        if (!o.fronts.includes(i)) return [];
        if (gateOn(i)) list.push({ x: axisX(e.length, n, o.gate!.axis), y: 0, hole: { w: o.gate!.w, h: o.gate!.h, shape: 'round' } });
        for (const q of shopsOf(i, e.length, n)) list.push({ x: q.x, y: 0.02, hole: { w: q.w, h: 3.4 } });
        const free = (a: number): boolean => !(gateOn(i) && a === o.gate!.axis) && !(i === o.fronts[0] && o.bays?.axes.includes(a) && k >= o.bays.from && k < o.bays.from + o.bays.floors);
        for (let a = 0; a < n; a++) if (free(a)) {
          if (st.window && !st.shops) list.push({ x: axisX(e.length, n, a), y: st.sill ?? 0.8, window: st.window });
          if (st.mezzanine) list.push({ x: axisX(e.length, n, a), y: st.mezzanine.sill, window: st.mezzanine.window });
        }
        return list;
      });
      for (const i of o.fronts) at(i, (length, n, p) => {
        const shops = shopsOf(i, length, n);
        shops.forEach((q, j) => b.at(q.x, 0, 0, () => shopfront(b, {
          w: q.w, h: 3.4, sign: st.shops![j + (i === o.fronts[0] ? 0 : 5)] ?? '', style: rng.pick(['timber', 'timber', 'modern'] as const), seed: rng.int(0, 1e6),
        })));
        if (st.rustic) {
          const free: Array<readonly [number, number, number, number]> = shops.map((q) => [q.x, 0, q.w + 0.05, 3.45]);
          if (gateOn(i)) free.push([axisX(length, n, o.gate!.axis), 0, o.gate!.w + 0.9, o.gate!.h + 0.6]);
          const m = st.mezzanine ?? (st.shops ? undefined : st.window && { window: st.window, sill: st.sill ?? 0.8 });
          if (m) for (let a = 0; a < n; a++) free.push([axisX(length, n, a), m.sill - 0.15, m.window.w + 0.5, m.window.h + 0.55]);
          rustication(b, { w: length, h: st.h - 0.35, color: o.stone, free });
        }
        // Side fronts are plainer: a third of the balconies, no garlands.
        const balcony = { railing: st.rail ?? 'scroll', slabColor: o.stone, railColor: '#23262a', consoles: 'scroll' } as const;
        const foot = Math.max(0.12, (st.sill ?? 0.8) - 0.12);
        if (st.balcony === 'long') balconyOn(s, { x: 0, y: foot }, { ...balcony, w: length - 0.6, depth: 0.95 });
        else if (st.balcony) for (let a = 0; a < n; a++) if (i !== o.fronts[0] ? a % 3 === 1 : st.balcony === 'each' || st.balcony.includes(a)) balconyOn(s, { x: axisX(length, n, a), y: foot }, { ...balcony, w: Math.min(p - 0.5, 2.1), depth: 0.75 });
        if (st.garlands && b.detail && i === o.fronts[0]) for (let a = 0; a < n; a++) if (!(i === o.fronts[0] && o.bays?.axes.includes(a))) b.at(axisX(length, n, a), st.h - 0.62, 0, () => garland(b, { w: Math.min(1.5, p * 0.5), color: o.stone }));
      });
      b.at(0, st.h - 0.24, 0, () => stringCourse(b, { plan: o.plan, h: k === 0 ? 0.42 : 0.24, out: k === 0 ? 0.28 : 0.14, color: o.stone }));
    });
    y += st.h;
  });
  const foot = (k: number): number => o.storeys.slice(0, k).reduce((sum, st) => sum + st.h, 0);
  if (o.order) {
    const from = foot(o.order.from), h = foot(o.order.to) - from - 0.25;
    for (const i of o.fronts) at(i, (length, n, p) => {
      for (let a = 0; a <= n; a++) b.at(Math.max(-length / 2 + 0.3, Math.min(length / 2 - 0.3, length / 2 - a * p)), from + 0.18, 0, () => pilaster(b, { h, w: o.order!.w ?? 0.45, out: 0.16, fluted: o.order!.fluted, color: o.stone }));
    });
  }
  if (o.bays) {
    const q = o.bays;
    b.at({ x: main.x, y: foot(q.from), z: main.z, ry: main.ry }, () => {
      for (const a of q.axes) b.at(axisX(main.length, o.axes, a), 0, 0, () => {
        const h = o.storeys[q.from]!.h, w = q.w ?? Math.min(3.1, pitch - 0.4), depth = q.depth ?? 0.95;
        bayOn(s, { w, h, floors: q.floors, depth, shape: q.shape ?? 'round', mat, color: o.color, trimColor: o.stone, boards: false, sill: 0.75, window: q.window, front: 2, brackets: 'corbel', roof: 'flat' }, rng);
        balconyOn(s, { x: 0, y: q.floors * h + 0.12 }, { w: w - 0.2, depth: depth - 0.15, railing: 'scroll', railColor: '#23262a', consoles: 'none' });
        for (let f = 0; f < q.floors; f++) b.at(0, f * h + 0.5, -depth - 0.02, () => garland(b, { w: 0.9, color: o.stone }));
      });
    });
  }
  const ch = o.cornice?.h ?? 0.8, H = y;
  b.at({ y: H }, () => {
    cornice(b, { plan: o.plan, h: ch, out: o.cornice?.out ?? 0.7, style: o.cornice?.style ?? 'modillion', color: o.stone });
    const roof = growPlan(o.plan, -0.12);
    const ring = (dy: number, inset: number): [number, number, number][] => growPlan(o.plan, -inset).map(([x, z]) => [x, dy, z]);
    if (o.mansard) {
      const m = o.mansard;
      b.mat('lead', '#6d7680').sweep([[0, 0], [-m * 0.32, m]], ring(ch, 0.25), { closed: true });
      b.extrude(growPlan(o.plan, -0.25 - m * 0.32), 0.12, { y: ch + m - 0.05 });
      if (b.lod < 2) for (const i of o.fronts) at(i, (length, n) => {
        for (let a = 0; a < n; a++) if (!(o.crown && i === o.fronts[0] && Math.abs(axisX(length, n, a)) < pitch * 0.6)) s.part('dormer', [o.stone], { x: axisX(length, n, a), y: ch, z: 0.35 }, (t) => {
          t.mat('limestone-pale', o.stone).box(1.35, m * 0.74, 0.9, { z: 0.45, skip: 'bk' }).box(1.65, 0.16, 1.1, { y: m * 0.74, z: 0.45 });
          t.mat('lead', '#6d7680').roof('gable', 1.65, 1.1, 0.45, { y: m * 0.74 + 0.16, z: 0.45 });
          t.mat('window').box(0.8, m * 0.52, 0.04, { y: m * 0.12, z: -0.02, skip: 'k' });
        });
      });
    } else if (o.tiles) {
      const run = o.tiles * 2;
      b.mat('roof-tile').sweep([[0, 0], [-run, o.tiles]], ring(ch, -0.35), { closed: true });
      b.extrude(growPlan(o.plan, 0.35 - run), 0.1, { y: ch + o.tiles - 0.06 });
    } else {
      b.solid(() => b.mat('roof-felt').extrude(roof, 0.1, { y: ch - 0.1 }));
      b.mat(mat, o.color).sweep([[0, 0], [0, 0.85], [-0.28, 0.85], [-0.28, 0]], ring(ch - 0.05, 0.1), { closed: true });
      b.mat('limestone-pale', o.stone);
      if (b.lod < 2) b.sweep([[0.06, 0], [0.06, 0.12], [-0.34, 0.12], [-0.34, 0]], ring(ch + 0.8, 0.1), { closed: true });
      if (b.detail) for (const i of o.fronts) at(i, (length, n, p) => {
        for (let a = 0; a <= n; a += 2) b.at(Math.max(-length / 2 + 0.4, Math.min(length / 2 - 0.4, length / 2 - a * p)), ch + 0.9, 0.24, () => b.mat('limestone-pale', o.stone).lathe([[0.12, 0], [0.2, 0.1], [0.1, 0.2], [0.26, 0.5], [0.28, 0.75], [0.12, 0.9], [0.05, 1.1]], { segments: 8 }));
      });
    }
    b.at({ x: main.x, y: ch, z: main.z, ry: main.ry }, () => {
      o.crown?.(b, main.length);
      if (b.lod === 2) return;
      const top = o.mansard ?? o.tiles ?? 0, deep = sides[1]!.length - 1;
      for (const [x, z, pots] of [[main.length * 0.33, 4, 4], [-main.length * 0.28, 5.5, 3]] as const) b.at(x, top, Math.min(z, deep), () => chimney(b, { h: 1.7, pots }));
      if (b.detail && !o.mansard && !o.tiles) b.at({ x: main.length * 0.1, z: Math.min(6, deep), ry: 2.7 }, () => satelliteDish(b, { r: 0.5, pole: 0.9 }));
    });
  });
  sides.forEach((e, i) => b.at({ x: e.x, z: e.z, ry: e.ry }, () => {
    const wall = (from: number, to: number, y0 = 0): void => void b.collideBox(from - to, H - y0, 1.4, { x: (from + to) / 2, y: y0, z: 0.7 });
    if (!o.gate || (i !== o.fronts[0] && i !== 2)) return wall(e.length / 2, -e.length / 2);
    const x = axisX(main.length, o.axes, o.gate.axis) * (i === 2 ? -1 : 1), r = o.gate.w / 2;
    wall(e.length / 2, x + r), wall(x - r, -e.length / 2), wall(x + r, x - r, o.gate.h);
  }));
  if (o.gate) b.at({ x: main.x, z: main.z, ry: main.ry }, () => b.at(axisX(main.length, o.axes, o.gate!.axis), 0, 0, () => vault(b, o.gate!.w, o.gate!.h, sides[1]!.length, shade(o.color, 1.08))));
  return H + ch;
}

/** Barrel vault of a passage, from z = 0.3 to `length`, with the paving below. */
function vault(b: ModelBuilderApi, w: number, h: number, length: number, color: string): void {
  if (b.lod === 2) return;
  const r = w / 2, spring = h - r, n = b.detail ? 12 : 6, [z0, z1] = [0.3, length - 0.3];
  b.mat('plaster', color);
  const p = (t: number, z: number): [number, number, number] => [r * Math.cos(t), spring + r * Math.sin(t), z];
  for (let i = 0; i < n; i++) { const [a, c] = [(i * Math.PI) / n, ((i + 1) * Math.PI) / n]; b.quad(p(a, z0), p(a, z1), p(c, z1), p(c, z0)); }
  b.quad([r, 0, z0], [r, 0, z1], [r, spring, z1], [r, spring, z0]).quad([-r, 0, z1], [-r, 0, z0], [-r, spring, z0], [-r, spring, z1]);
  for (const q of [1, -1]) b.collideBox(1, h, length, { x: q * (r + 0.5), z: length / 2 });
  b.mat('marble-grey').box(w, 0.04, length, { z: length / 2, skip: 'b' });
  b.light([0, spring + 0.4, length / 2], { color: '#ffd9a0', intensity: 70, range: 12 });
}

/** Raised middle of an attic: curved gable with medallion and, if wanted, a date or a name in raised letters. */
export function attic(b: ModelBuilderApi, o: { w: number; h: number; color: string; stone: string; text?: string; size?: number }): void {
  const n = b.lod === 2 ? 4 : 12, arcPoints: Vec2[] = Array.from({ length: n + 1 }, (_, i) => { const a = (Math.PI * i) / n; return [(o.w / 2) * Math.cos(a), o.h * 0.62 + o.h * 0.38 * Math.sin(a)]; });
  b.at({ z: 0.35, rx: -Math.PI / 2 }, () => b.mat('plaster', o.color).extrude([[-o.w / 2, 0], [o.w / 2, 0], ...arcPoints].map(([x, y]): Vec2 => [x!, y!]), 0.45));
  if (b.lod === 2) return;
  b.mat('limestone-pale', o.stone).tube(arcPoints.map(([x, y]) => [x, y, -0.05]), 0.13, { segments: 5 });
  b.box(o.w + 0.3, 0.2, 0.7, { y: 0, z: 0.1 });
  if (o.text) b.mat('iron-black', '#3b3229').text(o.text, o.size ?? 0.5, { y: o.h * 0.3, z: -0.14, depth: 0.07 });
  else b.at(0, o.h * 0.55, -0.12, () => medallion(b, { r: o.h * 0.22, color: o.stone }));
}
