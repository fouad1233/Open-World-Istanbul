import type { ModelBuilderApi, Vec3 } from '@contracts';
import { type Deck, type Ground, groundAt, type Stretch } from './deck.ts';
import { girder } from './girders.ts';
import { GlowLines } from './glow-lines.ts';
import { blend } from './light-colors.ts';
import { bar, between, slab, stack, type Ring } from './shapes.ts';

/** `horn` two slim curved horns beside the track, `a` legs that meet above the road, `h` upright legs with cross beams, `mast` one column in the middle. */
export type PylonKind = 'horn' | 'a' | 'h' | 'mast';

export interface PylonOptions {
  kind?: PylonKind;
  /** Height above the road. */
  h: number;
  /** Height of the road above the foot. */
  road: number;
  /** Clear width between the legs. */
  width: number;
  color?: string;
  /** Which way the tips of horns lean along the bridge: 1 = with the way (-Z). */
  lean?: 1 | -1 | 0;
}

/** Cross-section of the right leg at the height `v` above the road; below the road `v` is negative. */
function legAt({ kind = 'horn', h, road, width, lean = 0 }: PylonOptions, v: number): Ring {
  const y = road + v, t = Math.max(0, v / h), near = width / 2 + 1.2;
  if (kind === 'horn') {
    const body = (1 - t) ** 1.5, below = Math.max(0, -v / road);
    return { y, x: near + 0.6 - t * 1.6 + below * 0.8, z: -lean * (6.5 * t ** 2.1 - 1.6 * t), w: 1.1 + 1.9 * body, d: 0.7 + 6.6 * body + below * 1.2 };
  }
  if (kind === 'a') return { y, x: Math.max(0.55, near * (1 - Math.min(1, t * 1.18)) + 0.55 + Math.max(0, -v / road) * 1.5), w: 2.4 - t * 0.9, d: 4.4 - t * 1.6 };
  if (kind === 'mast') return { y, x: 0, w: 3 - t * 1.4, d: 4.6 - t * 2.2 };
  return { y, x: near, w: 2.6 - t * 0.6, d: 4.2 - t * 1.4 };
}

/** Pylon of a cable-stayed bridge. Foot at y = 0, the bridge runs along -Z at the height `road`. */
export function pylon(b: ModelBuilderApi, o: PylonOptions): void {
  const { kind = 'horn', h, road, color = '#e4e6e3' } = o;
  const n = kind === 'horn' ? [14, 9, 5][b.lod]! : 3;
  const rings = [legAt(o, -road), ...Array.from({ length: n + 1 }, (_, i) => legAt(o, (h * i) / n))];
  b.mat('metal-painted', color);
  const legs = kind === 'mast' ? [1] : [-1, 1];
  for (const k of legs) {
    stack(b, rings.map((r) => ({ ...r, x: k * r.x! })), { chamfer: 0.45 });
    const r = legAt(o, h * 0.1);
    b.collideBox(r.w, h * 0.6 + road, r.d, { x: k * r.x!, z: r.z });
  }
  if (b.lod === 2 && kind === 'horn') return;
  const beam = (v: number, hh: number, d: number): void => {
    const r = legAt(o, v);
    if (r.x! > r.w * 0.6) b.box(r.x! * 2 - r.w + 0.3, hh, r.d * d, { y: road + v - hh / 2, z: r.z, bevel: 0.12 });
  };
  if (kind === 'horn') {
    beam(-3.2, 1.6, 0.6);
    // Slim ties hold the horns apart.
    for (const t of [0.52, 0.66, 0.8]) beam(h * t, 0.7, 0.35);
  } else if (kind === 'h') for (const t of [0.5, 0.97]) beam(h * t, 2.4, 0.8);
  if (kind !== 'mast') beam(-3, 2.2, 0.8);
  if (b.lod < 2) b.mat('led-red').mirrorX(() => {
    const r = legAt(o, h);
    b.box(0.35, 0.4, 0.35, { x: Math.max(0.2, r.x!), y: road + h, z: r.z });
  });
}

export interface StayedBridgeOptions extends Stretch {
  /** Stations of the pylons. */
  pylons: readonly number[];
  pylon: Omit<PylonOptions, 'road' | 'width' | 'lean'>;
  /** Tips of the horns lean towards the banks (-1), towards the middle (1) or stand upright. */
  lean?: 1 | -1 | 0;
  /** Cables on each side of every pylon and leg: number, distance on the deck, first one from the pylon, part of the pylon height they take (from, to). */
  stays?: { count?: number; step?: number; first?: number; heights?: readonly [number, number]; color?: string };
  girder?: { depth?: number; width?: number; color?: string };
  /** The cables hold the deck by brackets that stand out this far, so that platforms fit between them. */
  bracket?: number;
  ground?: Ground;
  /** Size of the round foundation in the water; 0 = none. */
  foundation?: number;
  glow?: readonly string[];
  glowName?: string;
}

