import type { ModelBuilderApi } from '@contracts';
import { type Deck, deckLine, type Place, railing, restaurantBay, stairway } from '@kit/bridges/index.ts';
import { slab } from '@kit/bridges/shapes.ts';
import { BOARDWALKS, FLOOR, HALF, levelDeck, road, ROWS, STAIRS, WIDTH, WINGS } from './axis.ts';

const RAIL = { style: 'rails', h: 1.05, color: '#5d7683', post: 2.4 } as const;
/** The level line starts 12 m before the road. */
const LEAD = 12;
const level = levelDeck(FLOOR, LEAD);
const at = (s: number): number => s + LEAD;
/** Fronts of the dining rooms and their depth: behind them stand the piers of the map. */
const FRONT = HALF - 3.5, DEPTH = 4.7, ROOF = 2.75;
/** Landing of the stairs: width, and the stretch of floor in front of the lowest step. */
const STAIR = 2.2, FOOT = 2.6;
const NAMES = ['MARTI BALIK', 'POYRAZ', 'LÜFER SOFRASI', 'İSKELE MEYHANESİ', 'DALYAN', 'KEFAL USTA', 'YAKAMOZ', 'ÇAPARİ', 'LODOS KAFE', 'OLTA BALIK EKMEK', 'MAVİ DUBA', 'HAMSİ KÖŞESİ', 'ZOKA', 'İSTAVRİT EVİ', 'SON VAPUR', 'KÖPRÜALTI', 'RASTGELE', 'NARGİLE KEYFİ', 'PALAMUT'] as const;

const flight = (y: number): number => { const n = Math.ceil((y - FLOOR) / 0.165); return n * 0.3 + (n > 12 ? 1.4 : 0); };
/** Stretch in which the stairs reach the floor. */
const footOf = (q: (typeof STAIRS)[number]): { from: number; to: number } => {
  const a = q.s + q.run * (STAIR / 2 + flight(q.y) - 0.4), c = a + q.run * FOOT;
  return { from: Math.min(a, c), to: Math.max(a, c) };
};

export function lowerLevel(b: ModelBuilderApi): void {
  for (const w of WINGS) {
    const wing = { from: at(w.from), to: at(w.to) };
    level.sweep(b.mat('paving-interlock', '#a39a90'), slab(-HALF, -0.5, HALF, 0), wing);
    for (const piece of split(wing, 22)) level.inside(b, (piece.from + piece.to) / 2, () => b.collideBox(WIDTH, 0.5, piece.to - piece.from + 0.3, { y: -0.5 }));
    b.mat('plaster', '#c9b79a');
    // Closed ends of the middle part, where kitchens and stores are.
    for (const s of ROWS.flatMap((r) => [r.from, r.to]).filter((r) => r > w.from && r < w.to)) level.inside(b, at(s), () => b.box((FRONT - 0.1) * 2, ROOF + 0.8, 0.2).collideBox((FRONT - 0.1) * 2, ROOF, 0.2));
  }
  piles(b);
  rows(b);
  promenadeRails(b);
  stairs(b);
  for (const w of BOARDWALKS) boardwalk(b, w);
}

function split(p: { from: number; to: number }, step: number): Array<{ from: number; to: number }> {
  const n = Math.max(1, Math.ceil((p.to - p.from) / step)), l = (p.to - p.from) / n;
  return Array.from({ length: n }, (_, i) => ({ from: p.from + i * l, to: p.from + (i + 1) * l }));
}

function piles(b: ModelBuilderApi): void {
  const places: Place[] = [], step = [8, 12, 40][b.lod]!;
  for (const w of WINGS) for (const x of b.lod === 2 ? [-16, 16] : [-19.6, -13, 13, 19.6]) places.push(...level.places(step, { from: at(w.from), to: at(w.to), x, y: -5, ends: false }));
  b.mat('concrete-dark', '#6f7471').instances(places, () => (b.lod === 0 ? b.cylinder(0.45, 4.6, { segments: 10, caps: false }) : b.box(0.9, 4.6, 0.9, { skip: 'tb' })));
}

