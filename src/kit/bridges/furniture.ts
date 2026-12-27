/** What stands on a bridge deck. Everything runs along a `Deck`; `x` is measured to the right of the way. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import type { Deck, Place, Stretch } from './deck.ts';
import { thread } from './thread.ts';
import { bar, slab } from './shapes.ts';

/** Long thin collision boxes that follow the deck at the offset `x`. */
export function wallCollider(b: ModelBuilderApi, deck: Deck, opts: Stretch & { x: number; h: number; thickness?: number; y?: number }): void {
  const { x, h, thickness = 0.3, y = 0 } = opts;
  const path = deck.path({ from: opts.from, to: opts.to, x, y, step: 80, tolerance: 0.3 });
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1]!, q = path[i]!, dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], flat = Math.hypot(dx, dz);
    b.at({ x: p[0], y: p[1], z: p[2], ry: Math.atan2(dx, dz) }, () => b.at({ rx: -Math.atan2(dy, flat) }, () => b.collideBox(thickness, h, Math.hypot(flat, dy), { z: Math.hypot(flat, dy) / 2 })));
  }
}

export interface RailingOptions extends Stretch {
  /** One railing or several at once; those of one call share their draw calls. */
  x: number | readonly number[];
  /** `rails` long tubes as on motorway bridges, `bars` upright bars, `fence` tall safety fence, `glass` panes, `iron` old crossed iron. */
  style?: 'rails' | 'bars' | 'fence' | 'glass' | 'iron';
  h?: number;
  color?: string;
  /** Distance of the posts. */
  post?: number;
  collide?: boolean;
  /** Stretches that stay open as gates for stairs, lifts and piers. */
  gaps?: ReadonlyArray<Required<Stretch>>;
  /** Writes posts and bars into the mesh of the node instead of instancing them: fewer draw calls on short moving parts. */
  merged?: boolean;
}

/** Parts of `from`..`to` that lie outside of the gaps. */
function stretches(from: number, to: number, gaps: ReadonlyArray<Required<Stretch>>): Array<Required<Stretch>> {
  const out: Array<Required<Stretch>> = [];
  let start = from;
  for (const g of [...gaps].sort((p, q) => p.from - q.from)) {
    if (g.from - start > 0.3) out.push({ from: start, to: Math.min(g.from, to) });
    start = Math.max(start, g.to);
  }
  if (to - start > 0.3) out.push({ from: start, to });
  return out;
}