/** Metro bridge over the Golden Horn: 90 + 180 + 90 m, white horn-shaped pylons, nine cables in harp form. */
export const METRO_BRIDGE: StayedBridgeOptions = {
  pylons: [103.5, 283.5], pylon: { kind: 'horn', h: 50 }, lean: -1, stays: { count: 9, step: 7.4, first: 14, heights: [0.4, 0.92] },
  girder: { depth: 4.4, color: '#dcdeda' }, bracket: 2.2, foundation: 12, glow: ['#7fb4ff', '#dfe9ff', '#7fb4ff'],
};

/** Cable-stayed bridge around a deck: pylons, stay cables, steel box girder, foundations and light strips. */
export function stayedBridge(b: ModelBuilderApi, deck: Deck, o: StayedBridgeOptions): void {
  const { pylons, ground = 0, lean = 0, foundation = 0, bracket = 0, glow = [], from = 0, to = deck.length } = o;
  const { count = 9, step = 8, first = 14, heights = [0.4, 0.94], color = '#e9eae6' } = o.stays ?? {};
  girder(b, deck, { kind: 'aero', depth: o.girder?.depth ?? 3, width: o.girder?.width, color: o.girder?.color, from, to });
  const lines = new GlowLines(), mast = o.pylon.kind === 'mast', edge = mast ? 0 : deck.width / 2 - 0.15 + bracket;
  pylons.forEach((s, i) => {
    const p = deck.at(s), y = groundAt(ground, p[0], p[2]), road = p[1] - y;
    // The first half of the pylons leans against the way when the tips point to the banks.
    const tip = (i < pylons.length / 2 ? -1 : 1) * -lean as 1 | -1 | 0;
    const spec: PylonOptions = { ...o.pylon, road, width: deck.width + bracket * 2, lean: tip };
    b.at({ x: p[0], y, z: p[2], ry: deck.yaw(s) }, () => {
      pylon(b, spec);
      if (foundation) {
        b.mat('concrete', '#aaa69c').cylinder(foundation, 2.4, { y: -1.2, segments: 20 }).collideCylinder(foundation, 1.4);
        if (b.detail) b.mat('rubber').ring(14, foundation + 0.05, () => b.box(0.5, 1.7, 0.35, { y: -0.7 }));
      }
    });
    b.anchor(`pylon.${i + 1}.foot`, [p[0], y + 1.2, p[2]], deck.yaw(s));
    const shown = b.lod === 2 ? Math.ceil(count / 2) : count;
    for (const k of mast ? [0] : [-1, 1]) for (const way of [-1, 1]) for (let j = 0; j < shown; j++) {
      const c = (j * (count - 1)) / Math.max(1, shown - 1), below = s + way * (first + c * step);
      if (below < from || below > to) continue;
      const v = o.pylon.h * (heights[0] + ((heights[1] - heights[0]) * c) / Math.max(1, count - 1)), leg = legAt(spec, v);
      const low = deck.at(below, k * edge, -0.1), high = deck.at(s - leg.z! + way * leg.d * 0.3, k * leg.x!);
      const top: Vec3 = [high[0], y + leg.y, high[2]];
      b.mat('metal-painted', color).tube([low, top], [0.09, 0.13, 0.22][b.lod]!, { segments: 6 });
      if (bracket && b.lod < 2) {
        b.mat('metal-painted', o.girder?.color ?? '#9aa3a8');
        bar(b, deck.at(below, k * (deck.width / 2 - 1), -0.7), deck.at(below, k * (edge + 0.3), -0.45), 0.5, 0.7);
      }
      if (b.detail) b.mat('metal-painted', '#8d9599').tube([low, between(low, top, 0.05)], 0.16, { segments: 6 });
      if (glow.length && k !== 0) lines.add([low, between(low, top, 0.97)].map(([a, e, f]): Vec3 => [a, e - 0.14, f]), blend(glow, j / shown), [0.03, 0.09, 0.3][b.lod]!, [below, s], [0, v], [0, 1, 0]);
    }
    if (b.lod < 2) for (const k of [-1, 1]) b.light(deck.at(s, k * (deck.width / 2 + 5), 0.5), { color: '#dfe8ff', intensity: 500, range: 70, direction: [-k * 0.08, 1, 0], angle: 0.4 });
  });
  lines.flush(b, o.glowName);
}

