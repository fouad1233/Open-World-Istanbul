import type { ModelBuilderApi, OpeningSpec } from '@contracts';
import { iznikPanel } from '../ottoman/tiles.ts';
import { istiklalLamp } from '../props/street/lamps.ts';
import { boardingRamp, nameBoard, pierClock, pierDeck, turnstiles, waitingBench } from './pier-parts.ts';
import { FREEBOARD, flatPolygon, hallWall, many, sides, spread } from './shore.ts';

export interface OttomanPierOptions {
  name?: string;
  /** Size of the building, without the deck. */
  w?: number;
  d?: number;
  /** Eaves of the side wings. */
  h?: number;
  /** Raised hall in the middle. */
  core?: { w: number; h: number; shape?: 'square' | 'octagon'; roof?: 'dome' | 'tiles' | 'lead' } | null;
  /** Small domed turrets at the corners. */
  turrets?: boolean;
  color?: string;
  stone?: string;
  /** Deck around the building at the sea side, at the ends and at the land side; `deck: false` when it stands on the quay. */
  apron?: { sea?: number; ends?: number; land?: number };
  deck?: boolean;
  sea?: number;
  /** Boarding ramps at the sea side. */
  ramps?: number;
  /** Movable ramps are called `<gangway>.1`, `<gangway>.2`. */
  gangway?: string;
}

/** Büyükada (Mihran Azaryan, 1915): long cream building with an eight-sided domed hall and turquoise tiles. */
export const BUYUKADA_PIER: OttomanPierOptions = { name: 'BÜYÜKADA', w: 34, d: 13, h: 5.4, core: { w: 12.5, h: 10.2, shape: 'octagon', roof: 'dome' }, color: '#ecdfc3', apron: { sea: 7, ends: 5, land: 3 }, ramps: 3 };
/** Haydarpaşa (Vedat Tek, 1917): grey stone, four turrets and a raised square hall. */
export const HAYDARPASA_PIER: OttomanPierOptions = { name: 'HAYDARPAŞA', w: 24, d: 13, h: 5.6, core: { w: 9, h: 9, shape: 'square', roof: 'lead' }, turrets: true, color: '#cfc6b2', stone: '#b9ae97', apron: { sea: 5, ends: 4, land: 2 } };
/** Moda (Vedat Tek, 1917): small arcaded pavilion at the end of a footbridge. */
export const MODA_PIER: OttomanPierOptions = { name: 'MODA', w: 17, d: 10, h: 5.2, core: null, color: '#e6dac0', apron: { sea: 4, ends: 3.4, land: 3.4 }, ramps: 1 };
/** Bostancı (1913): white village pier with a tiled hall and low wings. */
export const BOSTANCI_PIER: OttomanPierOptions = { name: 'BOSTANCI', w: 21, d: 10, h: 4.9, core: { w: 7.5, h: 8.4, shape: 'square', roof: 'tiles' }, color: '#f1ece0', apron: { sea: 5, ends: 3, land: 2 } };

const TILE = '#2b8791';

