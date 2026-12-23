import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { type Deck, type Ground, groundAt } from './deck.ts';
import { bothEdges, expansionJoint, guardRail, lampMasts, railing } from './furniture.ts';
import { girder } from './girders.ts';
import { GlowLines } from './glow-lines.ts';
import { blend } from './light-colors.ts';
import { type PierKind, piers } from './piers.ts';
import { bar, slab } from './shapes.ts';
import { type SuspensionTowerOptions, suspensionTower } from './towers.ts';

export interface SuspensionBridgeOptions {
  /** Distance of the towers. */
  span: number;
  /** Station of the first tower; default: the main span lies in the middle of the deck. */
  start?: number;
  /** Height of the cable saddles in the frame of the model. */
  top: number;
  /** How far the main cable hangs below the saddles. */
  sag: number;
  /** Distance of the two main cables. */
  cables: number;
  cableRadius?: number;
  /** Foot height of the first and the second tower in the frame of the model. */
  feet: Vec2;
  tower: Omit<SuspensionTowerOptions, 'h' | 'road' | 'fall'>;
  /** From the towers to the anchor blocks. */
  sides: Vec2;
  /** How far the girder with its railings goes on behind the towers; default to the anchor blocks. Short where the road reaches the hillside. */
  ends?: Vec2;
  /** Height at which the cables enter the anchor blocks; default a little above the ground. */
  anchorage?: Vec2;
  /** `inclined` hangers form a zigzag. */
  hangers?: { kind?: 'vertical' | 'inclined'; step?: number };
  girder?: { depth?: number; width?: number };
  /** Width of the walkway outside the cables on each side; 0 = none. */
  walkway?: number;
  /** Piers below the side spans; `step` 0 = none. */
  sidePiers?: { kind?: PierKind; step?: number };
  ground?: Ground;
  /** Colours of the light strips from one end to the other; an empty list leaves them out. */
  glow?: readonly string[];
  /** Name of the movable part that holds the light strips. */
  glowName?: string;
  /** Lamps, railings, guard rails. */
  furniture?: boolean;
  lamps?: 'edges' | 'median' | 'none';
}

export interface SuspensionLayout {
  /** Stations of the towers and of the anchor blocks. */
  towers: Vec2;
  anchors: Vec2;
  /** Point of a main cable; `side` 1 = right of the way. */
  cable(side: 1 | -1, s: number): Vec3;
}

/** 15 July Martyrs Bridge (1973): 1,074 m, slanted legs on the shore, vertical hangers since 2015; pass `hangers: { kind: 'inclined' }` for the years before. */
export const MARTYRS_BRIDGE: SuspensionBridgeOptions = {
  span: 1074, top: 165, sag: 93, cables: 28, cableRadius: 0.29, feet: [4, 4],
  tower: { spread: [17.6, 14], foot: [5.4, 7.6], head: [3.7, 4.6], beams: [{ y: 157.5, h: 5 }, { y: 112, h: 5.6 }, { y: 52, h: 5.6 }], pedestal: 6, color: '#c9c6c0' },
  sides: [231, 255], hangers: { step: 17.9 }, girder: { depth: 3, width: 28 }, walkway: 2.7, sidePiers: { kind: 'slender', step: 46 },
  glow: ['#2f4bff', '#7a2cff', '#ff2438', '#7a2cff', '#2f4bff'], lamps: 'edges',
};

/** Fatih Sultan Mehmet Bridge (1988): 1,090 m, upright towers on the hillsides, vertical hangers, eight lanes and no walkway. */
export const FATIH_BRIDGE: SuspensionBridgeOptions = {
  span: 1090, top: 166, sag: 91, cables: 33.8, cableRadius: 0.385, feet: [58, 58],
  tower: { spread: [16.9, 16.9], foot: [4.6, 5.4], head: [3.6, 4.2], beams: [{ y: 102, h: 4.6 }, { y: 49, h: 4.6 }], pedestal: 7, color: '#b9c0c4' },
  sides: [210, 210], ends: [26, 26], hangers: { step: 17.92 }, girder: { depth: 3, width: 33.8 }, walkway: 2.8, sidePiers: { step: 0 },
  glow: ['#19b7ff', '#2f4bff', '#19b7ff'], lamps: 'median',
};