/** Railing at the edge of a deck: five styles, posts instanced. */
export function railing(b: ModelBuilderApi, deck: Deck, opts: RailingOptions): void {
  const { style = 'rails', color = '#8e979c', from = 0, to = deck.length, gaps = [] } = opts;
  const h = opts.h ?? (style === 'fence' ? 2.4 : 1.15), post = opts.post ?? (style === 'fence' ? 3 : 2), parts = [opts.x].flat().flatMap((x: number) => stretches(from, to, gaps).map((p) => ({ ...p, x })));
  if (opts.collide !== false) for (const p of parts) wallCollider(b, deck, { h, ...p });
  if (!parts.length) return;
  b.mat('metal-painted', color);
  const line = (r: number, y: number): void => { for (const p of parts) thread(b, deck.path({ from: p.from, to: p.to, x: p.x, y, step: [60, 160, Infinity][b.lod], tolerance: [0.03, 0.25, 1.2][b.lod] }), r); };
  if (b.lod === 2) return line(0.07, h - 0.05);
  const repeat = (places: readonly Place[], draw: () => unknown): void => { if (opts.merged) for (const p of places) b.at(p, () => void draw()); else b.instances(places, () => void draw()); };
  const rail = (r: number, y0: number, y1: number): void => { for (const p of parts) deck.sweep(b, slab(p.x - r, y0, p.x + r, y1), p); };
  if (b.lod === 1) {
    // From far away a railing is a rail over a gap.
    line(0.06, h - 0.06);
    line(0.04, h * 0.4);
    return;
  }
  rail(0.06, h - 0.07, h);
  const levels = style === 'rails' ? [0.18, 0.4, 0.62, 0.84] : style === 'fence' ? [0.05, 0.5] : [0.1];
  for (const k of levels) line(0.025, h * k);
  repeat(parts.flatMap((p) => deck.places(post, p)), () => b.box(0.08, h - 0.07, 0.1, { skip: 'tb' }));
  if (style === 'rails') return;
  // All stretches share one field, hence one draw call; the fields overlap a little to fill each stretch.
  const field = Math.min(post, ...parts.map((p) => p.to - p.from));
  const fields = parts.flatMap((p) => {
    const free = p.to - p.from - field, n = Math.ceil(free / field - 1e-6);
    return deck.places(n ? free / n : 1, { from: p.from + field / 2, to: p.to - field / 2, x: p.x }).slice(0, n + 1);
  });
  if (style === 'glass') {
    b.mat('glass');
    repeat(fields, () => b.box(0.02, h - 0.25, field - 0.14, { y: 0.14, skip: 'tb' }));
    return;
  }
  repeat(fields, () => {
    if (style === 'iron') {
      for (const k of [-1, 1]) bar(b, [0, 0.12, (-k * field) / 2], [0, h - 0.1, (k * field) / 2], 0.02, 0.05);
      b.at({ x: 0.02, y: h * 0.55 - 0.16, ry: Math.PI / 2 }, () => b.box(0.32, 0.32, 0.04, { skip: 'tb' }));
      return;
    }
    const bars = Math.round(field / (style === 'fence' ? 0.25 : 0.2));
    // Flat bars: two faces each are enough at this thickness.
    for (let i = 0; i < bars; i++) b.box(0.012, h - 0.15, 0.03, { y: 0.1, z: ((i + 0.5) / bars - 0.5) * field, skip: 'tbfk' });
  });
}

const W_BEAM: readonly Vec2[] = [[0, 0.45], [0.05, 0.5], [0.01, 0.56], [0.01, 0.62], [0.05, 0.68], [0, 0.75]];

/** Steel guard rail with a folded beam on one side or on both; `side` = where the traffic is. */
export function guardRail(b: ModelBuilderApi, deck: Deck, opts: Stretch & { x: number; side?: -1 | 1 | 'both'; step?: number; double?: boolean }): void {
  const { x, side = -1, step = 4, double = false, from, to } = opts;
  wallCollider(b, deck, { x, h: 0.8, from, to });
  if (b.lod === 2) return;
  b.mat('steel', '#a9aeb1');
  for (const k of side === 'both' ? [-1, 1] : [side]) {
    for (const lift of double ? [0, 0.34] : [0]) {
      const face = W_BEAM.map(([u, v]): Vec2 => [x + k * (0.1 + u), v + lift]), back = W_BEAM.map(([u, v]): Vec2 => [x + k * (0.095 + u), v + lift]);
      if (b.lod === 1) deck.sweep(b, slab(x + k * 0.12 - 0.03, 0.45, x + k * 0.12 + 0.03, 0.75), { from, to });
      else {
        deck.sweep(b, k > 0 ? face : [...face].reverse(), { from, to, open: true });
        deck.sweep(b, k > 0 ? [...back].reverse() : back, { from, to, open: true });
      }
    }
  }
  if (b.detail) b.instances(deck.places(step, { from, to, x }), () => b.box(0.12, double ? 1.1 : 0.78, 0.1, { skip: 'b' }));
}

/** Concrete barrier with the sloping foot, for the median or the edge. */
export function concreteBarrier(b: ModelBuilderApi, deck: Deck, opts: Stretch & { x?: number; h?: number } = {}): void {
  const { x = 0, h = 0.85, from, to } = opts;
  wallCollider(b, deck, { x, h, from, to, thickness: 0.5 });
  if (b.lod === 2) return;
  b.mat('concrete', '#b3b0a8');
  deck.sweep(b, [[x - 0.3, 0], [x + 0.3, 0], [x + 0.3, 0.08], [x + 0.13, 0.33], [x + 0.08, h], [x - 0.08, h], [x - 0.13, 0.33], [x - 0.3, 0.08]], { from, to });
}