/** Ferry pier of the Ottoman revival: pointed windows, tile panels, pierced crest, wide painted eaves, waiting hall with turnstiles. The sea is at -Z, the street door at +Z. */
export function ottomanPier(b: ModelBuilderApi, o: OttomanPierOptions = {}): void {
  const { name = 'İSKELE', w = 24, d = 12, h = 5.2, turrets = false, color = '#ece1c8', stone = '#cbbfa5', sea = FREEBOARD, ramps = 2, deck = true, gangway = 'gangway' } = o;
  const core = o.core === undefined ? { w: 9, h: 9 } : o.core, apron = { sea: 5, ends: 3, land: 2, ...o.apron };
  const dw = w + 2 * apron.ends, dd = d + apron.sea + apron.land, dz = (apron.land - apron.sea) / 2;
  if (deck) b.at(0, 0, dz, (c) => pierDeck(c, { w: dw, d: dd, sea, fenders: 'new' }));
  if (b.lod === 2) {
    b.mat('plaster', color).box(w, h + 0.7, d).mat('curtain-wall').box(w + 0.06, h * 0.42, d + 0.06, { y: h * 0.24, skip: 'tb' });
    if (core) {
      const cd = Math.min(core.w, d - 0.6), dome = core.roof === 'dome';
      b.mat('plaster', color);
      if (core.shape === 'octagon') b.extrude(flatPolygon(8, cd / 2 / Math.cos(Math.PI / 8)), core.h, { caps: 'none' }); else b.box(core.w, core.h, cd);
      b.mat(core.roof === 'tiles' ? 'roof-tile' : 'lead').roof('pyramid', core.w, cd, cd * (dome ? 0.16 : 0.26), { y: core.h, overhang: 1.2 });
      if (dome) b.dome(cd * 0.32, { y: core.h + 0.7, rise: cd * 0.24, segments: 8 });
    }
    return;
  }
  const base = 0.75;
  b.mat('terrazzo', '#cfc6b4').box(w - 0.4, 0.03, d - 0.4, { skip: 'b' });
  sides(b, w, d, (c, l, side) => {
    const n = Math.max(3, Math.round(l / 2.9) | 1), bay = l / n, ww = Math.min(1.75, bay * 0.62), open: OpeningSpec[] = [], mid = (n - 1) / 2, doors = side < 2 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * bay, door = Math.abs(i - mid) <= doors && side < 2;
      open.push(door ? { x, y: 0, w: ww + 0.15, h: h * 0.76, shape: 'pointed' } : { x, y: base + 0.25, w: ww, h: h * 0.76 - base - 0.25, shape: 'pointed', window: { panes: [2, 4], frame: 'wood-painted', trim: 'limestone-pale', surround: 0.14, sill: true } });
    }
    hallWall(c, l, h, open, { mat: 'plaster', color, insideColor: '#efe7d4' });
    if (!b.detail) { c.mat('tile-white', TILE).box(l, 0.4, 0.02, { y: h * 0.86, z: -0.01 }); return; }
    // Stone foot, engaged piers, tile fields over the piers and between the arches.
    c.mat('limestone', stone);
    let x0 = -l / 2;
    for (const q of [...open].filter((p) => p.y === 0).map((p) => l / 2 - p.x).sort((p, r) => p - r).concat(l / 2 + (ww + 0.15) / 2)) { const x1 = q - (ww + 0.15) / 2; if (x1 - x0 > 0.05) c.box(x1 - x0, base, 0.1, { x: (x0 + x1) / 2, z: -0.05 }); x0 = q + (ww + 0.15) / 2; }
    for (let i = 0; i <= n; i++) {
      const x = l / 2 - Math.min(Math.max(i * bay, 0.2), l - 0.2);
      c.mat('limestone', stone).box(0.4, h * 0.78, 0.16, { x, z: -0.08 }).box(0.52, 0.18, 0.24, { x, y: h * 0.78, z: -0.12, bevel: 0.03 }).box(0.5, base + 0.05, 0.22, { x, z: -0.11 });
      if (bay - ww > 0.9) iznikPanel(c, 0.3, h * 0.3, { x, y: h * 0.36, z: -0.165 });
    }
    for (const p of open) {
      const x = l / 2 - p.x;
      // Raised frame round the arch and turquoise rosettes in its corners.
      if (p.y === 0) c.mat('limestone-pale').box(0.14, h * 0.5, 0.1, { x: x - ww / 2 - 0.14, z: -0.05 }).box(0.14, h * 0.5, 0.1, { x: x + ww / 2 + 0.14, z: -0.05 });
      for (const s of [-1, 1]) c.mat('tile-white', TILE).at({ x: x + s * ww * 0.42, y: h * 0.735, z: 0, rx: -Math.PI / 2 }, (e) => e.cylinder(0.13, 0.04, { segments: 12 }).mat('gold').cylinder(0.05, 0.06, { segments: 8 }));
      // Coloured glass in the head of the arch.
      if (p.y > 0) c.window(ww - 0.08, ww * 0.8, { x, y: h * 0.76 - ww * 0.82, z: 0.1, shape: 'pointed', glass: 'stained-glass', frame: 'wood-painted', panes: [2, 1], surround: 0, sill: false });
    }
    for (let i = 0; i < n; i++) iznikPanel(c, bay - 0.5, h * 0.13, { x: l / 2 - (i + 0.5) * bay, y: h * 0.815, z: -0.005 });
  });
  crown(b, w, d, h, color);
  b.mat('roof-felt', '#8f8a80').box(w - 0.3, 0.05, d - 0.3, { y: h + 0.2 }).mat('plaster', '#f3ead6').box(w - 0.5, 0.04, d - 0.5, { y: h - 0.06, skip: 'tlrfk' });
  if (turrets) for (const x of [-1, 1]) for (const z of [-1, 1]) b.at(x * (w / 2 - 0.9), h + 0.2, z * (d / 2 - 0.9), (c) => {
    c.mat('plaster', color).extrude(flatPolygon(8, 1.25), 1.9).mat('limestone', stone).extrude(flatPolygon(8, 1.42), 0.16, { y: 1.9 }).mat('lead').dome(1.3, { y: 2.06, rise: 1.25, segments: 16 }).mat('gold').cone(0.09, 0.9, { y: 3.25, segments: 8 }).sphere(0.12, { y: 3.4, segments: 8 });
    if (c.detail) c.ring(8, 1.25 * Math.cos(Math.PI / 8), (e) => { e.mat('stained-glass').window(0.4, 1.1, { y: 0.4, z: -0.02, shape: 'pointed', glass: 'stained-glass', surround: 0.06, trim: 'limestone-pale', panes: [1, 1] }); });
  });
  if (core) b.at(0, h, 0, (c) => coreHall(c, { ...core, d: Math.min(core.w, d - 0.6), h: core.h - h, color, stone }));
  // Sea porch: glass and iron canopy with name, clock and lamps.
  const pw = Math.min(w * 0.55, 12);
  for (const s of [-1, 1] as const) b.at({ z: (s * d) / 2, ry: s < 0 ? 0 : Math.PI }, (c) => {
    c.at({ y: h * 0.8, rx: 0.1 }, (e) => { e.mat('iron-black', '#2f4a44').box(pw, 0.08, 2.4, { z: -1.2 }).box(pw + 0.1, 0.22, 0.05, { y: -0.12, z: -2.4 }); if (b.detail) { e.mat('gold'); for (const x of spread(Math.floor(pw / 0.4), 0.4)) e.at({ x, y: -0.12, z: -2.41, rz: Math.PI / 4 }, (f) => f.box(0.12, 0.12, 0.02, { y: -0.06 })); } });
    if (b.detail) for (const x of spread(4, pw / 3.2)) c.mat('iron-black', '#2f4a44').tube([[x, h * 0.56, -0.16], [x, h * 0.6, -1], [x, h * 0.8 - 0.02, -2.1]], 0.035, { segments: 6, elbow: 0.5 }).at({ x, y: h * 0.68, z: -0.62, rz: Math.PI / 2 }, (e) => e.at({ rx: 0 }, (f) => f.torus(0.22, 0.02, { segments: 12 })));
    c.at(0, h * 0.8 + 0.22, -2.52, (e) => nameBoard(e, s < 0 ? name : `${name} İSKELESİ`, { h: 0.6 }));
    c.light([0, h * 0.66, -1.6], { color: '#ffd09a', intensity: 150, range: 15, when: 'night' });
    for (const x of [-pw * 0.32, pw * 0.32]) c.mat('lamp').sphere(0.13, { x, y: h * 0.68, z: -1.5, segments: b.detail ? 10 : 5 });
    c.anchor(s < 0 ? 'door.sea' : 'door.street', [0, 0, -1]);
  });
  // Clock in a pointed gable over the crest, on both fronts.
  for (const s of [-1, 1]) b.at({ y: h + 0.3, z: s * (d / 2 + 0.03), ry: s < 0 ? 0 : Math.PI }, (c) => {
    c.mat('limestone-pale').at({ rx: Math.PI / 2 }, (e) => e.extrude([[-1.5, 0], [1.5, 0], [1.5, -0.7], [1.15, -0.85], [1.0, -1.35], [0.6, -1.75], [0, -2.1], [-0.6, -1.75], [-1.0, -1.35], [-1.15, -0.85], [-1.5, -0.7]], 0.3));
    c.at(0, 1.02, -0.01, (e) => pierClock(e, { r: 0.52, rim: '#8a6a2a' }));
    if (c.detail) c.mat('tile-white', TILE).box(2.4, 0.22, 0.03, { y: 0.16, z: -0.015 });
  });
  // Hall.
  b.at(0, 0.03, d * 0.18, (c) => turnstiles(c, { count: Math.min(6, Math.floor(w / 4)) }));
  for (const x of [-1, 1]) for (const z of [-1.7, 0.6]) b.at({ x: x * w * 0.32, y: 0.03, z }, (c) => waitingBench(c, { w: Math.min(5, w * 0.2), double: true, anchor: `wait.${x > 0 ? 'e' : 'w'}${z > 0 ? 2 : 1}` }));
  for (const x of [-w * 0.3, 0, w * 0.3]) b.light([x, h - 1.2, 0], { color: '#ffd8a4', intensity: 110, range: 12, when: 'night' }).mat('lamp').sphere(0.2, { x, y: h - 1.3, segments: 10 }).mat('brass').cylinder(0.012, 1.1, { x, y: h - 1.15, segments: 4 });
  b.anchor('npc.clerk', [w * 0.18, 0, d * 0.3], Math.PI);
  if (deck) for (const [i, x] of spread(ramps, w / Math.max(ramps, 1)).entries()) b.at(x, 0, -d / 2 - apron.sea, (c) => boardingRamp(c, { name: `${gangway}.${i + 1}` }));
  if (deck) for (const x of [-1, 1]) b.at(x * (dw / 2 - 0.8), 0, -d / 2 - apron.sea + 1.6, (c) => istiklalLamp(c));
}