/** Suspension bridge around a deck: towers, main cables, hangers, box girder, anchor blocks and running lights. Sea level is y = 0. */
export function suspensionBridge(b: ModelBuilderApi, deck: Deck, o: SuspensionBridgeOptions): SuspensionLayout {
  const { span, top, sag, feet, sides, ground = 0, glow = [], furniture = true, lamps = 'edges' } = o;
  const s0 = o.start ?? (deck.length - span) / 2, s1 = s0 + span, x = o.cables / 2;
  const anchors: Vec2 = [s0 - sides[0], s1 + sides[1]], [e0, e1] = o.ends ?? sides, ends: Vec2 = [s0 - e0, s1 + e1];
  const gw = o.girder?.width ?? o.cables, depth = o.girder?.depth ?? 3, walk = o.walkway ?? 0, edge = gw / 2 + walk;
  const entry = anchors.map((s, i) => {
    const p = deck.at(s);
    return o.anchorage?.[i] ?? Math.min(p[1] - 2, groundAt(ground, p[0], p[2]) + 6);
  }) as [number, number];

  const cableY = (s: number): number => {
    if (s < s0) return top + ((entry[0] - top) * (s0 - s)) / sides[0] - side(s0 - s, sides[0]);
    if (s > s1) return top + ((entry[1] - top) * (s - s1)) / sides[1] - side(s - s1, sides[1]);
    const t = (s - s0) / span;
    return top - 4 * sag * t * (1 - t);
  };
  const cable = (k: 1 | -1, s: number): Vec3 => {
    const p = deck.at(s, k * x);
    return [p[0], cableY(s), p[2]];
  };

  const slope = (4 * sag) / span;
  ([[s0, feet[0], [slope, (top - entry[0]) / sides[0]]], [s1, feet[1], [(top - entry[1]) / sides[1], slope]]] as const).forEach(([s, foot, fall], i) => {
    const p = deck.at(s);
    b.at({ x: p[0], y: foot, z: p[2], ry: deck.yaw(s) }, () => suspensionTower(b, { ...o.tower, h: top - foot, road: p[1] - foot, fall: fall as Vec2 }));
    b.anchor(`tower.${i + 1}.top`, [p[0], top, p[2]], deck.yaw(s));
    b.anchor(`tower.${i + 1}.foot`, [p[0], foot, p[2]], deck.yaw(s));
    if (b.lod < 2) for (const k of [-1, 1]) b.light(deck.at(s, k * (o.tower.spread[0] + 6), 6), { color: '#cfd8ff', intensity: 900, range: 130, direction: [-k * 0.1, 1, 0], angle: 0.35 });
  });

  // The girder of the main span hangs; behind the towers it stands on piers or on the hillside.
  girder(b, deck, { kind: 'aero', depth, width: gw, from: ends[0], to: ends[1] });
  drawCables(b, o, { cable, s0, s1, anchors });
  const stations = drawHangers(b, deck, o, { cable, s0, s1, bottom: Math.min(x, gw / 2 - 0.4) });
  anchorBlocks(b, deck, { anchors, entry, x, ground, width: gw });
  if (o.sidePiers?.step !== 0) {
    const { kind = 'slender', step = 45 } = o.sidePiers ?? {};
    const row = (from: number, l: number): number[] => Array.from({ length: Math.max(0, Math.round(l / step) - 1) }, (_, i, n = Math.round(l / step)) => from + (l * (i + 1)) / n);
    piers(b, deck, [...row(ends[0], e0), ...row(s1, e1)], { kind, width: gw * 0.75, ground, drop: 0.14 + depth });
  }
  if (walk) walkways(b, deck, ends, gw / 2, edge);
  if (furniture) furnish(b, deck, { ends, s0, s1, walk, edge, inner: gw / 2 - 1.2, lamps, depth });
  if (glow.length) lightStrips(b, deck, o, { cable, stations, s0, s1, edge });
  return { towers: [s0, s1], anchors, cable };
}