/** Sound wall between steel posts: `panel` ribbed metal below with glass on top, `glass` all glass, `wood` planks. */
export function soundWall(b: ModelBuilderApi, deck: Deck, opts: Stretch & { x: number; h?: number; style?: 'panel' | 'glass' | 'wood'; color?: string; step?: number }): void {
  const { x, h = 3.5, style = 'panel', color = '#6f8f86', step = 4, from = 0, to = deck.length } = opts;
  wallCollider(b, deck, { x, h, from, to });
  if (b.lod === 2) {
    b.mat('metal-painted', color);
    deck.sweep(b, slab(x - 0.1, 0, x + 0.1, h), { from, to });
    return;
  }
  const solid = style === 'glass' ? 0.6 : style === 'wood' ? h : h * 0.55;
  if (style === 'wood') b.mat('wood-weathered');
  else if (style === 'glass') b.mat('concrete');
  else b.mat('corrugated', color);
  deck.sweep(b, slab(x - 0.07, 0, x + 0.07, solid), { from, to });
  if (solid < h) {
    b.mat('glass', '#9fc0c4');
    deck.sweep(b, slab(x - 0.015, solid, x + 0.015, h), { from, to });
  }
  b.mat('metal-painted', '#7b8488');
  deck.sweep(b, slab(x - 0.08, h, x + 0.08, h + 0.08), { from, to });
  b.instances(deck.places(b.lod ? step * 2 : step, { from, to, x }), () => b.box(0.2, h + 0.12, 0.16, { skip: 'b' }));
}

export interface LampOptions extends Stretch {
  x?: number;
  h?: number;
  step?: number;
  /** Arms point to the left, to the right, or to both sides. */
  arms?: 'left' | 'right' | 'both';
  reach?: number;
  color?: string;
  /** Every nth lamp gives real light; 0 = none. */
  light?: number;
}

/** Row of road lamps with curved arms and glowing heads. */
export function lampMasts(b: ModelBuilderApi, deck: Deck, opts: LampOptions = {}): void {
  const { x = 0, h = 11, step = 38, arms = 'both', reach = 2.2, color = '#9aa2a6', light = 1, from, to } = opts;
  const places = deck.places(step, { from, to, x, ends: false });
  if (b.lod === 2) {
    // The chain of lights is what remains of a road at night.
    for (const p of places.filter((_, i) => i % 2 === 0)) {
      b.mat('metal-painted', color);
      thread(b, [[p.x, p.y, p.z], [p.x, p.y + h, p.z]], 0.09);
      b.mat('lamp', '#ffd9a0');
      thread(b, [[p.x, p.y + h, p.z], [p.x, p.y + h + 0.6, p.z]], 0.2);
    }
    return;
  }
  const sides = arms === 'both' ? [-1, 1] : arms === 'left' ? [-1] : [1];
  b.instances(places, () => {
    b.mat('metal-painted', color);
    if (b.detail) b.box(0.42, 0.5, 0.42, { bevel: 0.04 }).cylinder(0.11, h - 0.6, { top: 0.07, segments: 8, y: 0.5, caps: false });
    else b.box(0.2, h, 0.2, { skip: 'b' });
    for (const k of sides) {
      if (b.detail) b.tube([[0, h - 0.8, 0], [k * 0.25, h - 0.2, 0], [k * reach * 0.6, h + 0.12, 0], [k * reach, h + 0.18, 0]], 0.045, { segments: 6 });
      b.mat('metal-painted', color).box(0.75, 0.12, 0.3, { x: k * (reach + 0.25), y: h + 0.14, bevel: 0.03 });
      b.mat('lamp', '#ffe2b0').box(0.6, 0.04, 0.22, { x: k * (reach + 0.25), y: h + 0.1 });
    }
  });
  places.forEach((p, i) => {
    if (light && i % light === 0) b.at(p, () => { for (const k of sides) b.light([k * reach, h, 0], { color: '#ffd7a0', intensity: 160, range: 30, direction: [0, -1, 0], angle: 1.15 }); });
  });
  for (const p of places) b.at(p, () => b.collideCylinder(0.2, h));
}