/** Moulding, painted eaves boards and pierced crest round a flat roof. */
function crown(b: ModelBuilderApi, w: number, d: number, h: number, color: string): void {
  const ring = (g: number, y: number): [number, number, number][] => [[w / 2 + g, y, d / 2 + g], [w / 2 + g, y, -d / 2 - g], [-w / 2 - g, y, -d / 2 - g], [-w / 2 - g, y, d / 2 + g]];
  b.mat('limestone-pale').sweep([[0, -0.1], [0.14, 0.02], [0.14, 0.1], [0.42, 0.26], [0.42, 0.36], [-0.2, 0.36]], ring(0, h), { closed: true });
  b.mat('plaster', color).sweep([[-0.05, 0.3], [-0.05, 0.62], [-0.27, 0.62], [-0.27, 0.2]], ring(0, h), { closed: true });
  if (!b.detail) return;
  const crest = [[w, d, 0], [w, d, 2], [d, w, 1], [d, w, 3]].flatMap(([l, across, k]) => spread(Math.floor(l! / 0.62), 0.62).map((x) => {
    const a = (k! * Math.PI) / 2, z = -across! / 2 + 0.16;
    return { x: x * Math.cos(a) + z * Math.sin(a), y: h + 0.62, z: -x * Math.sin(a) + z * Math.cos(a), ry: a };
  }));
  many(b, crest, (c) => c.mat('limestone-pale').at({ rx: Math.PI / 2 }, (e) => e.extrude([[-0.24, 0], [0.24, 0], [0.24, -0.12], [0.13, -0.2], [0.19, -0.33], [0, -0.55], [-0.19, -0.33], [-0.13, -0.2], [-0.24, -0.12]].map(([x, z]) => [x!, z!] as const), 0.09)));
}