/** Slack of a cable that carries nothing. */
const side = (t: number, l: number): number => (4 * 0.012 * l * (t / l) * (1 - t / l));

interface CableFrame { cable: SuspensionLayout['cable']; s0: number; s1: number }

function drawCables(b: ModelBuilderApi, o: SuspensionBridgeOptions, c: CableFrame & { anchors: Vec2 }): void {
  const r = o.cableRadius ?? 0.3;
  // Far away the cables get thicker, or they would break up into dots.
  const radius = [r, Math.max(r, 0.65), 1.2][b.lod]!, main = [60, 30, 12][b.lod]!, back = [6, 4, 2][b.lod]!;
  const run = (from: number, to: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
  const stations = [...run(c.anchors[0], c.s0, back), ...run(c.s0, c.s1, main).slice(1), ...run(c.s1, c.anchors[1], back).slice(1)];
  for (const k of [-1, 1] as const) {
    b.mat('metal-painted', '#a8aba9').tube(stations.map((s) => c.cable(k, s)), radius, { segments: 8 });
    if (!b.detail) continue;
    for (const d of [-0.55, 0.55]) {
      b.tube(stations.map((s): Vec3 => {
        const p = c.cable(k, s), q = c.cable(k, s + 0.5), dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz) || 1;
        return [p[0] - (dz / l) * d, p[1] + 1.25, p[2] + (dx / l) * d];
      }), 0.022, { segments: 3 });
    }
  }
}

/** Returns the hangers: station on the deck and on the cable. */
function drawHangers(b: ModelBuilderApi, deck: Deck, o: SuspensionBridgeOptions, c: CableFrame & { bottom: number }): Vec2[] {
  const { kind = 'vertical', step = 18 } = o.hangers ?? {};
  const n = Math.round(o.span / step), f = o.span / n;
  const pairs: Vec2[] = [];
  for (let i = 1; i < n; i++) {
    const s = c.s0 + i * f;
    if (kind === 'vertical') pairs.push([s, s]);
    else pairs.push([s - f / 2, s], [s + f / 2, s]);
  }
  const drawn = b.lod === 2 ? pairs.filter((_, i) => i % (kind === 'vertical' ? 2 : 3) === 0) : pairs;
  const foot = (k: number, s: number): Vec3 => deck.at(s, k * c.bottom, -0.3);
  for (const k of [-1, 1] as const) {
    b.mat('metal-painted', '#b4b7b5');
    for (const [below, above] of drawn) {
      const p = foot(k, below), q = c.cable(k, above);
      if (q[1] - p[1] < 0.8) continue;
      if (b.lod === 2) {
        const t = deck.at(below + 0.4, k * c.bottom, -0.3), e: Vec3 = [t[0] - p[0], 0, t[2] - p[2]];
        const a: Vec3 = [p[0] + e[0], p[1], p[2] + e[2]], d: Vec3 = [q[0] + e[0], q[1], q[2] + e[2]];
        b.quad(p, a, d, q).quad(a, p, q, d);
      } else if (b.lod === 1 || kind === 'inclined') b.tube([p, q], b.lod ? 0.2 : 0.05, { segments: 5 });
      else {
        // Two ropes side by side.
        for (const w of [-0.16, 0.16]) {
          const e = deck.at(below + w, k * c.bottom, -0.3);
          b.tube([e, [q[0] + e[0] - p[0], q[1], q[2] + e[2] - p[2]]], 0.034, { segments: 4 });
        }
      }
    }
    if (!b.detail) continue;
    const r = (o.cableRadius ?? 0.3) + 0.09;
    for (const s of new Set(pairs.map(([, above]) => above))) {
      b.mat('metal-painted', '#9b9f9e').tube([c.cable(k, s - 0.55), c.cable(k, s + 0.55)], r, { segments: 8 });
      const p = c.cable(k, s);
      b.at({ x: p[0], y: p[1] + r, z: p[2], ry: deck.yaw(s) }, () => { for (const w of [-0.55, 0.55]) b.box(0.04, 1.27 - r, 0.04, { x: w, skip: 'tb' }); });
      b.at({ x: p[0], y: p[1] + r - 0.05, z: p[2], ry: deck.yaw(s) }, () => b.box(1.14, 0.06, 0.06));
    }
    // Sockets on the edge of the deck.
    b.mat('metal-painted', '#8a9092').instances([...new Set(pairs.map(([below]) => below))].map((s) => {
      const p = deck.at(s, k * c.bottom, -0.2);
      return { x: p[0], y: p[1], z: p[2], ry: deck.yaw(s) };
    }), () => b.box(0.45, 1.3, 0.75, { taper: [0.5, 0.7] }));
  }
  return drawn;
}

