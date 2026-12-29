import type { ModelBuilderApi, Vec2 } from '@contracts';
import { deckLine, type Deck, type Place, type Stretch } from './deck.ts';
import { lampMasts, railing, wallCollider } from './furniture.ts';
import { girder } from './girders.ts';
import { stairRun, stairway } from './footbridge.ts';
import { GlowLines } from './glow-lines.ts';
import { slab, stack } from './shapes.ts';

export interface GalataBridgeOptions {
  /** Length of the lifting part in the middle. */
  opening?: number;
  /** Height of the water, and of the restaurant floor above it. */
  water?: number;
  floor?: number;
  /** Names on the restaurant signs, used in turn. */
  names?: readonly string[];
  /** Draws a road surface on the lifting leaves, for scenes in which the bridge opens and the deck of the map is hidden. */
  leafSurface?: boolean;
  /** Distance of the anchors `fish.N` along both railings. */
  fishermen?: number;
  glowName?: string;
}

/** Railing of the road. */
const EDGE = { style: 'bars', h: 1.15, color: '#5d7683' } as const;
/** Width of one dining room. */
const BAY = 6.4;
const NAMES = ['MARTI BALIK', 'POYRAZ', 'LÜFER SOFRASI', 'İSKELE MEYHANESİ', 'DALYAN', 'KEFAL USTA', 'YAKAMOZ', 'ÇAPARİ', 'LODOS KAFE', 'OLTA BALIK EKMEK', 'MAVİ DUBA', 'HAMSİ KÖŞESİ'] as const;

/** Galata Bridge: road on a forest of piles, fish restaurants below, a lifting middle part between four towers, railings for the fishermen. */
export function galataBridge(b: ModelBuilderApi, deck: Deck, o: GalataBridgeOptions = {}): void {
  const { opening = 80, water = 0, floor = 1.9, names = NAMES, fishermen = 4 } = o;
  const mid = deck.length / 2, gate: Vec2 = [mid - opening / 2, mid + opening / 2], w = deck.width / 2, wings: Array<Required<Stretch>> = [{ from: 0, to: gate[0] - 9 }, { from: gate[1] + 9, to: deck.length }];
  for (const wing of [{ from: 0, to: gate[0] }, { from: gate[1], to: deck.length }]) girder(b, deck, { kind: 'slab', depth: 0.8, ...wing });
  const bays = wings.flatMap((wing, i) => lowerLevel(b, deck, wing, { water, floor, names, first: i * 40 }));
  // Three liveries take turns, so all rows together cost few draw calls.
  for (let style = 0; style < 3; style++) b.instances(bays.filter((_, i) => i % 3 === style), () => restaurantBay(b, { w: BAY, style }));
  bascule(b, deck, { from: gate[0], to: gate[1], surface: o.leafSurface, water });
  for (const s of [gate[0] - 4.5, gate[1] + 4.5]) for (const k of [-1, 1]) {
    const p = deck.at(s, k * (w + 1));
    b.at({ x: p[0], y: water, z: p[2], ry: deck.yaw(s) + (k > 0 ? -Math.PI / 2 : Math.PI / 2) }, () => bridgeTower(b, { road: p[1] - water }));
  }
  // Gates where the stairs lead down; over the opening the leaves carry the edge themselves.
  const gates = [gate[0] - 10.4, gate[1] + 10.4].map((s) => ({ from: s - 1.1, to: s + 1.1 }));
  railing(b, deck, { ...EDGE, x: [0.1 - w, w - 0.1], gaps: [...gates, { from: gate[0], to: gate[1] }] });
  for (const k of [-1, 1]) {
    wallCollider(b, deck, { x: k * (w - 0.1), h: EDGE.h, from: gate[0], to: gate[1] });
    for (const [i, part] of [{ from: 0, to: gate[0] }, { from: gate[1], to: deck.length }].entries()) {
      // Fascia, wide board on the railing, lamps between walkway and road.
      b.mat('concrete', '#c4c1b8');
      deck.sweep(b, k > 0 ? slab(w - 0.35, -0.95, w + 0.1, 0.16) : slab(-w - 0.1, -0.95, -w + 0.35, 0.16), part);
      if (b.lod < 2) for (const board of i ? [{ from: gate[1], to: gates[1]!.from }, { from: gates[1]!.to, to: deck.length }] : [{ from: 0, to: gates[0]!.from }, { from: gates[0]!.to, to: gate[0] }]) topBoard(b, deck, k * (w - 0.1), board);
      lampMasts(b, deck, { ...part, x: k * (w - 5.2), h: 9, step: 30, arms: k > 0 ? 'left' : 'right', color: EDGE.color, light: 2 });
    }
  }
  if (b.lod === 0) for (const [j, k] of [-1, 1].entries()) deck.places(fishermen, { x: k * (w - 0.6), turn: (-k * Math.PI) / 2, ends: false }).forEach((p, i, all) => b.anchor(`fish.${j * all.length + i + 1}`, [p.x, p.y, p.z], p.ry));

  const lines = new GlowLines(), radius = [0.04, 0.1, 0.3][b.lod]!;
  for (const k of [-1, 1]) for (const [from, to] of [[0, gate[0]], [gate[1], deck.length]] as const) {
    const path = deck.path({ from, to, x: k * (w + 0.14), y: -0.6, step: 30, tolerance: 0.3 });
    lines.add(path, '#3d7bff', radius, path.map((_, i) => from + ((to - from) * i) / (path.length - 1)), path.map(() => -0.6));
  }
  lines.flush(b, o.glowName);
}