/** Raised middle with a band of small windows, tile belt, wide eaves on brackets and its roof; foot at y = 0. */
function coreHall(b: ModelBuilderApi, o: { w: number; d: number; h: number; shape?: 'square' | 'octagon'; roof?: 'dome' | 'tiles' | 'lead'; color: string; stone: string }): void {
  const { w, d, h, shape = 'square', roof = 'lead', color, stone } = o, eight = shape === 'octagon', r = d / 2 / Math.cos(Math.PI / 8);
  const face = (c: ModelBuilderApi, l: number): void => {
    const n = Math.max(1, Math.floor((l - 0.8) / 1.25)), wh = Math.min(h * 0.5, 2.1);
    const open: OpeningSpec[] = spread(n, 1.25).map((x) => ({ x: l / 2 + x, y: h * 0.26, w: 0.78, h: wh, shape: 'pointed', window: { panes: [2, 3], glass: 'stained-glass', frame: 'limestone-pale', trim: 'limestone-pale', surround: 0.09, sill: false } }));
    c.mat('plaster', color).wall(l, h, 0.3, open);
    if (!c.detail) return;
    iznikPanel(c, l - 0.5, h * 0.14, { y: h * 0.8, z: -0.01 });
    c.mat('limestone', stone).box(l, 0.12, 0.08, { y: h * 0.2, z: -0.04 }).box(0.24, h, 0.09, { x: l / 2 - 0.12, z: -0.045 }).box(0.24, h, 0.09, { x: -l / 2 + 0.12, z: -0.045 });
    c.mat('wood-painted', '#7e3b2a'); for (const x of spread(Math.max(2, Math.round(l / 0.9)), l / Math.max(2, Math.round(l / 0.9)))) c.at({ x, y: h - 0.42, z: 0 }, (e) => e.tube([[0, 0, 0], [0, 0.14, -0.5], [0, 0.4, -1.05]], 0.05, { segments: 4 }));
  };
  if (eight) b.ring(8, d / 2, (c) => face(c, 2 * r * Math.sin(Math.PI / 8)));
  else sides(b, w, d, face);
  const out = 1.25, plan = eight ? flatPolygon(8, r + out / Math.cos(Math.PI / 8)) : ([[-w / 2 - out, -d / 2 - out], [w / 2 + out, -d / 2 - out], [w / 2 + out, d / 2 + out], [-w / 2 - out, d / 2 + out]] as const);
  b.mat('wood-painted', '#d9c391').extrude(plan, 0.06, { y: h }).mat('wood-painted', '#7e3b2a').extrude(plan, 0.16, { y: h + 0.06 });
  if (roof === 'tiles') { b.mat('roof-tile').roof('hip', w + 2 * out, d + 2 * out, d * 0.3, { y: h + 0.22 }); return; }
  const n = eight ? 8 : 4, R = eight ? r + out / Math.cos(Math.PI / 8) : 0, rise = roof === 'dome' ? 0.95 : d * 0.26;
  b.mat('lead');
  if (n === 4) b.roof('pyramid', w + 2 * out, d + 2 * out, rise, { y: h + 0.22 });
  else b.extrude(flatPolygon(8, R - 0.02), rise, { y: h + 0.22, taper: 0.62, caps: 'top' });
  const top = h + 0.22 + rise;
  if (roof === 'dome') { b.mat('plaster', color).cylinder(R * 0.49, 0.6, { y: top - 0.15, segments: b.detail ? 24 : 8, caps: false }).mat('lead').dome(R * 0.52, { y: top + 0.4, rise: R * 0.34, segments: b.detail ? 28 : 10, ribs: b.detail ? 16 : 0 }); }
  const tip = roof === 'dome' ? top + 0.4 + R * 0.34 : top;
  b.mat('gold').lathe([[0.16, -0.1], [0.05, 0.15], [0.2, 0.4], [0.06, 0.62], [0.13, 0.8], [0.04, 0.98], [0, 1.6]].map(([x, y]) => [x!, y!] as const), { y: tip, segments: b.detail ? 12 : 5 });
}
