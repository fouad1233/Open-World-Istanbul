import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { chestnut, corn, donerCone, fish, FOOD, lemonWedge, mussel, rice, sandwich, simitRing } from './food.ts';
import { heap, shade } from './produce.ts';
import { DRY, GLAZE, SATIN, TAU, ball, bulb, far, flakes, glassCase, lump, onDisc, pick, posts, sheet, wheel } from './shapes.ts';
import { tumbler } from './tableware.ts';

export interface CartOptions {
  /** Body: width, depth, height of the worktop. */
  w?: number; d?: number; h?: number;
  color?: string; trim?: string;
  /** Height of the roof edge above the ground; 0 = no roof. */
  roof?: number;
  text?: string;
  wheels?: 'spoked' | 'small' | 'none';
}

/** Painted street cart: panelled body, wheels, push bar, roof with scalloped edge and sign. Worktop at `h`; draw goods on it. */
export function cart(b: ModelBuilderApi, o: CartOptions = {}): void {
  const { w = 1.1, d = 0.62, h = 0.88, color = '#b81c1c', trim = '#e9b43a', roof = 2.02, text, wheels = 'spoked' } = o, low = wheels === 'none' ? 0 : 0.3;
  b.collideBox(w, h, d);
  if (b.lod === 2) { b.mat(SATIN, color).box(w, h, d, { skip: 'b' }); if (roof) b.box(w * 1.08, 0.12, d * 1.15, { y: roof }); return; }
  b.mat('metal-painted', color).box(w, h - low - 0.03, d, { y: low, bevel: 0.012 });
  b.mat('steel').box(w + 0.05, 0.03, d + 0.05, { y: h - 0.03, bevel: 0.006 });
  if (b.detail) {
    // Raised yellow fields on the customer side, as sign writers paint them.
    b.mat('metal-painted', trim);
    const n = Math.max(1, Math.round(w / 0.45)), pw = (w - 0.06) / n, ph = h - low - 0.13;
    for (const [z, ry] of [[-d / 2 - 0.004, 0], [d / 2 + 0.004, Math.PI]] as const) for (let i = 0; i < n; i++) b.at({ x: (i - (n - 1) / 2) * pw, y: low + 0.05, z, ry }, () => {
      for (const x of [-1, 1]) b.box(0.012, ph, 0.008, { x: x * (pw / 2 - 0.035), skip: 'bk' });
      for (const y of [0, ph - 0.012]) b.box(pw - 0.07, 0.012, 0.008, { y, skip: 'k' });
    });
  }
  if (wheels !== 'none') {
    const r = wheels === 'spoked' ? 0.3 : 0.16;
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.at({ x: x * (w / 2 - r * 0.95), z: z * (d / 2 + 0.035), ry: Math.PI / 2 }, () => wheel(b, r, { color: wheels === 'spoked' ? trim : '#9aa0a4', spokes: wheels === 'spoked' ? 10 : 5 }));
    b.mat('iron-black').tube([[w / 2, h - 0.12, -d * 0.36], [w / 2 + 0.24, h - 0.02, -d * 0.36], [w / 2 + 0.24, h - 0.02, d * 0.36], [w / 2, h - 0.12, d * 0.36]], 0.013, { segments: 6, elbow: 0.05 });
  }
  if (roof) {
    b.mat('steel'); posts(b, w - 0.02, d - 0.02, roof - h + 0.17, 0.022, h);
    b.at({ y: roof }, () => canopy(b, w + 0.14, d + 0.22, { color, trim }));
    if (text) b.sign(text, w * 0.94, 0.17, { y: roof + 0.05, z: -(d + 0.22) / 2 - 0.012, background: color, color: '#fff3d0', font: 'display', glow: 0.25 });
  }
}

/** Low hipped tin roof with a painted board round it and scallops below. Foot of the board at y = 0. */
export function canopy(b: ModelBuilderApi, w: number, d: number, o: { color?: string; trim?: string; h?: number } = {}): void {
  const { color = '#b81c1c', trim = '#e9b43a', h = 0.1 } = o;
  b.mat('metal-painted', color);
  for (const z of [-1, 1]) b.box(w, 0.24, 0.018, { z: (z * (d - 0.018)) / 2 });
  for (const x of [-1, 1]) b.box(0.018, 0.24, d - 0.036, { x: (x * (w - 0.018)) / 2 });
  b.box(w - 0.03, 0.01, d - 0.03, { y: 0.17 });
  b.at(0, 0.24, 0, () => b.roof('hip', w, d, h, { overhang: 0.025, thickness: 0.012 }));
  if (!b.detail) return;
  b.mat('metal-painted', trim);
  const edge = (len: number, z: number, ry: number): void => { const n = Math.round(len / 0.13), s = len / n; for (let i = 0; i < n; i++) b.at({ ry }, () => b.at({ x: (i - (n - 1) / 2) * s, z }, () => sheet(b, 4, 1, (u, v) => [(u - 0.5) * s, 0.012 - v * 0.05 * Math.sin(u * Math.PI), 0]))); };
  edge(w, -d / 2, 0); edge(w, -d / 2, Math.PI); edge(d, -w / 2, Math.PI / 2); edge(d, -w / 2, -Math.PI / 2);
}