/** Broad board on the railing, for the elbows and rods of the fishermen. */
const topBoard = (b: ModelBuilderApi, deck: Deck, x: number, at: Stretch): void => void deck.sweep(b.mat('metal-painted', '#6d8794'), slab(x - 0.11, 1.13, x + 0.11, 1.18), at);

/** Restaurant floor below the road: promenade at the water, a row of dining rooms on each side, piles, stairs from the road. */
function lowerLevel(b: ModelBuilderApi, deck: Deck, at: Required<Stretch>, o: { water: number; floor: number; names: readonly string[]; first: number }): Place[] {
  const w = deck.width / 2;
  // The floor stays level while the road above climbs: a deck of its own.
  const level = new (deck.constructor as new (points: ReturnType<Deck['path']>, width: number) => Deck)(deck.path({ ...at, tolerance: 0.3 }).map(([px, , pz]) => [px, o.water + o.floor, pz]), deck.width);
  b.solid(() => {
    b.mat('paving-interlock', '#a39a90');
    level.sweep(b, slab(-w, -0.5, w, 0));
  });
  piles(b, level, o.floor);
  if (b.lod === 2) {
    b.mat('glass-lit', '#d9a868');
    for (const k of [-1, 1]) level.sweep(b, k > 0 ? slab(w - 9, 0, w - 3.4, 3) : slab(-w + 3.4, 0, -w + 9, 3));
    return [];
  }
  const rows: Place[] = [];
  // Where the stairs reach the floor.
  const first = at.from < 1, stair = first ? at.to - 1.4 : at.from + 1.4, reach = 2.5 + stairRun(deck.at(stair)[1] - o.water - o.floor), end = reach + 2.4;
  const foot = first ? { from: level.length - end, to: level.length - reach } : { from: reach, to: end };
  const rails = { style: 'rails', h: 1.1, color: '#5d7683', post: 2.4 } as const;
  railing(b, level, { x: [0.12 - w, w - 0.12], ...rails, gaps: [foot] });
  railing(b, level, { x: [-w - 2.35, w + 2.35], ...rails, ...foot });
  for (const [j, k] of [-1, 1].entries()) {
    const spare = ((level.length - 4) % BAY) / 2 + 2, all = level.places(BAY, { x: k * (w - 3.5), turn: (-k * Math.PI) / 2, ends: false, from: spare, to: level.length - spare });
    const before = rows.length;
    rows.push(...all);
    all.forEach((p, i) => b.at(p, () => {
      b.sign(o.names[(i + j * 3 + o.first) % o.names.length]!, 3.8, 0.55, { y: 2.55, z: -0.5, background: ['#7c1f1b', '#163e5e', '#1f4f3b'][(before + i) % 3], color: '#fff3d6', font: 'display', glow: 0.9 });
      if (i % 3 === 0) b.light([0, 2.3, 2.5], { color: '#ffc27a', intensity: 80, range: 11 });
      b.anchor(`restaurant.${o.first + j * all.length + i + 1}`, [0, 0, -1.6], Math.PI);
    }));
  }
  // Back wall of the dining rooms towards the dark middle below the tram.
  b.mat('plaster', '#c9b79a');
  for (const k of [-1, 1]) level.sweep(b, slab(k * (w - 9.5) - 0.1, 0, k * (w - 9.5) + 0.1, 3.1));
  for (const k of [-1, 1] as const) {
    stairway(b, deck, { s: stair, side: k, run: first ? -1 : 1, width: 2.2 }, o.water + o.floor, '#5d7683', false);
    level.inside(b, first ? level.length - end / 2 : end / 2, () => b.mat('concrete', '#aaa69d').box(2.6, 0.5, end, { x: k * (w + 1.15), y: -0.5 }).collideBox(2.6, 0.5, end, { x: k * (w + 1.15), y: -0.5 }));
  }
  return rows;
}