function rows(b: ModelBuilderApi): void {
  if (b.lod === 2) {
    // The lit rows are what carries over the water.
    b.mat('glass-lit', '#d9a868');
    for (const r of ROWS) for (const k of [-1, 1]) level.sweep(b, k > 0 ? slab(FRONT - DEPTH, 0, FRONT, ROOF) : slab(-FRONT, 0, -FRONT + DEPTH, ROOF), { from: at(r.from), to: at(r.to) });
    return;
  }
  const rooms: Place[] = [];
  for (const r of ROWS) for (const k of [-1, 1]) {
    const own = level.places((r.to - r.from) / r.rooms, { from: at(r.from), to: at(r.to), x: k * FRONT, turn: (-k * Math.PI) / 2, ends: false }), first = rooms.length;
    own.forEach((p, i) => b.at(p, () => {
      const n = first + i;
      b.sign(NAMES[n % NAMES.length]!, 4.2, 0.42, { y: 2.02, z: -1.47, background: ['#7c1f1b', '#163e5e', '#1f4f3b'][n % 3], color: '#fff3d6', font: 'display', glow: 0.9 });
      if (i % 4 === 1) b.light([0, 2.2, -0.6], { color: '#ffc27a', intensity: 120, range: 17 });
      b.anchor(`queue.${n + 1}`, [0.2, 0, -2.4], Math.PI);
    }));
    rooms.push(...own);
  }
  for (let style = 0; style < 3; style++) b.instances(rooms.filter((_, i) => i % 3 === style), () => restaurantBay(b, { w: 6.02, h: ROOF, depth: DEPTH, style }));
  if (b.lod) return;
  // Bulbs along the awning and a lit wall: only few rooms have a real lamp, but all of them glow over the water.
  b.instances(rooms, () => {
    b.mat('lamp', '#ffd596');
    for (let i = 0; i < 9; i++) b.box(0.05, 0.07, 0.05, { x: (i / 8 - 0.5) * 5.4, y: 1.62, z: -1.4, skip: 't' });
    b.mat('glass-lit', '#e8b878').box(5.4, 1.5, 0.04, { y: 1.15, z: DEPTH - 0.13, skip: 'bktlr' }).box(5.4, 0.03, 3.4, { y: ROOF - 0.06, z: 2.1, skip: 'tfklr' });
  });
  // Kitchen side: grill with its hood, ice with the catch of the day at the door, a board with the menu.
  b.instances(rooms.filter((_, i) => i % 2 === 0), () => {
    b.mat('steel', '#b9bec0').box(1.5, 0.85, 0.65, { x: -1.7, z: 3.5 }).box(1.6, 0.5, 0.75, { x: -1.7, y: 1.75, z: 3.5, taper: 0.55 }).box(0.3, 0.6, 0.3, { x: -1.7, y: 2.2, z: 3.6 });
    b.mat('iron-black').box(1.3, 0.05, 0.5, { x: -1.7, y: 0.85, z: 3.5 }).mat('led-amber', '#ff6a1c').box(1.2, 0.02, 0.4, { x: -1.7, y: 0.87, z: 3.5, skip: 'bk' });
    b.mat('steel', '#aeb4b6').box(1.5, 0.75, 0.7, { x: 0.05, z: -1.2 }).mat('white', '#eef4f6').at({ x: 0.05, y: 0.78, z: -1.2, rx: 0.22 }, () => b.box(1.4, 0.1, 0.62));
    for (let i = 0; i < 14; i++) b.mat('chrome', i % 5 ? '#93a4ac' : '#c98a6a').at({ x: -0.55 + (i % 7) * 0.2, y: 0.91 - (i > 6 ? 0.06 : -0.06), z: -1.2 + (i > 6 ? -0.15 : 0.15), rx: 0.22, ry: 0.2 }, () => b.box(0.075, 0.035, 0.26, { taper: 0.5 }));
  });
  b.instances(rooms.filter((_, i) => i % 3 === 0), () => b.at({ x: 2.7, z: -1.95, ry: 0.35, rx: 0.12 }, () => {
    b.mat('wood-dark').box(0.62, 1.15, 0.05, { y: 0.05 }).mat('black', '#20262a').box(0.52, 0.95, 0.01, { y: 0.16, z: -0.031 }).mat('white', '#e6e2d6');
    for (let i = 0; i < 7; i++) b.box(b.random(0.2, 0.42), 0.02, 0.005, { y: 0.3 + i * 0.11, z: -0.04 });
  }));
}

function promenadeRails(b: ModelBuilderApi): void {
  const feet = STAIRS.map((q) => ({ ...footOf(q), side: q.side }));
  WINGS.forEach((w, i) => {
    for (const k of [-1, 1]) {
      const foot = feet.find((f) => f.side === k && f.from > w.from - 9 && f.to < w.to + 9)!;
      // Open where the boardwalk joins.
      const shore = i ? { from: at(w.to) - 4, to: at(w.to) } : { from: at(w.from), to: at(w.from) + 4 };
      railing(b, level, { x: k * (HALF - 0.12), ...RAIL, from: at(w.from), to: at(w.to), gaps: [{ from: at(foot.from), to: at(foot.to) }, shore].sort((p, q) => p.from - q.from) });
      const across = i ? at(w.to) : at(w.from);
      level.inside(b, across, () => b.collideBox(40, 1.05, 0.2));
      if (b.lod < 2) level.inside(b, across, () => { b.mat('metal-painted', RAIL.color); for (const y of [0.3, 0.62, 1]) b.box(WIDTH, 0.05, 0.05, { y }); });
    }
  });
}