/** Red simit cart of Istanbul: glass box with simits on shelves and in towers on sticks. */
export function simitCart(b: ModelBuilderApi, o: { color?: string; text?: string } = {}): void {
  const w = 1.15, d = 0.6, h = 0.88;
  cart(b, { w, d, h, text: o.text ?? 'TAZE SİMİT', color: o.color });
  if (b.lod === 2) return;
  b.at(0, h, 0, () => {
    glassCase(b, w - 0.06, 0.62, d - 0.06, { open: 'back' });
    b.mat('wood-light').box(w - 0.1, 0.012, d - 0.12, { y: 0.002 });
    b.mat('glass', '#dbe9ea').box(w * 0.5, 0.008, d - 0.12, { x: -w * 0.2, y: 0.31 });
    const rings = [];
    // Towers on sticks to the right, slanted rows on two shelves to the left.
    const sticks: Array<[number, number]> = [];
    for (let i = 0; i < 6; i++) sticks.push([w * 0.12 + (i % 3) * 0.155, i < 3 ? -0.14 : 0.06]);
    for (const [i, [x, z]] of sticks.entries()) for (let k = 0; k < (b.detail ? 11 - (i * 5) % 5 : 1); k++) rings.push({ x: x + b.random(-0.004, 0.004), y: 0.016 + k * 0.031, z, ry: k * 2.1 });
    for (const y of [0.016, 0.32]) for (let i = 0; i < (b.detail ? 20 : 0); i++) rings.push({ x: -w * 0.41 + (i % 4) * 0.142, y: y + Math.floor(i / 12) * 0.031, z: -0.15 + (Math.floor(i / 4) % 3) * 0.148, ry: i * 1.7 });
    if (b.detail) b.instances(rings, () => simitRing(b, { fine: false }));
    else { b.mat(SATIN, FOOD.crust).box(0.45, 0.3, 0.3, { x: w * 0.25, y: 0.015, z: -0.04 }).box(0.5, 0.08, 0.4, { x: -w * 0.2, y: 0.015 }).box(0.5, 0.08, 0.4, { x: -w * 0.2, y: 0.32 }); return; }
    b.mat('wood-light'); for (const [x, z] of sticks) b.cylinder(0.008, 0.5, { x, z, segments: 5 });
    // Triangles of cheese and paper to wrap.
    b.mat('paper', '#f7f1e0').box(0.2, 0.05, 0.16, { x: 0.02, y: 0.62, z: 0.1, ry: 0.1 });
    bulb(b, 0, 0.94, 0, { drop: 0.3 });
  });
}

/** Chestnuts on a hot plate and corn on the grill, coals glowing below. Anchor `steam`. */
export function chestnutCart(b: ModelBuilderApi, o: { sells?: 'chestnuts' | 'corn' | 'both'; text?: string; color?: string } = {}): void {
  const { sells = 'both', color = '#a8191b' } = o, w = 1.2, d = 0.66, h = 0.86;
  cart(b, { w, d, h, color, text: o.text ?? { chestnuts: 'KESTANE KEBAP', corn: 'SÜT MISIR', both: 'KESTANE • MISIR' }[sells] });
  b.anchor('steam', [0, h + 0.15, 0]);
  if (b.lod === 2) return;
  const half = (x: number, wide: number, kind: 'chestnuts' | 'corn'): void => { b.at({ x, y: h }, () => {
    b.mat('iron-black').box(wide, 0.07, d - 0.14, { skip: 'bt' });
    b.mat('led-amber', '#d8380c').box(wide - 0.03, 0.012, d - 0.17, { y: 0.012, skip: 'b' });
    if (b.detail) { b.mat('black', '#2a2624'); for (let i = 0; i < 40; i++) b.box(0.045, 0.026, 0.04, { x: b.random(-0.5, 0.5) * (wide - 0.09), y: 0.012, z: b.random(-0.5, 0.5) * (d - 0.24), ry: b.random(0, 3), taper: 0.6, skip: 'b' }); }
    if (kind === 'chestnuts') {
      b.mat('steel', '#7b7d80').cylinder(Math.min(wide, d - 0.12) * 0.48, 0.014, { y: 0.07, segments: 24 });
      if (b.detail) for (let k = 0; k < 4; k++) b.ring(6 + k * 6, 0.05 + k * 0.053, (_, i) => chestnut(b, { y: 0.084, ry: i * 1.3 })); else b.mat(GLAZE, '#5a2912').cylinder(0.22, 0.02, { y: 0.084, segments: 10 });
    } else {
      b.mat('steel', '#6f7275'); for (let i = 0; i < (b.detail ? 13 : 0); i++) b.box(0.006, 0.006, d - 0.14, { x: ((i / 12) - 0.5) * (wide - 0.02), y: 0.074, skip: 'b' });
      for (let i = 0; i < (b.detail ? 4 : 3); i++) b.at({ y: 0.08, z: (i - 1.5) * 0.105 }, () => roughCorn(b, 0.23, i));
    }
  }); };
  if (sells === 'both') { half(-0.31, 0.52, 'corn'); half(0.29, 0.56, 'chestnuts'); } else half(0, 0.9, sells);
  if (!b.detail) return;
  // Paper cones stacked into each other, tongs, and the scales.
  b.mat('paper', '#e8d9b4'); for (let i = 0; i < 5; i++) b.at({ x: w / 2 - 0.05, y: h + 0.02 + i * 0.022, z: d / 2 - 0.1, rx: 0.1 }, () => b.cylinder(0.012, 0.13, { top: 0.042, segments: 8, caps: false }));
  bulb(b, 0, 1.8, 0, { drop: 0.35 });
}

/** Corn cob for grills and heaps: rows of kernels painted by facets, a twentieth of the triangles of `corn`. */
export function roughCorn(b: ModelBuilderApi, w: number, seed = 0): void {
  for (const [k, color] of [[0, '#f2b71d'], [1, seed % 2 ? '#8a5212' : '#e29a14']] as const) { b.mat(GLAZE, color); b.at({ x: w / 2, y: 0.024, rz: Math.PI / 2 }, () => {
    if (k) flakes(b, 34, 0.018, () => { const f = b.random(0, TAU), v = b.random(0.05, 0.95); return [0.0245 * Math.cos(f) * (1 - v * 0.2), w * v, 0.0245 * Math.sin(f) * (1 - v * 0.2), Math.cos(f), 0, Math.sin(f)]; }, { slim: 0.6, tilt: 0.1 }); else b.lathe([[0.008, 0], [0.024, 0.02], [0.024, w * 0.6], [0.017, w * 0.92], [0, w]], { segments: 8, caps: false }); }); }
}