function piles(b: ModelBuilderApi, level: Deck, above: number): void {
  const rows = b.lod === 2 ? 2 : 4, step = b.lod === 2 ? 40 : 16, places: Place[] = [];
  for (let i = 0; i < rows; i++) places.push(...level.places(step, { x: ((i + 0.5) / rows - 0.5) * level.width * 0.94, y: -above - 3, ends: false }));
  b.mat('concrete-dark', '#6f7471').instances(places, () => (b.lod === 0 ? b.cylinder(0.9, above + 2.6, { segments: 12, caps: false }) : b.box(1.5, above + 2.6, 1.5, { skip: 'tb' })));
}

/** One dining room of a waterside restaurant, front at z = 0 looking to -Z: glass front, awning, lit room, tables outside. */
export function restaurantBay(b: ModelBuilderApi, o: { w?: number; h?: number; depth?: number; style?: number }): void {
  const { w = BAY, h = 3, depth = 5.9, style = 0 } = o, cloth = ['#b3322b', '#e9e4d6', '#2f6f93'][style % 3]!, wall = ['#caa77a', '#8fa8a3', '#b58e62'][style % 3]!;
  // Back wall and party wall; the lamps make it glow.
  b.mat('wood-light', wall).box(w, h, 0.1, { z: depth - 0.1, skip: 'bktlr' });
  b.collideBox(w * 0.34, h, 0.15, { x: -w * 0.33 }).collideBox(w * 0.34, h, 0.15, { x: w * 0.33 }).collideBox(w, h, 0.2, { z: depth });
  const awning = ['#9f2d26', '#d9d3c4', '#2c6386'][style % 3]!;
  if (b.lod) {
    b.mat('canvas-awning', awning).box(w - 0.15, 0.25, 1.4, { y: h - 0.9, z: -0.7, skip: 'kl' });
    // The lit room behind the glass is what carries over the water at night.
    b.mat('glass-lit', '#e0b070').box(w * 0.94, h - 0.9, 0.1, { y: 0.5, z: depth * 0.45, skip: 'bktlr' });
    b.mat('fabric', cloth).box(w * 0.7, 0.75, 0.8, { z: -0.85, skip: 'bk' });
    return;
  }
  b.mat('wood-light', wall).box(0.12, h, depth, { x: w / 2 - 0.06, z: depth / 2, skip: 'b' });
  b.mat('metal-painted', '#3a4247').box(w, 0.35, 0.16, { y: h - 0.35 });
  for (const x of [-w / 2 + 0.06, -w * 0.16, w * 0.16]) b.box(0.1, h, 0.14, { x, skip: 'b' });
  b.mat('glass').box(w * 0.33, h - 0.4, 0.03, { x: -w * 0.33, y: 0.05, skip: 'tb' }).box(w * 0.33, h - 0.4, 0.03, { x: w * 0.33, y: 0.05, skip: 'tb' });
  // Awning with a hanging edge.
  b.mat('canvas-awning', awning).at({ y: h - 0.35, rx: 0.32 }, () => b.box(w - 0.15, 0.04, 1.5, { z: -0.75 })).box(w - 0.15, 0.22, 0.03, { y: h - 1.02, z: -1.42 });
  b.mat('lamp', '#ffd18c');
  for (const x of [-w * 0.28, 0.1, w * 0.28]) for (const z of [1.5, 3.8]) b.box(0.22, 0.2, 0.22, { x, y: h - 0.95, z, taper: 0.4 });
  // Ceiling with the rails on which the lamps hang.
  b.mat('plaster', '#d8cdb8').box(w, 0.06, depth, { y: h, z: depth / 2, skip: 'tlrk' }).mat('black').box(w * 0.7, 0.03, 0.03, { y: h - 0.03, z: 1.5 }).box(w * 0.7, 0.03, 0.03, { y: h - 0.03, z: 3.8 });
  // Tables: a row outside along the glass, two rows inside; a bar at the back.
  const table = (x: number, z: number): void => {
    b.mat('fabric', cloth).box(0.85, 0.05, 0.85, { x, y: 0.72, z }).mat('white');
    for (const k of [-0.24, 0.24]) b.box(0.24, 0.02, 0.24, { x: x + k, y: 0.77, z, skip: 'blrfk' });
    b.mat('wood-dark').box(0.09, 0.72, 0.09, { x, z, skip: 'tb' });
    for (const k of [-1, 1]) b.box(0.42, 0.45, 0.42, { x: x + k * 0.75, z, skip: 'b' }).box(0.05, 0.5, 0.42, { x: x + k * 0.96, y: 0.45, z, skip: 'b' });
  };
  for (const x of [-w * 0.3, w * 0.3]) for (const z of [-0.85, 1.5, 3.2]) table(x, z);
  b.mat('wood-dark').box(w * 0.5, 1.1, 0.5, { z: depth - 0.7 }).mat('marble').box(w * 0.52, 0.05, 0.6, { y: 1.1, z: depth - 0.7 });
  b.mat('glass-lit').box(w * 0.45, 0.8, 0.08, { y: 1.5, z: depth - 0.16 });
  for (const [i, x] of [-w * 0.3, w * 0.3].entries()) for (const k of [-1, 1]) b.anchor(`sit.table.${i}`, [x + k * 0.75, 0.45, -0.85], (k * Math.PI) / 2);
}