export interface BridgeStationOptions {
  from: number;
  to: number;
  /** Middles of the two tracks to both sides of the way. */
  track?: number;
  /** Width of each side platform. */
  platform?: number;
  /** Top of the platform above the deck. */
  height?: number;
  /** Part of the platform below the roof, 0..1. */
  covered?: number;
  name: string;
}

/** Metro station on a bridge: two side platforms, glass walls towards the water, a slim curved roof, benches, signs and lights. */
export function bridgeStation(b: ModelBuilderApi, deck: Deck, o: BridgeStationOptions): void {
  const { from, to, track = 2.1, platform = 4.2, height = 1.35, covered = 0.55, name } = o;
  const inner = track + 1.55, outer = inner + platform, at = { from, to }, mid = (from + to) / 2, half = ((to - from) * covered) / 2, roof = { from: mid - half, to: mid + half };
  for (const k of [-1, 1] as const) {
    const side = (x0: number, y0: number, x1: number, y1: number) => (k > 0 ? slab(x0, y0, x1, y1) : slab(-x1, y0, -x0, y1));
    b.solid(() => {
      b.mat('terrazzo', '#bdb9b0');
      deck.sweep(b, side(inner, -0.14, outer, height), at);
    });
    if (b.lod === 2) continue;
    b.mat('line-yellow');
    deck.sweep(b, side(inner + 0.5, height, inner + 0.75, height + 0.012), at);
    b.mat('glass', '#a9c6cf');
    deck.sweep(b, side(outer - 0.09, height + 0.1, outer - 0.06, height + 2.3), at);
    b.mat('metal-painted', '#e4e6e3');
    for (const y of [height, height + 2.3]) deck.sweep(b, side(outer - 0.13, y, outer - 0.02, y + 0.1), at);
    b.instances(deck.places(3, { ...at, x: k * (outer - 0.075), y: height }), () => b.box(0.12, 2.35, 0.08, { skip: 'tb' }));
    const yaw = k > 0 ? Math.PI / 2 : -Math.PI / 2;
    b.instances(deck.places(12, { ...roof, x: k * (outer - 0.75), y: height, turn: yaw, ends: false }), () => {
      b.mat('steel').box(2.2, 0.06, 0.45, { y: 0.42 }).box(2.2, 0.5, 0.05, { y: 0.5, z: 0.25 });
      for (const x of [-0.8, 0.8]) b.box(0.06, 0.42, 0.4, { x });
      for (const x of [-0.7, 0, 0.7]) b.anchor('sit.bench', [x, 0.48, 0]);
    });
    deck.places(30, { ...roof, x: k * (outer - 0.16), y: height + 1.35, turn: yaw, ends: false }).forEach((p) => b.at(p, () => b.sign(name, 3.4, 0.6, { background: '#f2f3f1', color: '#1b2a44', glow: 0.7 })));
    b.anchor(`platform.${k > 0 ? 'right' : 'left'}`, deck.at(mid, k * (inner + platform / 2), height), deck.yaw(mid));
  }
  // Roof: one light wing over both platforms, open above the tracks' middle.
  const top = height + 3.5;
  b.mat('metal-painted', '#eceeeb');
  for (const k of [-1, 1]) {
    const wing = ([[0.25, top + 0.95], [inner, top + 0.55], [outer + 0.6, top], [outer + 0.6, top + 0.16], [inner, top + 0.78], [0.25, top + 1.2]] as const).map(([x, y]): [number, number] => [k * x, y]);
    deck.sweep(b, k > 0 ? wing : wing.reverse(), roof);
  }
  if (b.lod === 2) return;
  b.mat('glass', '#b8d0d6');
  deck.sweep(b, slab(-0.3, top + 1.05, 0.3, top + 1.1), roof);
  b.mat('metal-painted', '#d5d8d5').instances(deck.places(9, roof), () => {
    for (const k of [-1, 1]) stack(b, [{ y: height, x: k * (outer - 0.35), w: 0.3, d: 0.3 }, { y: top + 0.1, x: k * (outer - 0.5), w: 0.2, d: 0.5 }], { caps: false });
    b.box(outer * 1.9, 0.18, 0.2, { y: top + 0.35 });
  });
  const lamps = [-1, 1].flatMap((k) => deck.places(4.5, { ...roof, x: k * (inner + platform * 0.45), y: top + 0.18, ends: false }));
  b.mat('led-white', '#f3f7ff').instances(lamps, () => b.box(0.18, 0.06, 2.6));
  lamps.forEach((p, i) => { if (i % 4 === 1) b.light([p.x, p.y - 0.2, p.z], { color: '#eef4ff', intensity: 90, range: 14, when: 'always' }); });
}
