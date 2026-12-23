import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { type Deck, type Ground, groundAt } from './deck.ts';
import { railing, wallCollider } from './furniture.ts';
import { pier } from './piers.ts';
import { bar, slab } from './shapes.ts';

export interface StoneBridgeOptions {
  /** Number of arches, or the clear width of each arch from the start to the end. */
  arches: number | readonly number[];
  /** Width of the piers. */
  pier?: number;
  shape?: 'round' | 'pointed' | 'segmental';
  ground?: Ground;
  /** Masonry between the crown of an arch and the road. */
  crown?: number;
  mat?: string;
  /** Other stone for the arch rings, for example brick. */
  ring?: string;
  parapet?: number;
  /** Pointed cutwaters at the feet of the piers, for bridges over water. */
  cutwater?: boolean;
  /** Small relief arches in the walls above the piers. */
  relief?: boolean;
}

/** Masonry bridge with arches under any deck: Ottoman hump bridges, long causeways, railway viaducts. */
export function stoneBridge(b: ModelBuilderApi, deck: Deck, opts: StoneBridgeOptions): void {
  const { pier: pw = 2.4, shape = 'round', ground = 0, crown = 0.9, mat = 'ashlar-rough', ring = mat, parapet = 0.9, cutwater = false, relief = false } = opts;
  const given = typeof opts.arches === 'number' ? Array.from({ length: opts.arches }, () => 1) : opts.arches;
  const free = deck.length - pw * (given.length + 1), sum = given.reduce((a, v) => a + v, 0);
  if (free <= 0) throw new Error(`stoneBridge: ${given.length} arches with piers of ${pw} m do not fit into ${deck.length.toFixed(1)} m`);
  const w = deck.width / 2, foot = (s: number): number => {
    const p = deck.at(s);
    return groundAt(ground, p[0], p[2]);
  };
  const pieces = [14, 8, 4][b.lod]!;
  let s = 0;
  /** Solid part between two stations, from the ground to the road. */
  const solid = (a: number, e: number): void => {
    b.mat(mat);
    const y0 = foot((a + e) / 2) - 0.3;
    for (const k of [-1, 1]) face(b, deck, k, w, [a, e], [y0, y0]);
    for (const [q, look] of [[a, -1], [e, 1]] as const) {
      const l = low(deck, q, -w, y0), r = low(deck, q, w, y0), lt = deck.at(q, -w), rt = deck.at(q, w);
      if (look < 0) b.quad(l, r, rt, lt);
      else b.quad(r, l, lt, rt);
    }
    if (b.lod < 2) deck.inside(b, (a + e) / 2, () => b.collideBox(w * 2, deck.at((a + e) / 2)[1] - y0, e - a, { y: y0 - deck.at((a + e) / 2)[1] }));
  };
  given.forEach((share, i) => {
    solid(s, s + pw);
    const from = s + pw, l = (share / sum) * free, to = from + l;
    const base = foot(from + l / 2), room = deck.at(from + l / 2)[1] - crown - base;
    const full = shape === 'pointed' ? l * 0.62 : shape === 'round' ? l / 2 : l * 0.28, rise = Math.min(full, room * 0.92), spring = base + room - rise;
    const curve = arch(shape, l, rise, pieces), at = curve.map(([x]) => from + x), y = curve.map(([, v]) => spring + v);
    b.mat(mat);
    for (const k of [-1, 1]) face(b, deck, k, w, at, y);
    for (let j = 1; j < at.length; j++) b.quad(low(deck, at[j - 1]!, w, y[j - 1]!), low(deck, at[j]!, w, y[j]!), low(deck, at[j]!, -w, y[j]!), low(deck, at[j - 1]!, -w, y[j - 1]!));
    if (b.lod < 2) archRing(b, deck, { ring, w, at, y, thick: Math.min(0.75, l * 0.06 + 0.2) });
    s = to;
    if (i < given.length - 1) {
      const mid = to + pw / 2, h = spring - foot(mid);
      if (cutwater && h > 0.6 && b.lod < 2) b.at({ x: deck.at(mid)[0], y: foot(mid) - 0.3, z: deck.at(mid)[2], ry: deck.yaw(mid) }, () => pier(b, Math.min(h + 0.3, 6), { kind: 'stone', width: w * 2 + 0.4, thickness: pw + 0.3, footing: 0 }));
      const top = deck.at(mid)[1] - spring;
      if (relief && top > 3.4 && b.lod < 2) reliefArch(b, deck, mid, w, spring + 0.6, Math.min(pw * 0.55, 2), Math.min(top - 1.8, 3.2));
    }
  });
  solid(s, s + pw);

  b.mat(mat);
  deck.sweep(b, slab(-w - 0.12, -0.42, w + 0.12, -0.1));
  if (parapet) for (const k of [-1, 1]) {
    const x = k * (w - 0.2);
    deck.sweep(b, slab(x - 0.2, 0, x + 0.2, parapet));
    if (b.lod < 2) deck.sweep(b, [[x - 0.27, parapet], [x + 0.27, parapet], [x + 0.2, parapet + 0.14], [x - 0.2, parapet + 0.14]]);
    wallCollider(b, deck, { x, h: parapet, thickness: 0.4 });
  }
}