export interface BasculeOptions extends Required<Stretch> {
  /** Draws the road on the leaves. */
  surface?: boolean;
  water?: number;
  /** Carriageways that open separately. */
  rows?: 1 | 2;
}

/**
 * Lifting span: two steel leaves for each carriageway, meeting in the middle. The movable parts are `leaf.1` to `leaf.4`;
 * `rotation.x` = opening angle (0 closed, about 1.2 open).
 */
export function bascule(b: ModelBuilderApi, deck: Deck, o: BasculeOptions): void {
  const { from, to, surface = false, water = 0, rows = 2 } = o, l = (to - from) / 2, w = deck.width / rows - 0.1;
  const y0 = -0.14;
  [from, to].forEach((s, i) => {
    const p = deck.at(s);
    for (let r = 0; r < rows; r++) {
      const x = rows === 1 ? 0 : (r ? 1 : -1) * (deck.width / 4), n = i * rows + r + 1;
      deck.inside(b, s, () => b.at({ x, ry: i ? Math.PI : 0 }, () => {
        b.node(`hinge.${n}`, [0, y0 - 1.5, 0], () => b.node(`leaf.${n}`, [0, 0, 0], () => leaf(b, { l, w, sink: deck.at(s + (i ? -l : l))[1] - p[1], surface, tip: i === 0, edges: rows === 1 ? [-1, 1] : [(r ? 1 : -1) * (i ? -1 : 1)] })));
      }));
    }
    // Pier with the machine room of the counterweights.
    const h = p[1] - water - 2.2;
    deck.inside(b, s, () => {
      b.mat('concrete', '#b2aea4').box(deck.width + 3, h + 2, 9, { y: -2.2 - h - 2, z: i ? -4.5 : 4.5, bevel: 0.3 });
      b.collideBox(deck.width + 3, h + 2, 9, { y: -2.2 - h - 2, z: i ? -4.5 : 4.5 });
      if (b.detail) b.mat('rubber').box(deck.width + 3.4, 1.2, 0.4, { y: -2.2 - h, z: i ? 0.2 : -0.2 });
      if (b.lod < 2) for (const k of [-1, 1]) b.mat(k * (i ? -1 : 1) > 0 ? 'led-green' : 'led-red').box(0.4, 0.4, 0.4, { x: k * (deck.width / 2 + 1.7), y: -2, z: i ? -0.2 : 0.2 });
    });
  });
}