/** Mussel seller: round tray full of stuffed mussels and lemons on folding legs. */
export function musselStand(b: ModelBuilderApi, o: { r?: number } = {}): void {
  const { r = 0.42 } = o, h = 0.82;
  b.collideCylinder(r * 0.8, h);
  if (far(b, 2 * r, h, 2 * r, '#3a3c48')) return;
  b.mat('steel');
  for (const s of [-1, 1]) for (const z of [-1, 1]) b.tube([[s * 0.28, 0, z * 0.2], [-s * 0.28, h, z * 0.2]], 0.012, { segments: 5 });
  for (const y of [0.02, h - 0.02]) for (const x of [-0.27, 0.27]) b.tube([[x, y, -0.2], [x, y, 0.2]], 0.01, { segments: 5 });
  b.at(0, h, 0, () => {
    b.mat('steel').lathe([[0, 0], [r * 0.95, 0], [r, 0.05], [r * 0.985, 0.052], [r * 0.93, 0.012], [0, 0.012]], { segments: 28, caps: false });
    if (!b.detail) { b.mat(GLAZE, '#23252f').cylinder(r * 0.85, 0.05, { y: 0.01, top: r * 0.6, segments: 12 }); return; }
    const spots = [];
    for (let k = 0; k < 4; k++) { const n = [26, 21, 16, 10][k]!; for (let i = 0; i < n; i++) { const f = ((i + k * 0.4) / n) * TAU, q = r * (0.84 - k * 0.185); spots.push({ x: q * Math.cos(f), y: 0.014 + k * 0.021, z: q * Math.sin(f), ry: -f + b.random(-0.12, 0.12) }); } }
    b.mat(GLAZE, '#20222c').cylinder(r * 0.78, 0.07, { y: 0.008, top: r * 0.25, segments: 18 });
    b.instances(spots, () => roughMussel(b));
    b.mat(GLAZE, FOOD.lemon); b.ring(5, r * 0.13, () => ball(b, 0.03, { y: 0.098, seg: 9, rings: 5 })); ball(b, 0.03, { y: 0.14, seg: 9, rings: 5 });
    b.mat('paper', '#fbfaf5').box(0.11, 0.05, 0.11, { x: r * 0.5, y: 0.06, z: r * 0.52, ry: 0.6 });
  });
}
/** Closed mussel in few triangles: black shell with a lip of rice. */
function roughMussel(b: ModelBuilderApi): void {
  b.at({ s: [1, 0.75, 0.55] }, () => { b.mat(GLAZE, '#191b28'); ball(b, 0.034, { y: 0.018, seg: 8, rings: 4 }); b.mat(GLAZE, '#d89a48'); b.at({ x: -0.004, rz: 0.12 }, () => b.lathe([[0.0345, 0.0135], [0.0375, 0.018], [0.0345, 0.0225]], { segments: 8, caps: false })); });
}

/** Jar of pickles, 0.4 m: vegetables in bright brine behind glass. */
export function pickleJar(b: ModelBuilderApi, o: { r?: number; h?: number; kind?: number } = {}): void {
  const { r = 0.12, h = 0.38, kind = 0 } = o;
  const [brine, bits] = pick<[string, string[]]>([['#b7bf5e', ['#5f8a2a', '#78a038', '#4a7420']], ['#c23a52', ['#8f1540', '#b0224a', '#e06a86']], ['#e0c070', ['#e8d9a0', '#d8a850', '#f2ecd0']], ['#d8642c', ['#cc2a14', '#e2561c', '#f08a2a']], ['#c9b45a', ['#f07a1c', '#6a9a30', '#efe6c0']]], kind);
  b.mat(GLAZE, brine).cylinder(r * 0.9, h * 0.84, { y: 0.01, segments: 14 });
  if (b.detail) for (const [i, c] of bits.entries()) { b.mat(GLAZE, c); flakes(b, 30, r * 0.44, () => { const f = b.random(0, TAU); return [r * 0.925 * Math.cos(f), b.random(0.05, h * 0.8), r * 0.925 * Math.sin(f), Math.cos(f), 0, Math.sin(f)]; }, { slim: i % 2 ? 0.9 : 0.42, tilt: 0.1 }); }
  b.mat('glass', '#e4f0ee').lathe([[r * 0.96, 0], [r, 0.02], [r, h * 0.82], [r * 0.72, h * 0.93], [r * 0.72, h * 0.97]], { segments: 14, caps: false });
  b.mat('metal-painted', pick(['#c4a03a', '#a8241c', '#e8e8e4'], kind)).cylinder(r * 0.76, h * 0.07, { y: h * 0.95, segments: 14 });
}

/** Pickle juice stand: jars in two rows, tub of red juice and glasses. */
export function pickleStand(b: ModelBuilderApi): void {
  const w = 1.5, d = 0.7, h = 0.9;
  cart(b, { w, d, h, color: '#2f6b34', trim: '#e8d9a0', text: 'TURŞU SUYU', wheels: 'small', roof: 2.1 });
  if (b.lod === 2) return;
  for (let i = 0; i < 5; i++) b.at({ x: -0.58 + i * 0.255, y: h, z: 0.18 }, () => pickleJar(b, { kind: i }));
  for (let i = 0; i < 3; i++) b.at({ x: -0.58 + i * 0.2, y: h, z: -0.12 }, () => pickleJar(b, { kind: i + 1, h: 0.25, r: 0.085 }));
  for (let i = 0; i < 6; i++) b.at({ x: 0.1 + (i % 3) * 0.085, y: h, z: -0.24 + Math.floor(i / 3) * 0.09 }, () => tumbler(b, { drink: i % 2 ? '#c22a48' : '#cfcf6a', h: 0.11 }));
  b.at({ x: 0.58, y: h, z: -0.05 }, () => { b.mat('wood-dark').cylinder(0.12, 0.24, { segments: 14 }); b.mat('steel').torus(0.121, 0.006, { y: 0.05, segments: 14 }).torus(0.121, 0.006, { y: 0.18, segments: 14 }); b.mat(GLAZE, '#a81c3a').cylinder(0.108, 0.002, { y: 0.241, segments: 14 }); });
  bulb(b, 0, 1.85, 0, { drop: 0.38 });
}