/** [x, y] points of an arch over a clear width `l`. */
function arch(shape: 'round' | 'pointed' | 'segmental', l: number, rise: number, n: number): Vec2[] {
  return Array.from({ length: n + 1 }, (_, i): Vec2 => {
    // Steps get shorter towards the springing, where the curve is steep.
    const t = shape === 'pointed' ? (1 - Math.cos((Math.PI * i) / n)) / 2 : i / n, u = 2 * t - 1;
    if (shape === 'round') {
      const a = Math.PI * (1 - t);
      return [l / 2 + (l / 2) * Math.cos(a), rise * Math.sin(a)];
    }
    if (shape === 'segmental') return [l * t, rise * (1 - u * u)];
    // Two arcs that meet in a blunt point.
    const v = Math.abs(u);
    return [l * t, rise * (Math.sqrt(Math.max(0, 1 - v ** 2.2)) * 0.86 + 0.14 * (1 - v))];
  });
}

const low = (deck: Deck, s: number, x: number, y: number): Vec3 => {
  const p = deck.at(s, x);
  return [p[0], y, p[2]];
};

/** Side wall between a lower curve and the road; `k` 1 = right side of the way. */
function face(b: ModelBuilderApi, deck: Deck, k: number, w: number, at: readonly number[], y: readonly number[]): void {
  for (let i = 1; i < at.length; i++) {
    const a = low(deck, at[i - 1]!, k * w, y[i - 1]!), c = low(deck, at[i]!, k * w, y[i]!), at0 = deck.at(at[i - 1]!, k * w), at1 = deck.at(at[i]!, k * w);
    if (k > 0) b.quad(a, c, at1, at0);
    else b.quad(c, a, at0, at1);
  }
}

/** Ring of dressed stones that stands out from the wall. */
function archRing(b: ModelBuilderApi, deck: Deck, o: { ring: string; w: number; at: readonly number[]; y: readonly number[]; thick: number }): void {
  const n = o.at.length, l = o.at[n - 1]! - o.at[0]!;
  b.mat(o.ring, o.ring === 'ashlar-rough' ? '#b9ab8f' : undefined);
  const outer = o.at.map((s, i): Vec2 => {
    const p = [o.at[Math.max(0, i - 1)]!, o.y[Math.max(0, i - 1)]!], q = [o.at[Math.min(n - 1, i + 1)]!, o.y[Math.min(n - 1, i + 1)]!];
    const d = Math.hypot(q[0]! - p[0]!, q[1]! - p[1]!) || 1;
    return [Math.min(Math.max(s - ((q[1]! - p[1]!) / d) * o.thick, o.at[0]! - o.thick), o.at[0]! + l + o.thick), o.y[i]! + ((q[0]! - p[0]!) / d) * o.thick];
  });
  const e = o.w + 0.09;
  for (const k of [-1, 1]) for (let i = 1; i < n; i++) {
    const a = low(deck, o.at[i - 1]!, k * e, o.y[i - 1]!), c = low(deck, o.at[i]!, k * e, o.y[i]!), d = low(deck, outer[i]![0], k * e, outer[i]![1]), f = low(deck, outer[i - 1]![0], k * e, outer[i - 1]![1]);
    const di = low(deck, outer[i]![0], k * o.w, outer[i]![1]), fi = low(deck, outer[i - 1]![0], k * o.w, outer[i - 1]![1]);
    if (k > 0) b.quad(a, c, d, f).quad(f, d, di, fi);
    else b.quad(c, a, f, d).quad(d, f, fi, di);
  }
}