/** One leaf in the frame of its hinge, 1.5 m below the deck: grows along -Z; `sink` = height of the tip against the hinge. */
function leaf(b: ModelBuilderApi, o: { l: number; w: number; sink: number; surface: boolean; tip: boolean; edges: readonly number[] }): void {
  const { l, w, sink, surface, tip } = o, pieces = b.lod === 2 ? 1 : 4, top = (t: number): number => 1.5 + sink * t, depth = (t: number): number => 1 + 2.6 * (1 - t) ** 2;
  b.mat('metal-painted', '#7f9099');
  const girders = b.lod === 2 ? [-w / 2 + 0.4, w / 2 - 0.4] : Array.from({ length: 5 }, (_, i) => (i / 4 - 0.5) * (w - 0.8));
  for (const x of girders) for (let i = 0; i < pieces; i++) {
    const [a, c] = [i / pieces, (i + 1) / pieces];
    // Webs seen from both sides, with a bottom flange.
    for (const k of [-0.09, 0.09]) {
      const q = [[a, top(a) - depth(a)], [c, top(c) - depth(c)], [c, top(c)], [a, top(a)]].map(([t, y]) => [x + k, y!, -t! * l] as const);
      if (k > 0) b.quad(q[0]!, q[1]!, q[2]!, q[3]!);
      else b.quad(q[1]!, q[0]!, q[3]!, q[2]!);
    }
    b.quad([x - 0.3, top(a) - depth(a), -a * l], [x + 0.3, top(a) - depth(a), -a * l], [x + 0.3, top(c) - depth(c), -c * l], [x - 0.3, top(c) - depth(c), -c * l]);
    b.quad([x + 0.3, top(a) - depth(a), -a * l], [x - 0.3, top(a) - depth(a), -a * l], [x - 0.3, top(c) - depth(c), -c * l], [x + 0.3, top(c) - depth(c), -c * l]);
  }
  b.sweep([[-w / 2, -0.25], [w / 2, -0.25], [w / 2, 0], [-w / 2, 0], [-w / 2, -0.25]], Array.from({ length: pieces + 1 }, (_, i) => [0, top(i / pieces), -(i / pieces) * l] as const), { capEnds: true });
  if (b.detail) {
    for (let i = 1; i < 10; i++) b.box(w - 0.8, depth(i / 10) * 0.6, 0.12, { y: top(i / 10) - 0.3 - depth(i / 10) * 0.6, z: (-i / 10) * l });
    // Teeth where the two leaves meet.
    b.mat('steel');
    for (let i = 0; i < 12; i++) b.box(w / 26, 0.1, 0.5, { x: ((i + (tip ? 0.25 : 0.75)) / 12 - 0.5) * w, y: top(1) - 0.1, z: -l });
  }
  const road = deckLine([[0, top(0) + 0.14, 0], [0, top(1) + 0.14, -l]], w), at = { from: 0.05, to: l - 0.1 };
  for (const k of o.edges) {
    b.mat('metal-painted', '#a9b1b3');
    road.sweep(b, k > 0 ? slab(w / 2 - 0.3, -0.95, w / 2 + 0.15, 0.16) : slab(-w / 2 - 0.15, -0.95, -w / 2 + 0.3, 0.16), at);
    if (b.lod < 2) topBoard(b, road, k * (w / 2 - 0.05), at);
    railing(b, road, { ...EDGE, ...at, x: k * (w / 2 - 0.05), collide: false, merged: true });
  }
  if (surface) b.mat('asphalt').sweep([[-w / 2, 0], [w / 2, 0], [w / 2, 0.14], [-w / 2, 0.14], [-w / 2, 0]], [[0, top(0), 0], [0, top(1), -l]], { capEnds: true });
}