export interface GantrySign {
  text: string;
  /** Offset of its centre from the middle of the gantry, to the right of the way. */
  x?: number;
  w?: number;
  h?: number;
  /** `motorway` green, `road` blue, `lane` black matrix sign with amber letters. */
  kind?: 'motorway' | 'road' | 'lane';
}
const SIGN_LOOK = { motorway: ['#0f7a45', '#ffffff', 0.3], road: ['#1d4b9a', '#ffffff', 0.3], lane: ['#0c0d0e', '#ffb02e', 1] } as const;

/** Sign gantry over the road at the station `s`; drivers going along the way read the signs. */
export function gantry(b: ModelBuilderApi, deck: Deck, opts: { s: number; signs: readonly GantrySign[]; width?: number; h?: number; kind?: 'portal' | 'cantilever'; back?: boolean; x?: number }): void {
  const { s, signs, width = deck.width - 1, h = 6.2, kind = 'portal', back = false, x = 0 } = opts;
  // Drivers look along -Z, so the readable front must face +Z.
  deck.inside(b, s, () => b.at({ x, ry: back ? 0 : Math.PI }, () => {
    const posts = kind === 'portal' ? [-width / 2, width / 2] : [-width / 2];
    const depth = 0.9, top = h + 1.1;
    b.mat('steel', '#a4abaf');
    if (b.lod === 2) return;
    for (const p of posts) {
      b.box(0.45, top, 0.45, { x: p, z: 0.45, skip: 'b' }).collideBox(0.5, top, 0.5, { x: p, z: 0.45 });
      if (b.detail) b.box(0.9, 0.06, 0.9, { x: p, z: 0.45 });
    }
    if (b.lod === 1) b.box(width, 1.1, depth, { y: h, z: 0.45 });
    else {
      for (const y of [h, top]) for (const z of [0.05, 0.85]) b.box(width + 0.4, 0.12, 0.12, { y: y - 0.06, z });
      const n = Math.round(width / 1.4), f = width / n;
      for (let i = 0; i < n; i++) {
        const a = -width / 2 + i * f, up = i % 2 === 0;
        for (const z of [0.05, 0.85]) bar(b, [a, up ? h : top, z], [a + f, up ? top : h, z], 0.06);
        bar(b, [a, h, up ? 0.05 : 0.85], [a + f, h, up ? 0.85 : 0.05], 0.05);
      }
    }
    for (const sign of signs) {
      const look = SIGN_LOOK[sign.kind ?? 'motorway'], w = sign.w ?? (sign.kind === 'lane' ? 1.6 : 6), sh = sign.h ?? (sign.kind === 'lane' ? 1.6 : 2.4);
      b.at({ x: -(sign.x ?? 0), y: h + 0.55 - sh / 2, z: -0.12 }, () => {
        b.mat('metal-painted', '#6d7377').box(w + 0.1, sh + 0.1, 0.08, { y: -0.05, z: 0.05 });
        b.sign(sign.text, w, sh, { background: look[0], color: look[1], glow: look[2] });
      });
    }
  }));
}

/** Steel fingers across the road where two parts of a bridge meet. */
export function expansionJoint(b: ModelBuilderApi, deck: Deck, opts: { s: number; width?: number; gap?: number }): void {
  const { s, width = deck.width, gap = 0.5 } = opts;
  if (b.lod > 0) return;
  deck.inside(b, s, () => {
    // A few millimetres above the asphalt, or both would flicker.
    b.mat('rubber').box(width, 0.012, gap, { skip: 'b' });
    b.mat('metal-plate').box(width, 0.018, 0.18, { z: -gap / 2, skip: 'b' }).box(width, 0.018, 0.18, { z: gap / 2, skip: 'b' });
    const n = Math.min(80, Math.round(width / 0.4));
    b.mat('steel', '#7d8386');
    for (let i = 0; i < n; i++) b.quad([(i / n - 0.5) * width, 0.017, gap / 2], [((i + 0.55) / n - 0.5) * width, 0.017, gap / 2], [((i + 0.55) / n - 0.5) * width, 0.017, -gap * 0.3], [(i / n - 0.5) * width, 0.017, -gap * 0.3]);
  });
}