/** Maraş ice cream: hammered copper front, deep tubs, cones, bells on a bar and the long paddle. */
export function iceCreamStand(b: ModelBuilderApi, o: { text?: string } = {}): void {
  const w = 1.6, d = 0.75, h = 1.0;
  b.collideBox(w, h, d);
  if (b.lod === 2) { b.mat(SATIN, '#a8561f').box(w, h, d, { skip: 'b' }).box(w + 0.2, 0.3, d + 0.2, { y: 2.1 }); return; }
  b.mat('brass', '#c0703a').box(w, h - 0.04, d, { bevel: 0.02 });
  b.mat('gold').box(w + 0.05, 0.04, d + 0.05, { y: h - 0.04, bevel: 0.01 }).box(w + 0.03, 0.06, d + 0.03, { skip: 'b' });
  if (b.detail) for (let i = 0; i < 4; i++) b.at({ x: (i - 1.5) * 0.39, y: 0.5, z: -d / 2 - 0.004, rx: -Math.PI / 2 }, () => { b.mat('gold').torus(0.15, 0.009, { y: -0.006, segments: 20 }); b.ring(8, 0.075, () => b.extrude([[0, -0.052], [-0.022, 0], [0, 0.045], [0.022, 0]], 0.008)); b.dome(0.026, { rise: 0.014, segments: 8 }); });
  b.at(0, h, 0, () => {
    const flavours = ['#fffaf0', '#f3c6cf', '#a8c06a', '#5a3018', '#f4d98c', '#c7364a'];
    for (let i = 0; i < 6; i++) b.at({ x: ((i % 3) - 1) * 0.33 - 0.15, z: (i < 3 ? -0.17 : 0.13) }, () => {
      b.mat('steel').lathe([[0.125, 0], [0.135, 0.035], [0.115, 0.035], [0.11, 0]], { segments: 16, caps: false });
      b.mat(SATIN, flavours[i]!); lump(b, 0.225, 0.085, 0.225, { rough: 0.07, seg: 14, rings: 4 });
      if (b.detail && i > 1) { b.mat(DRY, shade(flavours[i]!, i === 3 ? 1.9 : 0.72)); flakes(b, 18, 0.014, onDisc(b, 0.05, 0.081)); }
    });
    // Cones in a rack, nested.
    for (let k = 0; k < 3; k++) for (let i = 0; i < (b.detail ? 5 : 1); i++) b.at({ x: 0.6, y: 0.05 + i * 0.035, z: -0.2 + k * 0.17 }, () => { b.mat(SATIN, '#d99a48').cylinder(0.008, 0.11, { top: 0.034, segments: 10, caps: false }); });
    b.mat('wood-dark').box(0.14, 0.05, 0.52, { x: 0.6, z: -0.03 });
    if (b.detail) { b.mat('steel').tube([[-0.5, 0.1, -0.2], [0.35, 0.3, -0.42]], 0.009, { segments: 5 }); b.at({ x: 0.35, y: 0.3, z: -0.42, ry: 0.25, rz: 0.24 }, () => b.box(0.18, 0.008, 0.045)); }
  });
  b.mat('gold'); posts(b, w, d, 1.27, 0.035, h);
  b.at(0, 2.1, 0, () => canopy(b, w + 0.24, d + 0.3, { color: '#8a1420', trim: '#e9b43a' }));
  b.sign(o.text ?? 'MARAŞ DONDURMASI', w, 0.18, { y: 2.13, z: -(d + 0.3) / 2 - 0.012, background: '#8a1420', color: '#ffe9b0', font: 'display', glow: 0.35 });
  b.mat('gold').tube([[-w / 2, 1.96, -d / 2 + 0.02], [w / 2, 1.96, -d / 2 + 0.02]], 0.008, { segments: 5 });
  for (let i = 0; i < (b.detail ? 7 : 3); i++) b.at({ x: (i - (b.detail ? 3 : 1)) * (b.detail ? 0.2 : 0.4), y: 1.83, z: -d / 2 + 0.02 }, () => b.mat('gold').lathe([[0.045, 0], [0.036, 0.02], [0.03, 0.065], [0.012, 0.085], [0.006, 0.125], [0, 0.125]], { segments: 10, caps: false }));
  bulb(b, 0, 1.9, 0.1, { drop: 0.3, intensity: 40 });
}

/** Lever press for oranges and pomegranates, 0.6 m. */
export function juicePress(b: ModelBuilderApi, juice = '#b3122a'): void {
  b.mat('iron-black').box(0.2, 0.025, 0.26, { bevel: 0.006 });
  b.mat('chrome').box(0.035, 0.46, 0.03, { y: 0.025, z: 0.09 }).box(0.05, 0.05, 0.2, { y: 0.4, z: 0.01 });
  b.cylinder(0.055, 0.045, { y: 0.17, z: -0.02, top: 0.065, segments: 14 }).cylinder(0.012, 0.13, { y: 0.27, z: -0.02, segments: 6 });
  b.dome(0.05, { y: 0.215, z: -0.02, segments: 12 });
  b.mat('chrome').tube([[0.03, 0.43, 0.02], [0.05, 0.6, -0.2]], 0.01, { segments: 6 });
  if (b.detail) b.mat('black').sphere(0.022, { x: 0.05, y: 0.585, z: -0.205, segments: 8 });
  b.at({ z: -0.02, y: 0.025 }, () => tumbler(b, { drink: juice, h: 0.12, level: 0.6 }));
}