/** Tower at the lifting part: machine and stair house with a glazed control room. Foot in the water, front (-Z) towards the open sea. */
export function bridgeTower(b: ModelBuilderApi, o: { road: number; h?: number }): void {
  const { road, h = 11.5 } = o, top = road + h, w = 6, d = 5;
  b.mat('concrete', '#b2aea4');
  stack(b, [{ y: -3, w: w + 2, d: d + 2.4 }, { y: road - 1, w: w + 1.4, d: d + 2 }], { chamfer: 0.8 });
  b.mat('concrete', '#cfcdc6');
  stack(b, [{ y: road - 1, w, d }, { y: top - 3.2, w: w * 0.94, d: d * 0.94 }], { chamfer: 0.7 });
  b.collideBox(w, h + 1, d, { y: road - 1 });
  // Control room: glass band below a wide lead roof.
  b.mat(b.lod < 2 ? 'glass-dark' : 'window');
  stack(b, [{ y: top - 3.2, w: w * 0.98, d: d * 0.98 }, { y: top - 1, w: w * 1.05, d: d * 1.05 }], { chamfer: 0.7, caps: false });
  if (b.lod < 2) {
    b.mat('glass-lit', '#ffe2ae').box(w * 0.7, 1.4, d * 0.7, { y: top - 2.8 });
    b.mat('metal-painted', '#5d7683');
    for (const y of [top - 3.3, top - 1.1]) stack(b, [{ y, w: w * 1.08, d: d * 1.08 }, { y: y + 0.22, w: w * 1.08, d: d * 1.08 }], { chamfer: 0.75 });
    for (const x of [-1, 0, 1]) for (const z of [-1, 1]) b.box(0.12, 2.2, 0.12, { x: x * w * 0.3, y: top - 3.2, z: z * d * 0.51 });
  }
  b.mat('lead', '#8c9aa1');
  stack(b, [{ y: top - 0.9, w: w * 1.25, d: d * 1.25 }, { y: top - 0.6, w: w * 1.25, d: d * 1.25 }, { y: top + 1.7, w: w * 0.25, d: d * 0.2 }], { chamfer: 0.7 });
  if (!b.detail) return;
  b.mat('iron-black').cylinder(0.05, 3.2, { y: top + 1.7, segments: 6 }).mat('led-red').box(0.2, 0.2, 0.2, { y: top + 4.9 });
  for (const z of [-1, 1]) for (let i = 0; i < 3; i++) b.at({ x: 0, y: road + 1.6 + i * 2.4, z: z * d * 0.5, ry: z > 0 ? Math.PI : 0 }, () => b.window(0.7, 1.5, { frame: 'iron-black' }));
  b.at({ y: road, z: d * 0.5 + 0.02, x: w * 0.28, ry: Math.PI }, () => b.door(1, 2.1, { style: 'panel', leaf: 'metal-painted' }));
}