function reliefArch(b: ModelBuilderApi, deck: Deck, s: number, w: number, y: number, width: number, h: number): void {
  const road = deck.at(s)[1];
  b.mat('black', '#2b2620');
  // A dark niche; the depth is painted, nobody gets there.
  for (const k of [-1, 1]) deck.inside(b, s, () => b.at({ x: k * (w + 0.015), y: y - road, ry: (-k * Math.PI) / 2 }, () => {
    const top: Vec3[] = Array.from({ length: 7 }, (_, i): Vec3 => [(-width / 2) * Math.cos((Math.PI * i) / 6), h - width / 2 + (width / 2) * Math.sin((Math.PI * i) / 6), 0]);
    b.polygon([[width / 2, 0, 0], [-width / 2, 0, 0], ...top]);
  }));
}

/** Small bridge for a park: `wood` bowed timber beams, `iron` filigree arch, `rustic` round logs. The deck line gives the bow. */
export function parkBridge(b: ModelBuilderApi, deck: Deck, opts: { style?: 'wood' | 'iron' | 'rustic'; color?: string } = {}): void {
  const { style = 'wood' } = opts, color = opts.color ?? { wood: '#8a3b2c', iron: '#2f4a40', rustic: '#7b6449' }[style], w = deck.width / 2;
  b.mat('wood-deck');
  b.solid(() => deck.sweep(b, slab(-w, -0.08, w, 0), { step: 3 }));
  b.mat(style === 'iron' ? 'metal-painted' : style === 'rustic' ? 'bark' : 'wood-painted', color);
  for (const x of [-w + 0.12, 0, w - 0.12]) deck.sweep(b, slab(x - 0.09, -0.38, x + 0.09, -0.08));
  if (b.lod === 2) return;
  if (b.detail) b.mat('wood-deck', '#7b6850').instances(deck.places(0.42, { y: 0 }), () => b.box(w * 2 + 0.12, 0.015, 0.36, { skip: 'b' }));
  b.mat(style === 'iron' ? 'metal-painted' : style === 'rustic' ? 'bark' : 'wood-painted', color);
  for (const k of [-1, 1]) {
    const x = k * (w - 0.08);
    if (style === 'iron') railing(b, deck, { x, style: 'iron', h: 1.05, color, post: 1.1 });
    else {
      const post = style === 'wood' ? 1.5 : 1.2, stations = Array.from({ length: Math.round(deck.length / post) + 1 }, (_, i, n = Math.round(deck.length / post)) => (deck.length * i) / n);
      if (style === 'wood') deck.sweep(b, slab(x - 0.07, 0.98, x + 0.07, 1.06), { step: 1.5 });
      else b.tube(stations.map((s) => deck.at(s, x, 1)), 0.05, { segments: 7 });
      for (const [i, s] of stations.entries()) {
        const p = deck.at(s, x);
        b.at({ x: p[0], y: p[1], z: p[2], ry: deck.yaw(s) }, () => (style === 'wood' ? b.box(0.12, 1.1, 0.12, { bevel: 0.015 }) : b.cylinder(0.06, 1.05, { segments: 7 })));
        if (i === 0 || !b.detail) continue;
        const [a, c] = [stations[i - 1]!, s];
        bar(b, deck.at(a, x, 0.15), deck.at(c, x, 0.92), 0.05);
        bar(b, deck.at(a, x, 0.92), deck.at(c, x, 0.15), 0.05);
      }
      wallCollider(b, deck, { x, h: 1 });
    }
  }
}