/** Juice stand with pyramids of oranges and pomegranates, two presses and filled cups. Anchor `sell`. */
export function juiceStand(b: ModelBuilderApi, o: { text?: string } = {}): void {
  const w = 1.7, d = 0.72, h = 0.92;
  cart(b, { w, d, h, color: '#d8641a', trim: '#fff3d0', text: o.text ?? 'NAR • PORTAKAL SUYU', wheels: 'none', roof: 2.15 });
  if (b.lod === 2) return;
  b.at(0, h, 0, () => {
    for (const [x, kind] of [[-0.58, 'oranges'], [0.58, 'pomegranates']] as const) b.at({ x, z: 0.04 }, () => { b.mat('steel').box(0.5, 0.03, 0.52, { skip: 'b' }); b.at(0, 0.04, 0, () => heap(b, kind, 0.48, 0.5, 0.24, { fine: true })); });
    for (const [x, c] of [[-0.14, '#f08a12'], [0.14, '#b3122a']] as const) {
      b.at({ x, z: 0.06 }, () => juicePress(b, c));
      if (b.detail) for (let i = 0; i < 2; i++) b.at({ x: x + (i - 0.5) * 0.1, z: -0.27, y: 0 }, () => tumbler(b, { drink: c, h: 0.13, straw: '#e8e8e4' }));
    }
    if (b.detail) { for (let i = 0; i < 4; i++) b.at({ x: -0.75 + i * 0.09, y: 0.035, z: -0.27, rx: -0.5 }, () => half(b, i % 2 ? '#f7a02a' : '#c4182e', i % 2 ? '#f28a12' : '#b51f2c')); }
  });
  bulb(b, 0, 1.92, 0, { drop: 0.36 });
}
/** Cut fruit, flesh up. */
function half(b: ModelBuilderApi, flesh: string, peel: string): void {
  b.at({ y: 0.036 }, () => { b.at({ rx: Math.PI }, () => { b.mat(SATIN, peel).dome(0.038, { segments: 10 }); }); b.mat(DRY, '#f7e9c8').cylinder(0.0375, 0.001, { segments: 12 }).mat(GLAZE, flesh).cylinder(0.033, 0.002, { segments: 12 }); });
}

/** Fish sandwich stall: fish on the grill, loaves cut open, onions, lettuce, lemon juice; smoke at anchor `steam`. */
export function fishSandwichStall(b: ModelBuilderApi, o: { text?: string } = {}): void {
  const w = 1.9, d = 0.8, h = 0.9;
  cart(b, { w, d, h, color: '#1f4f8a', trim: '#f2efe4', text: o.text ?? 'BALIK EKMEK', wheels: 'small', roof: 2.15 });
  b.anchor('steam', [-0.45, h + 0.2, 0]);
  if (b.lod === 2) return;
  b.at(0, h, 0, () => {
    b.at({ x: -0.48 }, () => {
      b.mat('iron-black').box(0.8, 0.1, 0.6, { skip: 'bt' }).mat('led-amber', '#c9330a').box(0.76, 0.012, 0.56, { y: 0.02, skip: 'b' });
      b.mat('steel', '#7b7d80'); for (let i = 0; i < (b.detail ? 15 : 0); i++) b.box(0.77, 0.006, 0.007, { y: 0.1, z: (i / 14 - 0.5) * 0.56, skip: 'b' });
      const at = []; for (let i = 0; i < 8; i++) at.push({ x: ((i % 4) - 1.5) * 0.17, y: 0.108, z: i < 4 ? -0.13 : 0.15, ry: Math.PI / 2 + 0.2 });
      b.instances(at, () => fish(b, 0.25, { fried: true, fine: false }));
    });
    for (let i = 0; i < (b.detail ? 3 : 1); i++) b.at({ x: 0.2 + i * 0.015, z: -0.27 + i * 0.13, ry: 0.08 }, () => sandwich(b, 'fish'));
    b.mat(SATIN, FOOD.crust); for (let i = 0; i < 9; i++) b.at({ x: 0.52 + (i % 3) * 0.02, y: Math.floor(i / 3) * 0.055, z: ((i % 3) - 1) * 0.115 + 0.12 }, () => { b.mat(SATIN, i % 2 ? FOOD.crust : '#c47a2c'); lump(b, 0.3, 0.075, 0.11, { rough: 0.02, seg: 9, rings: 3 }); });
    for (const [x, c, l] of [[0.46, '#5f9a2c', '#a9d060'], [0.63, FOOD.onion, '#e3c4dc'], [0.8, FOOD.tomato, '#ef6a3a']] as const) b.at({ x, z: -0.27 }, () => { b.mat('steel').box(0.15, 0.06, 0.2, { skip: 'b' }); b.mat(GLAZE, c); b.at(0, 0.05, 0, () => { lump(b, 0.14, 0.045, 0.19, { rough: 0.12, seg: 8, rings: 3 }); if (b.detail) { b.mat(GLAZE, l); flakes(b, 26, 0.03, onDisc(b, 0.055, () => b.random(0.028, 0.05)), { slim: 0.4, tilt: 0.5 }); } }); });
    if (b.detail) for (let i = 0; i < 2; i++) b.at({ x: 0.02 + i * 0.06, z: -0.33 }, () => { b.mat(SATIN, i ? '#e6e1d2' : '#f3d31c').cylinder(0.024, 0.13, { segments: 10 }).cone(0.02, 0.05, { y: 0.13, segments: 10 }); });
  });
  bulb(b, 0, 1.92, 0, { drop: 0.36, intensity: 36 });
}