/** Narrow grating walkway with handrails for inspectors, hung below or beside a girder. `y` = its floor below the road. */
export function inspectionWalkway(b: ModelBuilderApi, deck: Deck, opts: Stretch & { x: number; y: number; w?: number; hang?: number }): void {
  const { x, y, w = 0.9, hang = 0, from = 0, to = deck.length } = opts;
  if (b.lod === 2) return;
  b.mat('metal-plate', '#7e868a');
  deck.sweep(b, slab(x - w / 2, y - 0.06, x + w / 2, y), { from, to });
  wallCollider(b, deck, { x, h: 0.1, thickness: w, y: y - 0.1, from, to });
  if (!b.detail) return;
  b.mat('metal-painted', '#8d9599');
  for (const k of [-1, 1]) for (const h of [0.55, 1.05]) deck.sweep(b, slab(x + (k * w) / 2 - 0.02, y + h - 0.02, x + (k * w) / 2 + 0.02, y + h + 0.02), { from, to });
  b.instances(deck.places(3, { from, to, x, y: y - 0.06 }), () => {
    for (const k of [-1, 1]) b.box(0.05, Math.max(1.11, hang), 0.05, { x: (k * w) / 2, skip: 'tb' });
    b.box(w, 0.08, 0.08, { y: -0.08 });
  });
}

export interface RoadwayOptions extends Stretch {
  /** Lanes to the right and to the left of the middle. */
  lanes?: readonly [number, number];
  laneWidth?: number;
  /** Width of the reserve in the middle. */
  median?: number;
  /** Raised walkway on both sides, metres. */
  walk?: number;
  surface?: string;
}

/** Road surface with lane lines and raised walkways, for bridges that are not in the map and for pictures. The game draws the deck itself. */
export function roadway(b: ModelBuilderApi, deck: Deck, opts: RoadwayOptions = {}): void {
  const { lanes = [2, 2], laneWidth = 3.5, median = 0, walk = 0, surface = 'asphalt', from, to } = opts;
  const w = deck.width / 2, at = { from, to };
  b.solid(() => {
    b.mat(surface);
    deck.sweep(b, slab(-w + walk, -0.12, w - walk, 0), at);
    if (walk) for (const k of [-1, 1]) {
      b.mat('paving-slab');
      deck.sweep(b, k > 0 ? slab(w - walk, -0.12, w, 0.16) : slab(-w, -0.12, -w + walk, 0.16), at);
    }
  });
  if (b.lod === 2) return;
  b.mat('line-white');
  const line = (x: number): void => deck.sweep(b, slab(x - 0.075, 0, x + 0.075, 0.008), at);
  for (const [k, n] of [[1, lanes[0]], [-1, lanes[1]]] as const) {
    line(k * (median / 2 + 0.1));
    line(k * (median / 2 + 0.2 + n * laneWidth));
    if (b.detail) for (let i = 1; i < n; i++) {
      b.instances(deck.places(12, { ...at, x: k * (median / 2 + 0.2 + i * laneWidth), y: 0.008, ends: false }), () => b.box(0.14, 0.004, 4, { skip: 'b' }));
    }
  }
}

/** Places for brackets and other small parts at both edges of the deck; those on the left are turned round. */
export function bothEdges(deck: Deck, step: number, x: number, opts: Stretch & { y?: number; ends?: boolean } = {}): Place[] {
  return [...deck.places(step, { ...opts, x }), ...deck.places(step, { ...opts, x: -x, turn: Math.PI })];
}