function anchorBlocks(b: ModelBuilderApi, deck: Deck, o: { anchors: Vec2; entry: Vec2; x: number; ground: Ground; width: number }): void {
  o.anchors.forEach((s, i) => {
    const p = deck.at(s), y = Math.min(groundAt(o.ground, p[0], p[2]), o.entry[i]! - 4), out = i === 0 ? -1 : 1;
    b.at({ x: p[0], y, z: p[2], ry: deck.yaw(s) + (i === 0 ? Math.PI : 0) }, () => anchorBlock(b, { width: o.width + 8, h: o.entry[i]! - y + 3, cables: o.x }));
    b.anchor(`anchorage.${i + 1}`, deck.at(s + out * 8, o.x + 6));
  });
}

/** Concrete mass that holds the main cables; they enter the sloping front at z = 0 from +Z. Stands on y = 0. */
export function anchorBlock(b: ModelBuilderApi, opts: { width: number; h: number; cables: number; depth?: number }): void {
  const { width: w, h, cables: x, depth = 34 } = opts;
  b.mat('concrete', '#b5b1a7');
  for (const k of [-1, 1]) {
    // One stepped block below each cable.
    b.at({ x: k * x }, () => {
      const half = Math.min(6, w / 4);
      b.at({ rz: Math.PI / 2 }, () => b.extrude([[-2, 5], [h * 0.6, 3.5], [h, -2.5], [h, -depth * 0.55], [h * 0.62, -depth], [-2, -depth]].map(([u, v]): Vec2 => [u!, v!]), half * 2, { y: -half }));
      b.collideBox(half * 2, h * 0.8, depth, { z: -depth / 2 + 3 });
      if (b.detail) b.mat('metal-painted', '#7f8688').box(2.6, 2.6, 1.6, { y: h - 5, z: 0.6, bevel: 0.2 }).mat('concrete', '#b5b1a7');
    });
  }
  if (b.lod < 2) b.box(x * 2, h * 0.5, depth * 0.5, { z: -depth * 0.6 });
}

/** Cantilever footways outside the main box: plates on brackets with a fascia. */
function walkways(b: ModelBuilderApi, deck: Deck, at: Vec2, inner: number, edge: number): void {
  const range = { from: at[0], to: at[1] };
  b.mat('metal-painted', '#9aa3a8');
  for (const k of [-1, 1]) deck.sweep(b, k > 0 ? slab(inner - 0.6, -0.34, edge, -0.14) : slab(-edge, -0.34, -inner + 0.6, -0.14), range);
  if (b.lod === 2) return;
  for (const k of [-1, 1]) deck.sweep(b, slab(k * edge - 0.06, -0.5, k * edge + 0.06, 0.1), range);
  if (b.detail) b.instances(bothEdges(deck, 6, inner, range), () => b.at({ rx: -Math.PI / 2 }, () => b.extrude([[-0.4, -0.34], [edge - inner - 0.1, -0.34], [edge - inner - 0.1, -0.5], [-0.2, -1.3]], 0.12, { y: -0.06 })));
}