/** Glass cart with a hill of chickpea rice and roast chicken. */
export function riceCart(b: ModelBuilderApi): void {
  const w = 1.2, d = 0.62, h = 0.88;
  cart(b, { w, d, h, color: '#e4e0d4', trim: '#b81c1c', text: 'NOHUTLU TAVUK PİLAV', wheels: 'small', roof: 1.98 });
  if (b.lod === 2) return;
  b.at(0, h, 0, () => {
    glassCase(b, w - 0.06, 0.55, d - 0.06, { open: 'back' });
    b.mat('steel').box(w - 0.12, 0.05, d - 0.12, { skip: 'b' });
    b.at({ x: -0.15, y: 0.05 }, () => { b.at({ s: [1.7, 1, 1] }, () => rice(b, 0.2, 0.24)); if (b.detail) { b.mat(SATIN, '#e2b25e'); for (let i = 0; i < 34; i++) { const f = b.random(0, TAU), a = b.random(0.2, 1.3); ball(b, 0.0085, { x: 0.34 * Math.sin(a) * Math.cos(f), y: 0.24 * ((Math.cos(a) + 0.37) / 1.37), z: 0.2 * Math.sin(a) * Math.sin(f), seg: 5, rings: 2 }); } } });
    for (let i = 0; i < 3; i++) b.at({ x: 0.4, y: 0.05 + i * 0.075, z: (i % 2) * 0.05 - 0.03, ry: 0.4 * i }, () => roastChicken(b));
    if (b.detail) bulb(b, 0.1, 0.45, 0, { drop: 0.06, intensity: 32 });
  });
}

/** Whole roast chicken, golden, 0.24 m. */
export function roastChicken(b: ModelBuilderApi): void {
  b.mat(GLAZE, '#b8651c'); lump(b, 0.21, 0.1, 0.16, { rough: 0.05, seg: 12, rings: 5 });
  for (const s of [-1, 1]) { b.mat(GLAZE, '#a4540f'); b.at({ x: -0.07, y: 0.028, z: s * 0.052, ry: s * 0.35 }, () => { lump(b, 0.12, 0.055, 0.055, { rough: 0.04, seg: 9, rings: 4 }); b.mat(DRY, '#f0e2c4').box(0.035, 0.012, 0.012, { x: -0.07, y: 0.018 }); }); }
}

/** Kokoreç grill: long spits turning in front of coals behind glass. Node `kokorec.spin` turns about x. */
export function kokorecStand(b: ModelBuilderApi): void {
  const w = 1.3, d = 0.7, h = 0.9;
  cart(b, { w, d, h, color: '#20242a', trim: '#d8a02a', text: 'KOKOREÇ', wheels: 'small', roof: 2.05 });
  if (b.lod === 2) return;
  b.anchor('steam', [0, h + 0.35, 0]);
  b.at(0, h, 0, () => {
    b.mat('steel').box(w - 0.1, 0.36, 0.02, { z: 0.27 }).box(w - 0.1, 0.03, 0.34, { z: 0.1, skip: 'b' });
    b.mat('led-amber', '#e2440e').box(w - 0.2, 0.07, 0.03, { y: 0.06, z: 0.245 }).box(w - 0.2, 0.07, 0.03, { y: 0.2, z: 0.245 });
    b.mat('glass', '#d8e6e8').box(w - 0.08, 0.34, 0.008, { z: -0.29 });
  });
  b.node('kokorec.spin', [0, h + 0.17, 0.12], () => {
    b.at({ x: w / 2 - 0.08, rz: Math.PI / 2 }, () => { b.mat('steel').cylinder(0.008, w - 0.16, { segments: 6 }); b.mat(GLAZE, '#9a5a22').lathe([[0, 0.12], [0.05, 0.14], [0.058, 0.3], [0.053, 0.5], [0.06, 0.7], [0.05, w - 0.32], [0, w - 0.3]], { segments: 14, caps: false }); if (b.detail) for (const c of ['#c98a3c', '#6a3410']) { b.mat(GLAZE, c); flakes(b, 70, 0.05, () => { const f = b.random(0, TAU); return [0.058 * Math.cos(f), b.random(0.15, w - 0.34), 0.058 * Math.sin(f), Math.cos(f), 0, Math.sin(f)]; }, { slim: 0.25, tilt: 0.1 }); } });
  });
  if (b.detail) b.at({ x: -0.35, y: h, z: -0.12 }, () => { b.mat('wood-light').box(0.34, 0.03, 0.22, { bevel: 0.004 }); b.at({ y: 0.03, ry: 0.15 }, () => sandwich(b, 'kokorec')); });
  bulb(b, 0, 1.82, -0.1, { drop: 0.3 });
}

/** Döner on its spit in front of glowing burners, with the drip pan. Node `doner.spin` turns about y. Stands on y = 0, 1 m high. */
export function donerSpit(b: ModelBuilderApi, o: { h?: number; r?: number } = {}): void {
  const { h = 0.62, r = 0.17 } = o;
  if (far(b, 0.42, h + 0.3, 0.45, '#8a4a24')) return;
  b.mat('steel').box(0.5, 0.03, 0.5, { bevel: 0.006 }).box(0.42, h + 0.16, 0.05, { y: 0.03, z: 0.225 }).box(0.42, 0.03, 0.3, { y: h + 0.19, z: 0.1 });
  for (let i = 0; i < 4; i++) for (const x of [-0.095, 0.095]) { b.mat('led-amber', '#ff4a12').box(0.165, h * 0.2, 0.012, { x, y: 0.09 + i * h * 0.24, z: 0.195 }); if (b.detail) { b.mat('iron-black'); for (let k = 0; k < 4; k++) b.box(0.165, 0.004, 0.006, { x, y: 0.1 + i * h * 0.24 + k * h * 0.05, z: 0.186, skip: 'k' }); } }
  b.mat(GLAZE, '#6a3210').cylinder(r * 1.05, 0.006, { y: 0.03, z: -0.03, segments: 20 });
  b.light([0, h * 0.5, -0.05], { color: '#ff8a4a', intensity: 16, range: 3, when: 'always' });
  b.node('doner.spin', [0, 0.035, -0.03], () => donerCone(b, h, r));
  if (b.detail) b.at({ x: -0.16, y: 0.036, z: -0.2, ry: 0.5 }, () => { b.mat('chrome').extrude([[-0.02, 0], [0.012, 0], [0.018, -0.3], [-0.004, -0.33]], 0.002); b.mat('wood-dark').box(0.026, 0.018, 0.12, { z: 0.06, y: -0.006 }); });
}