function stairs(b: ModelBuilderApi): void {
  for (const q of STAIRS) {
    const a = road.at(q.s - 14), c = road.at(q.s + 14), own: Deck = deckLine([[a[0], q.y, a[2]], [c[0], q.y, c[2]]], WIDTH + 0.6), foot = footOf(q);
    if (b.lod < 2) stairway(b, own, { s: 14, side: q.side, run: q.run, width: STAIR }, FLOOR, '#5d7683', false);
    else own.sweep(b.mat('metal-painted', '#5d7683'), q.side > 0 ? slab(HALF + 0.3, -2, HALF + 2.5, 0) : slab(-HALF - 2.5, -2, -HALF - 0.3, 0), { from: 10, to: 18 });
    // Floor below the steps, hung to the edge of the restaurant level.
    const from = Math.min(q.s, foot.from) - 0.4, to = Math.max(q.s, foot.to) + 0.4, x = q.side * (HALF + 1.4);
    level.inside(b, at((from + to) / 2), () => b.mat('concrete', '#aaa69d').box(2.9, 0.5, to - from, { x, y: -0.5 }).collideBox(2.9, 0.5, to - from, { x, y: -0.5 }));
    if (b.lod < 2) railing(b, level, { x: q.side * (HALF + 2.75), ...RAIL, from: at(from), to: at(to) });
    if (b.lod === 0) level.inside(b, at(foot.from), () => b.at({ x: q.side * (HALF - 0.1), ry: (-q.side * Math.PI) / 2 }, () => b.sign('KÖPRÜYE ÇIKIŞ ↑', 1.7, 0.28, { y: 2.15, background: '#1f3f77', color: '#ffffff', glow: 0.7 })));
  }
}

/** Timber walk on piles outside the deck, from the quay to the restaurants; boats tie up here. */
function boardwalk(b: ModelBuilderApi, w: (typeof BOARDWALKS)[number]): void {
  const { side } = w, from = at(w.from), to = at(w.to), x0 = HALF + 0.5, x1 = HALF + 3.6, flat = (a: number, c: number, y0: number, y1: number) => (side > 0 ? slab(a, y0, c, y1) : slab(-c, y0, -a, y1));
  level.sweep(b.mat('wood-deck', '#8d7a63'), flat(x0, x1, -0.12, 0), { from, to });
  b.mat('wood-dark', '#5b4a3a');
  for (const x of [x0 + 0.1, x1 - 0.3]) level.sweep(b, flat(x, x + 0.2, -0.4, -0.12), { from, to });
  for (const p of split({ from, to }, 20)) level.inside(b, (p.from + p.to) / 2, () => b.collideBox(x1 - x0, 0.4, p.to - p.from + 0.3, { x: (side * (x0 + x1)) / 2, y: -0.4 }));
  // Joint with the floor below the road.
  const near = w.from < 100 ? to - 4 : from;
  level.inside(b, near + 2, () => b.mat('wood-deck', '#8d7a63').box(0.8, 0.12, 4, { x: side * (HALF + 0.2), y: -0.12 }).collideBox(0.8, 0.4, 4, { x: side * (HALF + 0.2), y: -0.4 }));
  if (b.lod === 2) return;
  const posts = [x0 + 0.2, x1 - 0.2].flatMap((x) => level.places(6, { from: from + 1, to: to - 1, x: side * x, y: -4 }));
  b.mat('wood-dark', '#5b4a3a').instances(posts, () => b.cylinder(0.15, 4.35, { segments: 8 }));
  // Rail towards the bridge, open edge with rings and tyres towards the boats.
  railing(b, level, { x: side * (x0 + 0.08), ...RAIL, from: w.from < 100 ? from : from + 4.2, to: w.from < 100 ? to - 4.2 : to });
  if (b.lod) return;
  b.instances(level.places(9, { from: from + 8, to: to - 4, x: side * (x1 + 0.02), y: -0.35, turn: Math.PI / 2 }), () => {
    b.mat('rubber').torus(0.32, 0.11, { segments: 12 });
    b.mat('iron-black').box(0.22, 0.2, 0.22, { y: 0.35, z: -side * 0.22 }).cylinder(0.09, 0.16, { y: 0.5, z: -side * 0.22, top: 0.13, segments: 10 });
  });
}