function furnish(b: ModelBuilderApi, deck: Deck, o: { ends: Vec2; s0: number; s1: number; walk: number; edge: number; inner: number; lamps: string; depth: number }): void {
  const range = { from: o.ends[0], to: o.ends[1] };
  for (const k of [-1, 1] as const) {
    railing(b, deck, { ...range, x: k * (o.edge - 0.12), h: 1.4, post: 3 });
    guardRail(b, deck, { ...range, x: k * o.inner, side: -k as 1 | -1, double: true });
  }
  if (o.lamps === 'edges') for (const k of [-1, 1] as const) lampMasts(b, deck, { ...range, x: k * (o.inner + 0.5), step: 36, arms: k > 0 ? 'left' : 'right', light: 3 });
  if (o.lamps === 'median') lampMasts(b, deck, { ...range, step: 40, light: 3 });
  for (const s of [...o.ends, o.s0, o.s1]) expansionJoint(b, deck, { s, width: o.inner * 2 });
  if (b.detail) for (const s of [o.s0 + 120, o.s1 - 200]) traveller(b, deck, s, o.inner * 2, -o.depth - 0.2);
}

/** Movable maintenance platform hung on rails below the box girder. */
function traveller(b: ModelBuilderApi, deck: Deck, s: number, width: number, y: number): void {
  deck.inside(b, s, () => {
    b.mat('metal-plate', '#c9a23a').box(width, 0.1, 2.4, { y: y - 2.2 });
    b.mat('metal-painted', '#c9a23a');
    const n = Math.round(width / 2.4);
    for (const z of [-1.2, 1.2]) {
      b.box(width, 0.12, 0.12, { y: y - 1.1, z }).box(width, 0.12, 0.12, { y: y - 2.2, z });
      for (let i = 0; i < n; i++) bar(b, [(i / n - 0.5) * width, y - (i % 2 ? 2.1 : 1), z], [((i + 1) / n - 0.5) * width, y - (i % 2 ? 1 : 2.1), z], 0.07);
      for (const x of [-0.45, 0, 0.45]) b.box(0.14, 2.3, 0.14, { x: x * width, y: y - 2.2, z });
    }
  });
}

function lightStrips(b: ModelBuilderApi, deck: Deck, o: SuspensionBridgeOptions, c: CableFrame & { stations: readonly Vec2[]; edge: number }): void {
  const lines = new GlowLines(), colors = o.glow!, y0 = deck.at((c.s0 + c.s1) / 2)[1];
  const color = (s: number): string => blend(colors, (s - c.s0) / o.span);
  /** Direction of the deck: the strips are broad when seen from the water. */
  const way = (s: number): Vec3 => [-Math.sin(deck.yaw(s)), 0, -Math.cos(deck.yaw(s))];
  const thin = [0.03, 0.3, 0.7][b.lod]!;
  for (const k of [-1, 1] as const) {
    for (const [below, above] of c.stations) {
      const p = deck.at(below, k * (o.cables / 2 + 0.12), 0.6), q = c.cable(k, above);
      if (q[1] - p[1] > 1.5) lines.add([p, [q[0], q[1] - 0.5, q[2]]], color(above), thin, [below, above], [p[1] - y0, q[1] - y0], way(below));
    }
    const n = [40, 20, 8][b.lod]!;
    for (let i = 0; i < n; i++) {
      const s = [0, 1].map((j) => c.s0 + (o.span * (i + j)) / n), p = s.map((v): Vec3 => {
        const [px, py, pz] = c.cable(k, v);
        return [px, py - (o.cableRadius ?? 0.3) - 0.05, pz];
      });
      lines.add(p, color((s[0]! + s[1]!) / 2), thin * 1.2, s, p.map((v) => v[1] - y0), [0, 1, 0]);
    }
  }
  // Corners of the tower legs.
  for (const [s, foot] of [[c.s0, o.feet[0]], [c.s1, o.feet[1]]] as const) {
    const h = o.top - foot;
    for (const k of [-1, 1]) for (const z of b.lod === 2 ? [0] : [-1, 1]) {
      const at = (y: number, size: Vec2, spread: number): Vec3 => {
        const p = deck.at(s + (z * (size[1] - 1.1)) / 2, k * (spread + size[0] / 2 + 0.05));
        return [p[0], foot + y, p[2]];
      };
      const p = [at(2, o.tower.foot, o.tower.spread[0]), at(h - 1, o.tower.head, o.tower.spread[1])];
      lines.add(p, colors[0]!, thin * 1.3, [s, s], p.map((v) => v[1] - y0), way(s));
    }
  }
  lines.flush(b, o.glowName);
}