/** Pole with bags of cotton candy, carried through parks and along the shore. */
export function cottonCandyPole(b: ModelBuilderApi): void {
  b.collideCylinder(0.12, 2);
  if (far(b, 0.7, 1.2, 0.7, '#f2a0c4', { y: 0.9 })) return;
  b.mat('wood-light').cylinder(0.018, 2.1, { segments: 6 }); b.mat('iron-black').cylinder(0.16, 0.03, { segments: 12 });
  const n = b.detail ? 18 : 9;
  for (let i = 0; i < n; i++) b.at({ y: 1.05 + (i / n) * 0.95, ry: i * 2.4 }, () => b.at({ z: -0.17, rx: 0.2 }, () => { b.mat(DRY, pick(['#f7a6cb', '#f9c4dc', '#a9d4f2', '#f7a6cb', '#fff0a8'], i)); ball(b, 0.105, { squash: 1.25, seg: 9, rings: 5 }); b.mat('wood-light').cylinder(0.003, 0.14, { y: -0.24, segments: 3 }); }));
}

/** Tray of coloured macun paste on a tripod, with a bundle of sticks. */
export function macunStand(b: ModelBuilderApi): void {
  b.collideCylinder(0.25, 0.85);
  if (far(b, 0.5, 0.85, 0.5, '#d8a03a')) return;
  b.mat('wood-dark'); b.ring(3, 0, () => b.tube([[0, 0.82, 0.05], [0, 0, -0.3]], 0.016, { segments: 5 }));
  b.at(0, 0.82, 0, () => {
    b.mat('brass').lathe([[0, 0], [0.24, 0], [0.25, 0.07], [0.242, 0.07], [0.23, 0.01], [0, 0.01]], { segments: 24, caps: false });
    for (const [i, c] of ['#d81f2c', '#f2b81c', '#3a9a3c', '#e8761c', '#7a2a8a'].entries()) { b.mat(GLAZE, c); b.cylinder(0.226, 0.04, { y: 0.01, start: (i * TAU) / 5 + 0.04, sweep: TAU / 5 - 0.08, segments: 24 }); }
    b.mat('brass').cylinder(0.045, 0.06, { y: 0.01, segments: 12 });
    b.mat('wood-light'); for (let i = 0; i < (b.detail ? 9 : 2); i++) { const f = i * 2.4; b.tube([[0.012 * Math.cos(f), 0.06, 0.012 * Math.sin(f)], [0.05 * Math.cos(f), 0.24, 0.05 * Math.sin(f)]], 0.0035, { segments: 4 }); }
  });
}

/** Large copper jug of hot salep with cups, for winter evenings on the ferry pier. Anchor `steam`. */
export function salepUrn(b: ModelBuilderApi): void {
  b.collideCylinder(0.2, 1.1);
  b.anchor('steam', [0, 1.28, 0]);
  if (far(b, 0.4, 1.2, 0.4, '#b9703c')) return;
  b.mat('wood-dark').box(0.5, 0.04, 0.5, { y: 0.5 }); posts(b, 0.46, 0.46, 0.5, 0.045);
  b.mat('brass', '#c47a44').lathe([[0, 0.54], [0.15, 0.54], [0.19, 0.62], [0.19, 0.74], [0.12, 0.92], [0.075, 1.02], [0.085, 1.1], [0.09, 1.11], [0.05, 1.15], [0.02, 1.2], [0, 1.21]], { segments: 22, caps: false });
  b.tube([[0.1, 0.96, 0], [0.24, 0.98, 0], [0.25, 0.74, 0], [0.185, 0.68, 0]], 0.012, { segments: 6, elbow: 0.05 }).tube([[0, 0.66, -0.17], [0, 0.68, -0.26], [0, 0.64, -0.27]], 0.011, { segments: 6, elbow: 0.012 });
  if (b.detail) for (let i = 0; i < 4; i++) b.at({ x: -0.18, y: 0.54, z: -0.17 + i * 0.09 }, () => { b.mat(GLAZE, '#fbf9f2').cylinder(0.026, 0.075, { top: 0.035, segments: 10 }).mat(DRY, i ? '#f6e8cc' : '#a8622c').cylinder(0.032, 0.001, { y: 0.0752, segments: 10 }); });
}

/** Bunch of balloons at the hand of a seller: strings meet at (0, 1.1, 0). */
export function balloonBunch(b: ModelBuilderApi, n = 14): void {
  const colors = ['#e21f2c', '#f7c21c', '#1f7fd8', '#2fa84a', '#f25aa0', '#f27a1c', '#8a3fc0'];
  const list: Vec3[] = Array.from({ length: b.lod === 2 ? 5 : n }, (_, i) => { const f = i * 2.4, q = 0.42 * Math.sqrt((i + 0.5) / n); return [q * Math.cos(f), 2.25 + 0.42 * (1 - (q / 0.42) ** 2) + b.random(-0.06, 0.06), q * Math.sin(f)]; });
  list.forEach(([x, y, z], i) => {
    b.mat(GLAZE, pick(colors, i)); ball(b, 0.14, { x, y, z, squash: 1.18, seg: b.detail ? 12 : 7, rings: b.detail ? 7 : 4 });
    if (b.detail) { b.cone(0.014, 0.022, { x, y: y - 0.182, z, segments: 5 }); b.mat('white').tube([[0, 1.1, 0], [x * 0.7, y - 0.6, z * 0.7], [x, y - 0.17, z]], 0.0016, { segments: 3 }); }
  });
}

/** Three mussels and lemon on a sheet of paper. */
export function musselPlate(b: ModelBuilderApi): void {
  if (far(b, 0.2, 0.05, 0.16, '#2a2c38')) return;
  b.mat('paper', '#fbf8ee').box(0.2, 0.003, 0.15);
  for (let i = 0; i < 5; i++) mussel(b, { x: ((i % 3) - 1) * 0.06, y: 0.003, z: i < 3 ? 0.03 : -0.03, ry: 0.2 * i });
  b.at({ y: 0.003 }, () => lemonWedge(b, { x: 0.055, z: -0.04 }));
}