/** Low floating bridge on steel pontoons, like the Atatürk Bridge at Unkapanı: boat-shaped hulls, trestles, shallow beams, stone-coloured parapets. */
export function pontoonBridge(b: ModelBuilderApi, deck: Deck, o: { pontoons?: number; water?: number; hull?: Vec2; gap?: number; from?: number; to?: number; color?: string; /** Rails and lamp masts begin here, metres along the deck, if slip roads leave it before. */ railsFrom?: number } = {}): void {
  const { water = 0, railsFrom = 0, from = 24, to = deck.length - 24, color = '#5f6d70' } = o, [length, beam] = o.hull ?? [deck.width + 9, 9.5], n = o.pontoons ?? Math.max(2, Math.round((to - from) / 18)), gap = o.gap ?? 0;
  girder(b, deck, { kind: 'beams', depth: 1.1, mat: 'metal-painted', color: '#6b787a' });
  const mid = deck.length / 2, stations = Array.from({ length: n }, (_, i) => from + ((to - from) * (i + 0.5)) / n).filter((s) => Math.abs(s - mid) > gap / 2);
  const half = length / 2, wide = beam / 2, nose = 5, plan: Vec2[] = [[-half, -wide * 0.35], [-half + nose, -wide], [half - nose, -wide], [half, -wide * 0.35], [half, wide * 0.35], [half - nose, wide], [-half + nose, wide], [-half, wide * 0.35]];
  for (const s of stations) {
    const p = deck.at(s), h = p[1] - 1.24 - water - 1.5;
    b.at({ x: p[0], y: water, z: p[2], ry: deck.yaw(s) }, () => {
      b.mat('rust', '#6b4a3a').extrude(plan, 0.9, { y: -0.5, caps: 'none' });
      b.mat('metal-painted', color).extrude(plan, 1.1, { y: 0.4, caps: 'top' });
      b.collideBox(length - 2, 1.9, beam, { y: -0.4 });
      // Trestles carry the beams.
      const posts = b.lod === 2 ? 2 : 5;
      b.mat('metal-painted', '#6b787a');
      if (h > 0.1) for (let i = 0; i < posts; i++) for (const z of b.lod === 2 ? [0] : [-1, 1]) b.box(0.4, h, 0.4, { x: (i / (posts - 1) - 0.5) * deck.width * 0.86, y: 1.5, z: z * wide * 0.5, skip: 'tb' });
      if (b.lod === 2) return;
      for (const z of [-1, 1]) b.box(deck.width * 0.95, 0.35, 0.45, { y: 1.5 + h - 0.35, z: z * wide * 0.5 });
      if (!b.detail) return;
      b.mat('iron-black');
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) b.cylinder(0.14, 0.45, { x: x * (half - 2.4), y: 1.5, z: z * 1.4, segments: 8 });
        b.tube([[x * (half - 1.2), 1.4, 0], [x * (half + 2.5), -1, 0]], 0.04, { segments: 5 });
        b.box(0.7, 0.1, 0.7, { x: x * (half - 4), y: 1.5, bevel: 0.03 });
      }
      b.mat('rubber');
      for (const x of [-0.28, 0.28]) for (const z of [-1, 1]) b.at({ x: x * length, y: 0.95, z: z * (wide + 0.02), rx: Math.PI / 2 }, () => b.torus(0.38, 0.13, { segments: 8 }));
    });
  }
  const w = deck.width / 2;
  for (const k of [-1, 1]) {
    b.mat('metal-painted', '#7b8a8c');
    deck.sweep(b, k > 0 ? slab(w - 0.3, -0.9, w + 0.1, 0.16) : slab(-w - 0.1, -0.9, -w + 0.3, 0.16));
    railing(b, deck, { from: railsFrom, x: k * (w - 0.1), style: 'iron', color: '#69797c', h: 1.1, post: 1.8 });
    lampMasts(b, deck, { from: railsFrom, x: k * (w - 3), h: 8, step: 32, arms: k > 0 ? 'left' : 'right', color: '#69797c', light: 2 });
  }
  wallCollider(b, deck, { x: 0, h: 0.05, thickness: deck.width, y: -0.2 });
}