/** Corn boiled in a cauldron, for carts of the shore. */
export function cornPot(b: ModelBuilderApi): void {
  b.collideCylinder(0.3, 0.9);
  b.anchor('steam', [0, 1.05, 0]);
  if (far(b, 0.6, 0.95, 0.6, '#c9ccd0')) return;
  b.mat('metal-painted', '#a8191b').cylinder(0.27, 0.5, { segments: 18 });
  b.mat('steel').lathe([[0.3, 0.5], [0.32, 0.88], [0.335, 0.89], [0.3, 0.88], [0.29, 0.8], [0, 0.8]], { segments: 22, caps: false });
  b.mat(GLAZE, '#c9b45a').cylinder(0.295, 0.002, { y: 0.82, segments: 18 });
  for (let i = 0; i < (b.detail ? 9 : 4); i++) b.at({ x: ((i % 3) - 1) * 0.06, y: 0.815 + Math.floor(i / 3) * 0.03, z: ((i % 3) - 1) * 0.12, ry: Math.floor(i / 3) * 1 + b.random(-0.2, 0.2) }, () => roughCorn(b, 0.24, 0));
  if (b.detail) b.at({ x: 0.1, y: 0.93, z: -0.1, ry: 0.7 }, () => corn(b, 0.2, { husk: true }));
}

const CART = { breaksAt: 6, mass: 160, tags: ['market', 'cart', 'food', 'light'] } as const;
/** Customer in front and seller behind. */
const people = (d: number): PropDef['spots'] => [{ position: [0, 0, -d / 2 - 0.55], yaw: Math.PI, pose: 'idle', kind: 'counter' }, { position: [0, 0, d / 2 + 0.45], yaw: 0, pose: 'sell', kind: 'seller' }];

/** Carts and stands of street sellers, by id. */
export const CARTS: PropSet = {
  'simit-cart': { about: 'red simit cart with glass box, simits on shelves and sticks; 1.15 m wide', build: (b) => simitCart(b), spots: people(0.6), ...CART },
  'chestnut-cart': { about: 'roasted chestnuts over coals; anchor steam', build: (b) => chestnutCart(b, { sells: 'chestnuts' }), spots: people(0.66), ...CART },
  'corn-cart': { about: 'grilled corn over coals; anchor steam', build: (b) => chestnutCart(b, { sells: 'corn', color: '#c9861a' }), spots: people(0.66), ...CART },
  'chestnut-corn-cart': { about: 'corn on the grill and chestnuts on the plate; anchor steam', build: (b) => chestnutCart(b), spots: people(0.66), ...CART },
  'corn-pot': { about: 'cauldron of boiled corn; anchor steam', build: (b) => cornPot(b), mass: 40, breaksAt: 5, tags: ['market', 'food'] },
  'mussel-stand': { about: 'stuffed mussels and lemons on a round tray with folding legs', build: (b) => musselStand(b), spots: people(0.85), mass: 14, breaksAt: 2, tags: ['market', 'food'] },
  'pickle-stand': { about: 'pickle jars and pickle juice in glasses, 1.5 m', build: (b) => pickleStand(b), spots: people(0.7), ...CART },
  'pickle-jar': { about: 'large glass jar of pickles, five kinds', build: (b, { seed }) => { if (!far(b, 0.24, 0.38, 0.24, '#a8b04a')) pickleJar(b, { kind: seed }); }, mass: 12, breaksAt: 2, tags: ['table', 'food'] },
  'ice-cream-stand': { about: 'Maraş ice cream counter of copper with bells and paddle, 1.6 m', build: (b) => iceCreamStand(b), spots: people(0.75), ...CART, mass: 300 },
  'juice-stand': { about: 'orange and pomegranate juice with two lever presses, 1.7 m', build: (b) => juiceStand(b), spots: people(0.72), ...CART, mass: 220 },
  'juice-press': { about: 'lever press with a glass of pomegranate juice', build: (b) => { if (!far(b, 0.2, 0.55, 0.26, '#b9bcc0')) juicePress(b); }, mass: 9, tags: ['table'] },
  'fish-sandwich-stall': { about: 'fish on the grill, bread and salad, 1.9 m; anchor steam', build: (b) => fishSandwichStall(b), spots: people(0.8), ...CART, mass: 260 },
  'rice-cart': { about: 'chickpea rice and roast chicken behind glass, 1.2 m', build: (b) => riceCart(b), spots: people(0.62), ...CART },
  'kokorec-stand': { about: 'kokoreç spit in front of coals; node kokorec.spin; anchor steam', build: (b) => kokorecStand(b), spots: people(0.7), ...CART },
  'doner-spit': { about: 'döner on a vertical spit with glowing burners, for counters; node doner.spin', build: (b) => donerSpit(b), mass: 60, tags: ['shop', 'food', 'light'] },
  'cotton-candy-pole': { about: 'pole with cotton candy in pink, blue and yellow, 2.1 m', build: (b) => cottonCandyPole(b), mass: 6, breaksAt: 2, tags: ['market', 'food'] },
  'macun-stand': { about: 'coloured macun paste on a tripod', build: (b) => macunStand(b), mass: 9, breaksAt: 2, tags: ['market', 'food', 'historic'] },
  'salep-urn': { about: 'copper jug of hot salep on a stand with cups; anchor steam', build: (b) => salepUrn(b), mass: 18, breaksAt: 3, tags: ['market', 'food', 'historic'] },
  'balloon-bunch': { about: 'fourteen balloons on strings, 1.1 to 2.9 m above the ground', build: (b) => balloonBunch(b), mass: 0.5, tags: ['market', 'park'] },
  'mussel-paper': { about: 'five stuffed mussels with lemon on paper', build: (b) => musselPlate(b), mass: 0.3, tags: ['table', 'food'] },
};
