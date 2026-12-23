/** Restaurants, tea houses and street cafes: tables, bar, coffee machine, grill, döner, pide oven. */
import type { PropSet } from '../types.ts';
import { bottle, goodsRow, loaf, teaGlass } from './goods.ts';
import { plate } from './kitchenware.ts';
import { type B, behind, board, circle, dice, fronts, legs, moving, panel, pick, plain, rod, seat, shell, stand, turned } from './parts.ts';

/** Restaurant table under a white cloth, laid for `seats` people: plates, cutlery, glasses, bread, flowers. */
export function laidTable(b: B, o: { w?: number; d?: number; cloth?: string; over?: string; seats?: 2 | 4 } = {}): void {
  const { seats = 4, w = seats === 2 ? 0.75 : 1.3, d = 0.8, cloth = '#f6f3ea', over = '#8f2f33' } = o, h = 0.75;
  b.collideBox(w, h, d);
  if (plain(b, ['fabric', cloth, w, 0.35, d, 0, h - 0.35], ['wood-dark', undefined, 0.1, h - 0.3, 0.1])) return;
  b.mat('wood-dark');
  legs(b, w - 0.1, d - 0.1, h - 0.03, 0.055);
  b.mat('fabric', cloth).at({ y: h - 0.32 }, (c) => c.box(w + 0.08, 0.32, d + 0.08, { taper: [(w + 0.01) / (w + 0.08), (d + 0.01) / (d + 0.08)], skip: 'b' }));
  // Coloured top cloth, laid cornerwise as folk do.
  b.mat('fabric', over).at({ y: h }, (c) => c.box(w - 0.06, 0.003, d + 0.014, { skip: 'b' })).box(w - 0.06, 0.14, 0.004, { y: h - 0.138, z: -d / 2 - 0.022 }).box(w - 0.06, 0.14, 0.004, { y: h - 0.138, z: d / 2 + 0.022 });
  const y = h + 0.003, xs = seats === 2 ? [0] : [-w / 4, w / 4];
  for (const x of xs) for (const s of [-1, 1]) b.at({ x, z: s * (d / 2 - 0.17), ry: s > 0 ? Math.PI : 0 }, (c) => {
    plate(c, 0, y, 0, 0.13);
    plate(c, 0, y + 0.008, 0, 0.09);
    c.mat('chrome').box(0.014, 0.004, 0.19, { x: 0.155, y }).box(0.012, 0.004, 0.19, { x: -0.155, y }).mat('fabric', over).cone(0.032, 0.09, { y: y + 0.015, segments: 7 });
    c.mat('glass', '#e3edef').cylinder(0.026, 0.1, { x: -0.13, y, z: 0.13, top: 0.031, segments: 10, caps: false });
    turned(c.mat('glass', '#e3edef'), [[0.028, 0], [0.004, 0.008], [0.004, 0.07], [0.032, 0.11], [0.028, 0.16]], -0.06, y, 0.15, 10);
  });
  b.mat('wood-light').box(0.22, 0.05, 0.13, { y, taper: 1.12, bevel: 0.008 });
  for (let i = 0; i < 5; i++) b.at({ x: -0.07 + i * 0.034, y: y + 0.035, rz: 0.25 }, (c) => c.mat('food', '#e8c88a').box(0.016, 0.07, 0.09, { bevel: 0.006 }).tint('#b8763a').box(0.018, 0.012, 0.092, { y: 0.062, bevel: 0.004 }));
  if (seats === 2) return;
  bottle(b, 0.036, 0.26, 0.17, y, 0.03, '#cfe3e6', '#2f6fb0', '#dceaf4');
  b.mat('white').cylinder(0.015, 0.06, { x: -0.16, y, z: 0.02, segments: 8 }).cylinder(0.015, 0.06, { x: -0.16, y, z: -0.03, segments: 8 }).mat('metal-painted', '#b2b7ba').sphere(0.013, { x: -0.16, y: y + 0.055, z: 0.02, segments: 6 }).mat('black').sphere(0.013, { x: -0.16, y: y + 0.055, z: -0.03, segments: 6 });
}

/** Meyhane table: chequered cloth, small plates of meze, rakı glasses, ice bucket, melon and white cheese. */
export function mezeTable(b: B, o: { w?: number } = {}): void {
  const { w = 1.2 } = o, d = 0.8, h = 0.75;
  b.collideBox(w, h, d);
  if (plain(b, ['fabric', '#f4f1ea', w, 0.3, d, 0, h - 0.3], ['wood-dark', undefined, 0.1, h - 0.3, 0.1])) return;
  b.mat('wood-dark');
  legs(b, w - 0.08, d - 0.08, h - 0.02, 0.055);
  b.mat('fabric', '#f4f1ea').at({ y: h - 0.24 }, (c) => c.box(w + 0.06, 0.24, d + 0.06, { taper: [(w + 0.01) / (w + 0.06), (d + 0.01) / (d + 0.06)], skip: 'b' })).tint('#2f5f8f');
  for (let i = 0; i < 9; i++) b.box(0.03, 0.001, d, { x: -w / 2 + 0.07 + i * ((w - 0.14) / 8), y: h, skip: 'b' });
  for (let i = 0; i < 6; i++) b.box(w, 0.001, 0.03, { y: h + 0.0008, z: -d / 2 + 0.07 + i * ((d - 0.14) / 5), skip: 'b' });
  const y = h + 0.002, M = ['#c8432a', '#f4eeda', '#5f7a3a', '#d8a040', '#6a2a40', '#e8d8b0', '#8a4a2a', '#e87850'];
  for (let i = 0; i < 8; i++) { const x = -0.33 + (i % 4) * 0.22, z = i < 4 ? -0.09 : 0.09; plate(b, x, y, z, 0.082, M[i]); b.mat('plastic', i % 2 ? '#3f8a3a' : '#e8c83a').sphere(0.012, { x: x + 0.01, y: y + 0.024, z, segments: 5 }); }
  for (const x of [-0.3, 0.3]) for (const s of [-1, 1]) {
    plate(b, x, y, s * 0.28, 0.1);
    b.mat('chrome').box(0.012, 0.004, 0.17, { x: x + 0.12, y, z: s * 0.28 });
    b.mat('white', '#eef2f2').cylinder(0.021, 0.085, { x: x - 0.13, y: y + 0.004, z: s * 0.25, segments: 9 }).mat('glass', '#e3edef').cylinder(0.024, 0.13, { x: x - 0.13, y, z: s * 0.25, segments: 9, caps: false }).cylinder(0.024, 0.13, { x: x - 0.18, y, z: s * 0.3, segments: 9, caps: false });
  }
  b.mat('metal-painted', '#b2b7ba').cylinder(0.06, 0.12, { x: w / 2 - 0.1, y, top: 0.075, segments: 14, caps: false }).cylinder(0.06, 0.004, { x: w / 2 - 0.1, y, segments: 12 });
  for (let i = 0; i < 7; i++) b.mat('glass', '#e8f4f8').box(0.03, 0.03, 0.03, { x: w / 2 - 0.1 + Math.cos(i * 1.1) * 0.035, y: y + 0.095, z: Math.sin(i * 1.1) * 0.035, ry: i });
  bottle(b, 0.034, 0.27, -w / 2 + 0.08, y, 0, '#dce8ea', '#c8352b', '#f1ede0');
}

/** Small square table of a tea house with tulip glasses; `game` adds okey racks, `d` backgammon. */
export function teaTable(b: B, o: { game?: 'none' | 'okey' | 'backgammon'; color?: string } = {}): void {
  const { game = 'none', color = '#7a4a2c' } = o, w = 0.75, h = 0.73;
  b.collideBox(w, h, w);
  if (plain(b, ['wood-dark', color, w, 0.05, w, 0, h - 0.05], ['wood-dark', color, 0.1, h - 0.05, 0.1])) return;
  b.mat('wood-dark', color);
  legs(b, w - 0.05, w - 0.05, h - 0.03, 0.045);
  board(b, w, 0.03, w, 0, h - 0.03, 0, 0.007);
  b.box(w - 0.12, 0.07, w - 0.12, { y: h - 0.1 });
  if (game !== 'backgammon') b.mat('fabric', '#2f6a48').box(w - 0.09, 0.002, w - 0.09, { y: h });
  const spots = [[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]] as const;
  for (const [x, z] of game === 'none' ? spots.slice(0, 3) : spots) teaGlass(b, x * 1.12, h + 0.002, z * 1.12);
  if (game === 'okey') {
    const T = ['#c8302a', '#26282c', '#e0a02a', '#2f5fb0'];
    for (let s = 0; s < 4; s++) b.at({ ry: (s * Math.PI) / 2, y: h + 0.002 }, (c) => {
      c.at({ z: -0.2, rx: 0.3 }, () => { c.mat('wood-light', '#b88a4a').box(0.4, 0.075, 0.012).box(0.4, 0.012, 0.03, { z: -0.012 }).box(0.4, 0.01, 0.03, { y: 0.036, z: -0.008 }); for (let i = 0; i < 7; i++) for (const r of [0, 1]) if ((i * 3 + r + s) % 5) { c.mat('white', '#f4f0e0').box(0.024, 0.03, 0.008, { x: -0.15 + i * 0.044, y: 0.012 + r * 0.035, z: -0.014 }).mat('plastic', T[(i + r + s) % 4]); panel(c, 0.01, 0.012, -0.15 + i * 0.044, 0.022 + r * 0.035, -0.0185); } });
    });
    for (let i = 0; i < 6; i++) b.mat('white', '#f4f0e0').box(0.024, 0.008 * (1 + (i % 4)), 0.03, { x: -0.06 + (i % 3) * 0.05, y: h + 0.002, z: i < 3 ? -0.03 : 0.04, ry: i * 0.3 });
  } else if (game === 'backgammon') {
    b.mat('wood-dark', '#5a3420').box(0.44, 0.045, 0.5, { y: h, bevel: 0.006 }).mat('wood-light', '#d8b070').box(0.4, 0.001, 0.46, { y: h + 0.045 }).mat('wood-dark').box(0.012, 0.003, 0.46, { y: h + 0.045 });
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const x = -0.18 + i * 0.0315 + (i > 5 ? 0.014 : 0), z = s * 0.225, y = h + 0.0475; b.mat('wood-dark', i % 2 ? '#7a2a1c' : '#26201c').tri(...(s > 0 ? [[x - 0.013, y, z], [x + 0.013, y, z], [x, y, z - 0.17]] : [[x + 0.013, y, z], [x - 0.013, y, z], [x, y, z + 0.17]]) as [[number, number, number], [number, number, number], [number, number, number]]); }
    for (const [i, s, n, t] of [[0, 1, 5, 0], [4, 1, 3, 1], [6, 1, 5, 1], [11, 1, 2, 0], [0, -1, 5, 1], [4, -1, 3, 0], [6, -1, 5, 0], [11, -1, 2, 1]] as const) for (let k = 0; k < n; k++) b.mat('plastic', t ? '#f0e6d0' : '#2a2422').cylinder(0.014, 0.008, { x: -0.18 + i * 0.0315 + (i > 5 ? 0.014 : 0), y: h + 0.0475, z: s * (0.208 - k * 0.029), segments: 9 });
    b.mat('white').box(0.012, 0.012, 0.012, { x: 0.05, y: h + 0.0475, z: 0.01, ry: 0.4 }).box(0.012, 0.012, 0.012, { x: 0.075, y: h + 0.0475, z: -0.015, ry: 1 });
  } else b.mat('white').cylinder(0.028, 0.035, { y: h + 0.002, z: 0.03, top: 0.036, segments: 10 }).mat('metal-painted', '#8d9397').cylinder(0.055, 0.012, { x: -0.2, y: h + 0.002, z: 0.24, top: 0.065, segments: 12 });
}

/** Bistro table of a street cafe: round marble top on a cast foot, coffee and a small vase. */
export function bistroTable(b: B, o: { r?: number; laid?: boolean } = {}): void {
  const { r = 0.33, laid = true } = o, h = 0.74;
  b.collideCylinder(r, h);
  if (plain(b, ['marble', undefined, r * 1.8, 0.05, r * 1.8, 0, h - 0.05], ['iron-black', undefined, 0.08, h - 0.05, 0.08])) return;
  b.mat('iron-black').cylinder(0.022, h - 0.06, { y: 0.04, segments: 8 }).cone(0.07, 0.12, { y: 0.03, segments: 10 }).cylinder(0.09, 0.02, { y: h - 0.045, top: 0.13, segments: 12 });
  b.ring(3, 0, (c) => { rod(c, [[0, 0.09, 0], [0, 0.06, -0.14], [0, 0.012, -0.27]], 0.014); c.box(0.05, 0.014, 0.06, { z: -0.27, bevel: 0.004 }); });
  b.mat('marble').cylinder(r, 0.022, { y: h - 0.022, segments: 24 }).mat('brass').cylinder(r + 0.004, 0.018, { y: h - 0.022, segments: 24, caps: false });
  if (!laid) return;
  for (const s of [-1, 1]) { b.mat('white', '#f7f4ec').cylinder(0.045, 0.008, { x: s * 0.15, y: h, top: 0.07, segments: 14 }); turned(b, [[0.022, 0], [0.034, 0.02], [0.038, 0.05]], s * 0.15, h + 0.008, 0, 12); b.mat('food', '#4a2a18').cylinder(0.034, 0.002, { x: s * 0.15, y: h + 0.046, segments: 10 }).mat('white', '#f7f4ec').box(0.022, 0.022, 0.006, { x: s * 0.15 + 0.045, y: h + 0.024 }); }
  b.mat('glass', '#dfeaec').cylinder(0.02, 0.1, { y: h, z: 0.13, segments: 9 }).mat('plastic', '#4c7a3c').cylinder(0.003, 0.16, { y: h + 0.02, z: 0.13, segments: 4 }).mat('plastic', '#e8b0c0').sphere(0.024, { y: h + 0.17, z: 0.13, segments: 7 });
}

/** Cafe chair with bent back, woven seat; `rush` = low taboret of a street tea house. */
export function cafeChair(b: B, o: { color?: string; weave?: string } = {}): void {
  const { color = '#5a3622', weave = '#d8b87a' } = o;
  b.collideBox(0.42, 0.46, 0.42);
  if (plain(b, ['wood-dark', color, 0.4, 0.46, 0.4], ['wood-dark', color, 0.38, 0.42, 0.03, 0, 0.46, 0.19])) return;
  b.mat('wood-dark', color);
  for (const s of [-1, 1]) rod(b, [[s * 0.18, 0, -0.18], [s * 0.165, 0.44, -0.16]], 0.016);
  b.tube([[-0.2, 0, 0.22], [-0.18, 0.45, 0.17], [-0.17, 0.72, 0.21], [-0.11, 0.87, 0.24], [0, 0.91, 0.25], [0.11, 0.87, 0.24], [0.17, 0.72, 0.21], [0.18, 0.45, 0.17], [0.2, 0, 0.22]], 0.016, { segments: 7, elbow: 0.09 });
  b.tube([[-0.12, 0.46, 0.18], [-0.1, 0.68, 0.205], [0, 0.78, 0.225], [0.1, 0.68, 0.205], [0.12, 0.46, 0.18]], 0.011, { segments: 6, elbow: 0.09 });
  b.tube(circle(0.165, 14, 0.2), 0.009, { segments: 5, closed: true });
  b.cylinder(0.205, 0.03, { y: 0.435, segments: 20 }).mat('fabric', weave).cylinder(0.175, 0.006, { y: 0.462, segments: 18 });
}

/** Low square stool with a woven seat, as before every tea house. */
export function lowStool(b: B, o: { color?: string } = {}): void {
  const { color = '#8a5a34' } = o, h = 0.38;
  b.collideBox(0.34, h, 0.34);
  if (plain(b, ['wood-light', color, 0.34, h, 0.34])) return;
  b.mat('wood-light', color);
  legs(b, 0.33, 0.33, h, 0.036);
  for (const s of [-1, 1]) b.box(0.27, 0.022, 0.02, { y: 0.14, z: s * 0.147 }).box(0.02, 0.022, 0.27, { x: s * 0.147, y: 0.2 });
  b.mat('fabric', '#d8b87a').box(0.31, 0.03, 0.31, { y: h - 0.032, bevel: 0.01 }).tint('#b8924e').box(0.31, 0.0015, 0.012, { y: h - 0.001, ry: Math.PI / 4 }).box(0.31, 0.0015, 0.012, { y: h - 0.0005, ry: -Math.PI / 4 });
}

/** High chair for small guests, with tray. */
export function highChair(b: B): void {
  b.collideBox(0.45, 0.95, 0.5);
  if (plain(b, ['wood-light', undefined, 0.4, 0.95, 0.4])) return;
  b.mat('wood-light');
  for (const x of [-1, 1]) { rod(b, [[x * 0.23, 0, -0.24], [x * 0.17, 0.72, -0.15]], 0.016); rod(b, [[x * 0.23, 0, 0.26], [x * 0.17, 0.6, 0.16], [x * 0.17, 0.97, 0.2]], 0.016); b.box(0.02, 0.02, 0.42, { x: x * 0.205, y: 0.26 }); }
  b.box(0.42, 0.02, 0.02, { y: 0.26, z: -0.2 });
  board(b, 0.36, 0.022, 0.34, 0, 0.52);
  board(b, 0.34, 0.05, 0.018, 0, 0.9, 0.195);
  board(b, 0.34, 0.05, 0.018, 0, 0.76, 0.182);
  board(b, 0.46, 0.02, 0.24, 0, 0.72, -0.22, 0.008);
  b.mat('fabric', '#e2b32c').box(0.32, 0.03, 0.3, { y: 0.542, bevel: 0.01 }).mat('plastic', '#5f9fbf').cylinder(0.05, 0.03, { x: 0.05, y: 0.74, z: -0.23, top: 0.065, segments: 12 });
}

/** Bar with brass rail and marble top; bottles and taps on it. The barman stands at +Z. */
export function barCounter(b: B, o: { w?: number; color?: string } = {}): void {
  const { w = 2.4, color = '#4a2c1e' } = o, h = 1.1, d = 0.6;
  b.collideBox(w, h, d);
  if (plain(b, ['wood-dark', color, w, h, d])) return;
  b.mat('wood-dark', color).box(w, h - 0.14, 0.05, { y: 0.1, z: -d / 2 + 0.12 }).box(w, 0.1, d - 0.2, { z: 0.05 }).box(w - 0.02, 0.03, d - 0.14, { y: 0.5, z: 0.06 });
  for (const s of [-1, 1]) b.box(0.05, h - 0.04, d - 0.1, { x: s * (w / 2 - 0.025), z: 0.04 });
  for (let i = 0, n = Math.round(w / 0.5); i < n; i++) b.box(w / n - 0.08, h - 0.34, 0.016, { x: -w / 2 + (i + 0.5) * (w / n), y: 0.2, z: -d / 2 + 0.09, bevel: 0.007 });
  b.mat('marble', '#4a4642').box(w + 0.06, 0.045, d + 0.04, { y: h - 0.045, bevel: 0.01 });
  b.mat('brass').at({ x: -w / 2 + 0.03, y: 0.18, z: -d / 2 - 0.02, rz: -Math.PI / 2 }, (c) => c.cylinder(0.02, w - 0.06, { segments: 8 }));
  for (let i = 0; i < 3; i++) b.box(0.02, 0.02, 0.12, { x: (i - 1) * (w / 2 - 0.15), y: 0.17, z: -d / 2 + 0.04 });
  b.at({ x: w * 0.12, y: h }, (c) => { c.mat('brass').cylinder(0.05, 0.02, { segments: 12 }).cylinder(0.03, 0.28, { segments: 12 }).box(0.36, 0.05, 0.05, { y: 0.28, bevel: 0.015 }); for (const x of [-0.12, 0, 0.12]) c.mat('brass').box(0.016, 0.05, 0.05, { x, y: 0.26, z: -0.045 }).mat('black').cylinder(0.01, 0.11, { x, y: 0.33, top: 0.016, segments: 7 }); });
  for (let i = 0; i < 6; i++) b.mat('glass', '#dfeaec').cylinder(0.03, 0.12, { x: -w / 2 + 0.2 + i * 0.075, y: h, z: 0.16, top: 0.036, segments: 10, caps: false });
  goodsRow(b, 'bottles', 0.6, 0.35, 0.1, 4, h, 0.1);
}

/** Lit back wall of a bar with rows of bottles before a mirror; back at z = +0.17. */
export function backBar(b: B, o: { w?: number; seed?: number } = {}): void {
  const { w = 2.2, seed = 0 } = o, d = 0.34, h = 2.1;
  b.collideBox(w, h, d);
  b.light([0, 1.5, -0.4], { color: '#ffc27a', intensity: 1.8, range: 3.2, when: 'always' });
  if (plain(b, ['wood-dark', undefined, w, h, d])) return;
  b.mat('wood-dark').box(w, 0.9, d, { bevel: 0.005 }).box(w + 0.05, 0.14, d + 0.03, { y: h - 0.14, bevel: 0.015 });
  fronts(b, w - 0.04, 0.8, Math.round(w / 0.5), { mat: 'wood-dark', y: 0.05, z: -d / 2 - 0.02, handle: 'knob', frame: true });
  for (const s of [-1, 1]) b.mat('wood-dark').box(0.07, h - 1, d, { x: s * (w / 2 - 0.035), y: 0.9 });
  b.mat('chrome', '#9aa4a8').box(w - 0.12, h - 1.04, 0.006, { y: 0.9, z: d / 2 - 0.02 });
  for (let i = 0; i < 3; i++) {
    const y = 0.9 + i * 0.36;
    if (i) b.mat('glass', '#dfeaec').box(w - 0.14, 0.01, d - 0.08, { y: y - 0.01 });
    b.mat('led-amber', '#ffc070').box(w - 0.16, 0.006, 0.012, { y: y + 0.003, z: d / 2 - 0.04 });
    goodsRow(b, 'bottles', w - 0.2, 0.33, 0.1, seed + i, y + 0.002, -0.08 + (i % 2) * 0.03);
  }
}

/** High bar stool with round leather seat. */
export function barStool(b: B, o: { color?: string } = {}): void {
  const { color = '#7a1f22' } = o;
  b.collideCylinder(0.19, 0.76);
  if (plain(b, ['leather', color, 0.36, 0.76, 0.36])) return;
  b.mat('metal-painted', '#c2c7ca').cylinder(0.21, 0.012, { segments: 20 }).cone(0.09, 0.05, { y: 0.012, segments: 14 }).cylinder(0.025, 0.68, { segments: 10 }).torus(0.15, 0.011, { y: 0.26, segments: 18 }).box(0.3, 0.014, 0.014, { y: 0.265 });
  b.mat('leather', color).cylinder(0.185, 0.07, { y: 0.69, segments: 20 }).dome(0.185, { y: 0.76, rise: 0.025, segments: 20 }).mat('chrome').cylinder(0.19, 0.018, { y: 0.695, segments: 20, caps: false });
}

/** Two-group espresso machine with cups warming on top; steam wand, gauge and lit buttons. */
export function espressoMachine(b: B, o: { color?: string } = {}): void {
  const { color = '#b8322a' } = o, w = 0.75, d = 0.5;
  if (plain(b, ['metal-painted', '#b2b7ba', w, 0.5, d])) return;
  b.mat('metal-painted', '#b2b7ba').box(w - 0.06, 0.1, d - 0.02, { y: 0.03, bevel: 0.01 }).box(w - 0.1, 0.25, 0.2, { y: 0.12, z: 0.13 }).box(w - 0.04, 0.14, d, { y: 0.35, bevel: 0.02 });
  b.mat('metal-painted', color);
  for (const s of [-1, 1]) b.box(0.04, 0.46, d, { x: s * (w / 2 - 0.02), y: 0.03, bevel: 0.018 });
  b.mat('black').box(w - 0.14, 0.008, 0.24, { y: 0.13, z: -0.1 });
  for (const x of [-0.24, 0.24]) for (const z of [-0.18, 0.18]) b.cylinder(0.022, 0.03, { x, z, segments: 8 });
  for (const x of [-0.15, 0.15]) { b.mat('chrome').cylinder(0.042, 0.07, { x, y: 0.29, z: -0.08, segments: 14 }).cylinder(0.036, 0.03, { x, y: 0.26, z: -0.08, segments: 12 }).mat('black').at({ x, y: 0.275, z: -0.12, rx: -Math.PI / 2 + 0.12 }, (c) => c.cylinder(0.012, 0.15, { segments: 8 })).mat('white').cylinder(0.026, 0.05, { x, y: 0.138, z: -0.08, top: 0.034, segments: 10 }); }
  b.mat('white', '#f4f4f2');
  panel(b, 0.09, 0.09, 0, 0.375, -d / 2 - 0.001);
  b.mat('led-red');
  panel(b, 0.05, 0.006, 0.01, 0.418, -d / 2 - 0.002);
  for (let i = 0; i < 3; i++) { b.mat('led-green'); panel(b, 0.016, 0.016, -0.2 + i * 0.03, 0.41, -d / 2 - 0.001); panel(b, 0.016, 0.016, 0.14 + i * 0.03, 0.41, -d / 2 - 0.001); }
  b.mat('chrome');
  for (const s of [-1, 1]) rod(b, [[s * 0.31, 0.37, -0.23], [s * 0.31, 0.33, -0.27], [s * 0.3, 0.17, -0.27]], 0.006, 5);
  for (let i = 0; i < 12; i++) b.mat('white', '#f7f4ec').cylinder(0.026, 0.05, { x: -0.27 + (i % 6) * 0.108, y: 0.49 + (i > 5 && i % 2 ? 0 : 0), z: i < 6 ? -0.09 : 0.06, top: 0.036, segments: 9 });
  b.mat('chrome').tube([[-w / 2 + 0.05, 0.53, -0.2], [w / 2 - 0.05, 0.53, -0.2]], 0.006, { segments: 5 }).box(0.01, 0.05, 0.01, { x: -w / 2 + 0.05, y: 0.485, z: -0.2 }).box(0.01, 0.05, 0.01, { x: w / 2 - 0.05, y: 0.485, z: -0.2 });
}

/** Tea stove of a tea house: copper boiler with taps, teapots above, glasses in rows; node `flame`. */
export function teaStove(b: B, o: { w?: number } = {}): void {
  const { w = 1.1 } = o, d = 0.6, h = 0.86;
  b.collideBox(w, h, d);
  if (plain(b, ['metal-painted', '#b2b7ba', w, h, d], ['metal-painted', '#b0643a', w * 0.6, 0.45, 0.35, 0, h])) return;
  b.mat('metal-painted', '#b2b7ba').box(w, h - 0.06, d, { y: 0.06, bevel: 0.006 });
  legs(b, w - 0.04, d - 0.04, 0.06, 0.05);
  fronts(b, w - 0.04, 0.6, 2, { mat: 'metal-painted', tint: '#b2b7ba', y: 0.12, z: -d / 2 - 0.02 });
  b.mat('metal-painted', '#b0643a').box(w * 0.62, 0.34, 0.36, { y: h + 0.07, z: 0.06, bevel: 0.02 }).mat('brass').box(w * 0.62 + 0.01, 0.02, 0.37, { y: h + 0.12, z: 0.06 }).box(w * 0.62 + 0.01, 0.02, 0.37, { y: h + 0.36, z: 0.06 });
  for (const s of [-1, 1]) b.cylinder(0.018, 0.07, { x: s * (w * 0.31 - 0.03), y: h, z: -0.08, segments: 8 }).cylinder(0.018, 0.07, { x: s * (w * 0.31 - 0.03), y: h, z: 0.2, segments: 8 });
  for (const x of [-0.16, 0.16]) b.mat('brass').at({ x, y: h + 0.17, z: -0.12, rx: -Math.PI / 2 }, (c) => c.cylinder(0.013, 0.08, { segments: 8 })).cylinder(0.01, 0.05, { x, y: h + 0.13, z: -0.19, segments: 7 }).mat('black').box(0.014, 0.05, 0.014, { x, y: h + 0.18, z: -0.17 });
  for (const x of [-0.17, 0.17]) { b.mat('white', '#f4f1ea'); turned(b, [[0.06, 0], [0.09, 0.05], [0.05, 0.12], [0.03, 0.13]], x, h + 0.41, 0.06, 14); b.mat('iznik').cylinder(0.092, 0.02, { x, y: h + 0.45, z: 0.06, segments: 14, caps: false }).mat('brass').sphere(0.014, { x, y: h + 0.535, z: 0.06, segments: 7 }).mat('white', '#f4f1ea').at({ x: x + 0.08, y: h + 0.44, z: 0.06, rz: -0.8 }, (c) => c.cylinder(0.016, 0.09, { top: 0.009, segments: 7 })); }
  moving(b, 'flame', [0, h + 0.004, 0.06], (c) => { for (let i = 0; i < 12; i++) c.mat('led-blue', '#4f8cff').cone(0.01, 0.045, { x: -0.22 + (i % 6) * 0.088, z: i < 6 ? -0.06 : 0.06, segments: 5, caps: false }); });
  for (let i = 0; i < 10; i++) b.mat('glass', '#e8eeee').cylinder(0.024, 0.07, { x: (i % 2 ? 1 : -1) * (w / 2 - 0.05 - Math.floor(i / 4) * 0.055), y: h, z: -0.24 + (i % 4 > 1 ? 0.06 : 0), top: 0.028, segments: 8, caps: false });
}

/** Charcoal grill under a copper hood: glowing coals as node `flame`, skewers on top. */
export function charcoalGrill(b: B, o: { w?: number; h?: number } = {}): void {
  const { w = 1.6, h = 2.6 } = o, d = 0.8, y = 0.85;
  b.collideBox(w, y, d);
  b.light([0, 1.1, -0.35], { color: '#ff8a3c', intensity: 2.6, range: 3.6, when: 'always' });
  if (plain(b, ['brick-old', undefined, w, y, d], ['metal-painted', '#a85f38', w, 0.7, d, 0, 1.6])) return;
  b.mat('brick-old').box(w, y - 0.1, d - 0.02, { y: 0 }).mat('metal-painted', '#b2b7ba').box(w + 0.04, 0.03, 0.14, { y: y - 0.02, z: -d / 2 + 0.03 }).box(w + 0.04, 0.03, 0.1, { y: y - 0.02, z: d / 2 - 0.03 });
  for (const s of [-1, 1]) b.box(0.08, 0.13, d, { x: s * (w / 2 - 0.02), y: y - 0.12 });
  b.mat('black').box(w - 0.12, 0.03, d - 0.22, { y: y - 0.1 });
  const roll = dice(4);
  moving(b, 'flame', [0, y - 0.07, 0], (c) => { for (let i = 0; i < 60; i++) c.mat(i % 3 ? 'led-amber' : 'rock', i % 3 ? pick(['#ff5a1c', '#ff7a2a', '#d83a10'], i) : '#4a4440').box(0.05, 0.03, 0.045, { x: (roll() - 0.5) * (w - 0.2), z: (roll() - 0.5) * (d - 0.3), y: roll() * 0.012, ry: roll() * 3, skip: 'b' }); });
  const n = Math.round(w / 0.1);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.12 + (i * (w - 0.24)) / (n - 1), kind = Math.floor(i / 3) % 4;
    b.mat('metal-painted', '#b2b7ba').box(0.012, 0.003, d + 0.04, { x, y: y + 0.012, z: -0.03 });
    if (kind === 3) for (let k = 0; k < 5; k++) b.mat('food', k % 2 ? '#c8302a' : '#5f8a35').sphere(0.032, { x, y: y - 0.01, z: -0.18 + k * 0.09, segments: 7 });
    else if (kind === 1) b.at({ x, y: y + 0.013, z: -0.22, rx: Math.PI / 2 }, (c) => c.mat('food', '#7a3a22').cylinder(0.02, 0.42, { segments: 7 }));
    else for (let k = 0; k < 7; k++) b.mat('food', pick(['#8a4a2a', '#a85a34', '#6a3420'], k + i)).box(0.042, 0.036, 0.044, { x, y: y - 0.006, z: -0.2 + k * 0.062, ry: (k % 3) * 0.2, bevel: 0.008 });
  }
  // Hood with rivets and chimney.
  b.mat('metal-painted', '#a85f38').at(0, 1.62, 0, (c) => c.box(w + 0.1, 0.14, d + 0.1, { skip: 'tb' }).box(w + 0.1, 0.5, d + 0.1, { y: 0.14, taper: [0.3, 0.45], skip: 'tb' })).box(w * 0.32, h - 2.25, d * 0.48, { y: 2.25 }).mat('black').at({ y: 1.7, rx: Math.PI }, (c) => c.box(w + 0.08, 0.004, d + 0.08));
  b.mat('brass').box(w + 0.12, 0.025, d + 0.12, { y: 1.61 }).box(w + 0.12, 0.02, d + 0.12, { y: 1.75 });
}

/** Döner on its vertical spit before glowing burners; the meat is the node `spit`, the burners `flame`. */
export function donerGrill(b: B, o: { meat?: string } = {}): void {
  const { meat = '#a8683a' } = o, w = 0.62, d = 0.55, h = 1.05;
  b.light([0, 0.5, -0.3], { color: '#ff8a4a', intensity: 1.8, range: 2.6, when: 'always' });
  if (plain(b, ['food', meat, 0.36, 0.8, 0.36, 0, 0.14], ['metal-painted', '#b2b7ba', w, h, 0.08, 0, 0, d / 2 - 0.04])) return;
  b.mat('metal-painted', '#b2b7ba').box(w, 0.05, d, { bevel: 0.008 }).box(w, h, 0.05, { z: d / 2 - 0.025 }).box(w, 0.04, d * 0.6, { y: h, z: d * 0.2 }).cylinder(0.24, 0.012, { y: 0.05, z: -0.06, segments: 20 });
  for (const s of [-1, 1]) b.box(0.03, h, 0.18, { x: s * (w / 2 - 0.015), z: d / 2 - 0.09 });
  moving(b, 'flame', [0, 0.16, d / 2 - 0.055], (c) => { for (let i = 0; i < 4; i++) { c.mat('led-amber', '#ff5a20').box(w - 0.1, 0.17, 0.006, { y: i * 0.205 }).mat('led-amber', '#ffb070'); for (let k = 0; k < 9; k++) c.box(0.01, 0.17, 0.003, { x: -0.22 + k * 0.055, y: i * 0.205, z: -0.005 }); } });
  moving(b, 'spit', [0, 0.06, -0.06], (c) => {
    c.mat('chrome').cylinder(0.008, 0.98, { segments: 6 }).cylinder(0.12, 0.01, { y: 0.04, segments: 14 });
    // Stacked slices: ragged rings that widen upwards.
    const p: Array<[number, number]> = [[0.02, 0.05]];
    for (let i = 0; i < 13; i++) { const k = i / 12, r = 0.105 + 0.09 * Math.sin(Math.min(1, k * 1.15) * 1.75); p.push([r - 0.006, 0.055 + i * 0.056], [r, 0.075 + i * 0.056], [r * 0.985, 0.095 + i * 0.056]); }
    p.push([0.02, 0.8]);
    c.mat('food', meat).lathe(p, { segments: 18, flat: true }).tint('#c8854a');
    for (let i = 0; i < 26; i++) { const a = i * 2.4, k = (i % 11) / 11, r = 0.107 + 0.09 * Math.sin(Math.min(1, k * 1.15) * 1.75); c.at({ ry: a }, () => c.box(0.05, 0.03, 0.006, { y: 0.08 + k * 0.66, z: -r + 0.004 })); }
    c.mat('food', '#c8302a').sphere(0.045, { y: 0.8, segments: 9 }).mat('food', '#5f8a35').at({ y: 0.89, rx: 0.2 }, () => c.cone(0.016, 0.08, { segments: 6 }));
  });
  b.mat('food', '#7a4522').cylinder(0.2, 0.012, { y: 0.06, z: -0.06, top: 0.15, segments: 14 });
  b.mat('metal-painted', '#b2b7ba').box(0.42, 0.003, 0.032, { x: 0.06, y: 0.055, z: -0.24 }).mat('wood-dark').box(0.12, 0.018, 0.026, { x: -0.21, y: 0.052, z: -0.24 });
}

/** Wood-fired pide oven: tiled dome front with arched mouth, embers inside as node `flame`, wooden peel, dough on the ledge. */
export function pideOven(b: B, o: { w?: number; h?: number; tile?: string } = {}): void {
  const { w = 2.2, h = 2.4, tile = '#b8683a' } = o, d = 1.5, f = -d / 2, y = 1.0;
  b.collideBox(w, h, d).collideBox(w * 0.8, y, 0.3, { z: f - 0.15 });
  b.light([0, 1.25, f - 0.2], { color: '#ff8a34', intensity: 3.2, range: 4.2, when: 'always' });
  if (plain(b, ['facade-mosaic', tile, w, h, d], ['black', undefined, 0.8, 0.4, 0.01, 0, y, f - 0.005])) return;
  b.mat('facade-mosaic', tile).wall(w, h, 0.25, [{ x: w / 2, y, w: 0.85, h: 0.5, shape: 'segmental' }], { z: f, glass: 'none', frame: 'none' });
  for (const s of [-1, 1]) b.box(0.05, h, d - 0.25, { x: s * (w / 2 - 0.025), z: 0.125 });
  b.box(w, 0.05, d, { y: h }).mat('brick-old').at({ y: y - 0.02, z: f - 0.012 }, (c) => { for (let i = 0; i <= 12; i++) { const a = Math.PI * (0.14 + (0.72 * i) / 12); c.at({ x: Math.cos(a) * 0.49, y: 0.12 + Math.sin(a) * 0.44, rz: a - Math.PI / 2 }, () => c.box(0.075, 0.13, 0.05, { bevel: 0.006 })); } });
  b.mat('marble', '#d8d0c0').box(w * 0.8, 0.06, 0.36, { y: y - 0.06, z: f - 0.16, bevel: 0.008 }).mat('facade-mosaic', tile).box(w * 0.74, y - 0.06, 0.28, { z: f - 0.13, skip: 'tk' });
  // Vaulted chamber behind the mouth.
  b.mat('brick-old', '#6a4030').box(1.5, 0.03, 1.1, { y: y - 0.03, z: f + 0.78 }).ao(0.5).at({ y, z: f + 0.24 }, (c) => c.mesh(Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * 0.72, Math.sin(a) * 0.6, 0, Math.cos(a) * 0.72, Math.sin(a) * 0.6, 1.05]; }).flat(), Array.from({ length: 8 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3]).flat(), { smooth: true }).box(1.5, 0.62, 0.02, { z: 1.05 })).ao(1);
  moving(b, 'flame', [0.38, y, f + 0.62], (c) => {
    for (let i = 0; i < 4; i++) c.mat('bark', '#3a2820').at({ x: 0, y: 0.03 + (i > 1 ? 0.06 : 0), z: -0.1 + i * 0.06, rz: Math.PI / 2, rx: i * 0.4 }, (k) => k.cylinder(0.032, 0.36, { y: -0.18, segments: 7 }));
    for (let i = 0; i < 9; i++) c.mat('led-amber', pick(['#ffb347', '#ff6a1e', '#ffd070'], i)).cone(0.045, 0.14 + (i % 4) * 0.06, { x: -0.14 + (i % 5) * 0.07, y: 0.05, z: -0.08 + (i % 3) * 0.08, segments: 5, caps: false });
    for (let i = 0; i < 14; i++) c.mat('led-amber', '#d8400f').box(0.04, 0.025, 0.04, { x: -0.18 + ((i * 7) % 13) * 0.03, z: -0.16 + ((i * 5) % 11) * 0.03, ry: i });
  });
  const pide = (x: number, z: number, py: number, ry: number, raw: boolean): void => void b.at({ x, y: py, z, ry }, (c) => { c.mat('food', raw ? '#efe0c0' : '#c98a45'); c.at({ s: [0.075, 0.02, 0.23] }, () => c.sphere(1, { segments: 10 })); c.mat('food', '#9a4528').at({ s: [0.045, 0.02, 0.18], y: 0.024 }, () => c.sphere(1, { segments: 8 })); });
  for (let i = 0; i < 3; i++) pide(-0.42 + i * 0.2, f + 0.55, y, 0, false);
  for (let i = 0; i < 2; i++) pide(-0.62 + i * 0.22, f - 0.17, y, 0.1, false);
  pide(0.55, f - 0.17, y, 0, true);
  b.mat('wood-light').box(0.24, 0.012, 0.45, { x: 0.3, y: y + 0.004, z: f - 0.16, bevel: 0.004 }).at({ x: 0.3, y: y + 0.008, z: f - 0.38, rx: -Math.PI / 2 }, (c) => c.cylinder(0.014, 0.75, { segments: 7 }));
  b.mat('iznik').box(w - 0.1, 0.2, 0.012, { y: h - 0.35, z: f - 0.006 }).mat('metal-painted', '#b2b7ba').box(1.05, 0.05, 0.22, { y: y + 0.72, z: f - 0.1, bevel: 0.01 });
}

/** Glass cabinet of a restaurant with steaming pans of home cooking behind; the cook stands at +Z. */
export function steamTable(b: B, o: { w?: number } = {}): void {
  const { w = 1.8 } = o, d = 0.8, h = 0.86, n = Math.round(w / 0.36);
  b.collideBox(w, 1.25, d);
  b.light([0, 1.25, 0], { color: '#ffdca0', intensity: 1.4, range: 2.4, when: 'always' });
  if (plain(b, ['metal-painted', '#b2b7ba', w, h, d], ['glass', undefined, w, 0.4, 0.3, 0, h, -0.2])) return;
  b.mat('metal-painted', '#b2b7ba').box(w, h - 0.08, d, { y: 0.08, bevel: 0.005 }).mat('black').box(w - 0.05, 0.08, d - 0.08);
  const F = [['#b8431f', '#e8c060'], ['#5f7a3a', '#c8432a'], ['#e8d8b0', '#d8c090'], ['#8a4a24', '#d89a4a'], ['#d8a03a', '#e8b850'], ['#7a2a1a', '#5f8a35']] as const;
  for (let i = 0; i < n; i++) for (const r of [0, 1]) {
    const x = -w / 2 + (i + 0.5) * (w / n), z = -0.14 + r * 0.31, [sauce, bits] = F[(i * 2 + r) % F.length]!;
    b.mat('chrome').box(w / n - 0.03, 0.02, 0.29, { x, y: h, z, bevel: 0.004 }).mat('food', sauce).box(w / n - 0.06, 0.005, 0.26, { x, y: h + 0.018, z });
    for (let k = 0; k < 12; k++) b.mat('food', k % 3 ? bits : sauce).sphere(0.024, { x: x + ((k % 4) - 1.5) * (w / n - 0.1) / 4, y: h + 0.008, z: z - 0.08 + Math.floor(k / 4) * 0.08, segments: 6 });
  }
  b.mat('glass', '#dfeaec').at({ y: h, z: -d / 2 + 0.02, rx: 0.3 }, (c) => c.box(w, 0.36, 0.006)).box(w, 0.008, 0.34, { y: h + 0.35, z: -d / 2 + 0.3 }).mat('metal-painted', '#b2b7ba').box(w, 0.02, 0.05, { y: h + 0.34, z: -d / 2 + 0.47 });
  for (const s of [-1, 1]) b.box(0.02, 0.35, 0.02, { x: s * (w / 2 - 0.01), y: h, z: -d / 2 + 0.47 });
  b.mat('led-amber', '#ffd890').box(w - 0.1, 0.014, 0.03, { y: h + 0.326, z: -d / 2 + 0.47 });
}

/** Black board on an easel with the dishes of the day in chalk. */
export function menuBoard(b: B, o: { lines?: readonly string[] } = {}): void {
  const { lines = ['BUGÜN', 'MERCİMEK', 'KARNIYARIK', 'PİLAV', 'SÜTLAÇ'] } = o;
  b.collideBox(0.6, 1.2, 0.4);
  if (plain(b, ['wood-dark', undefined, 0.62, 1.15, 0.06])) return;
  b.mat('wood-dark');
  for (const s of [-1, 1]) rod(b, [[s * 0.28, 0, -0.18], [s * 0.24, 1.2, 0.02]], 0.016);
  rod(b, [[0, 0, 0.3], [0, 1.18, 0.03]], 0.014);
  b.at({ y: 0.32, z: -0.13, rx: 0.165 }, (c) => {
    c.box(0.62, 0.86, 0.02, { bevel: 0.005 }).mat('black').box(0.56, 0.8, 0.004, { y: 0.03, z: -0.011 });
    lines.forEach((line, i) => c.mat('white', pick(['#f0c860', '#f4f4f0', '#f4f4f0', '#a8d8a0', '#f0b0b8'], i)).text(line, i ? 0.06 : 0.085, { y: 0.68 - i * 0.135, z: -0.013, depth: 0.0015, weight: 0.12 }));
  });
}

/** Water dispenser with blue bottle. */
export function waterDispenser(b: B): void {
  b.collideBox(0.32, 1.35, 0.34);
  if (plain(b, ['white', undefined, 0.31, 0.95, 0.32], ['glass', '#6fb0e0', 0.26, 0.38, 0.26, 0, 0.95])) return;
  b.mat('white').box(0.31, 0.62, 0.32, { bevel: 0.012 }).box(0.31, 0.32, 0.18, { y: 0.62, z: 0.07 }).box(0.31, 0.12, 0.32, { y: 0.84, bevel: 0.012 }).mat('plastic', '#8d9397').box(0.24, 0.02, 0.12, { y: 0.63, z: -0.08 });
  for (const [x, t] of [[-0.05, '#d8302a'], [0.05, '#2f6fb0']] as const) b.mat('plastic', t).box(0.025, 0.05, 0.035, { x, y: 0.8, z: -0.09, bevel: 0.005 });
  b.mat('glass', '#5fa8e0');
  turned(b, [[0.05, 0], [0.12, 0.06], [0.135, 0.09], [0.13, 0.2], [0.135, 0.38], [0.11, 0.41], [0, 0.42]], 0, 0.95, 0, 18);
  b.mat('plastic', '#f4f4f2').cylinder(0.035, 0.24, { x: 0.18, y: 0.6, z: -0.02, segments: 10 });
}

/** Tray stand and cutlery box of a self-service restaurant. */
export function trayStation(b: B): void {
  b.collideBox(1, 0.9, 0.5);
  if (plain(b, ['wood-dark', undefined, 1, 0.9, 0.5])) return;
  b.mat('wood-dark').at({ y: 0.02 }, (c) => { shell(c, 1, 0.86, 0.5, 0.025); }).box(0.95, 0.02, 0.46, { y: 0.45 });
  for (let i = 0; i < 12; i++) b.mat('plastic', i % 2 ? '#8a4a2a' : '#7a4024').box(0.46, 0.012, 0.36, { x: -0.22, y: 0.88 + i * 0.014, bevel: 0.004 });
  for (let i = 0; i < 4; i++) { const x = 0.11 + i * 0.105; b.mat('plastic', '#e8e4d8').box(0.095, 0.12, 0.3, { x, y: 0.88, skip: 't' }).mat('chrome'); for (let k = 0; k < 6; k++) b.box(0.01, 0.11, 0.012, { x: x - 0.03 + (k % 3) * 0.028, y: 0.94, z: -0.08 + Math.floor(k / 3) * 0.12 }); }
  for (let i = 0; i < 3; i++) for (let k = 0; k < 7; k++) b.mat('white', '#f7f4ec').cylinder(0.08, 0.012, { x: -0.3 + i * 0.3, y: 0.47 + k * 0.014, z: -0.05, top: 0.115, segments: 14 });
  loaf(b, 0.2, 0.32, 0.05, -0.08, 0.3);
}

const FOUR = [seat(-0.3, 0.46, -0.72, Math.PI, 'sit-eat'), seat(0.3, 0.46, -0.72, Math.PI, 'sit-eat'), seat(-0.3, 0.46, 0.72, 0, 'sit-eat'), seat(0.3, 0.46, 0.72, 0, 'sit-eat')].map((s) => ({ ...s, kind: 'place' }));

export const CAFE: PropSet = {
  'table-laid': { about: 'restaurant table 1.3 x 0.8 m laid for four; spots of kind place show where chairs go', build: (b, { seed }) => laidTable(b, { over: pick(['#8f2f33', '#2f5f5a', '#b88a3a'], seed) }), spots: FOUR, tags: ['restaurant', 'table'] },
  'table-laid-two': { about: 'restaurant table 0.75 x 0.8 m laid for two', build: (b, { seed }) => laidTable(b, { seats: 2, over: pick(['#8f2f33', '#2f5f5a', '#b88a3a'], seed) }), tags: ['restaurant', 'table'] },
  'table-meze': { about: 'meyhane table 1.2 x 0.8 m with eight meze, glasses and ice', build: (b) => mezeTable(b), spots: FOUR, tags: ['restaurant', 'meyhane', 'table', 'food'] },
  'tea-table': { about: 'tea house table 0.75 m with three teas', build: (b) => teaTable(b), tags: ['cafe', 'table', 'tea'] },
  'tea-table-okey': { about: 'tea house table with a game of okey', build: (b) => teaTable(b, { game: 'okey' }), tags: ['cafe', 'table', 'tea', 'game'] },
  'tea-table-backgammon': { about: 'tea house table with backgammon', build: (b) => teaTable(b, { game: 'backgammon' }), tags: ['cafe', 'table', 'tea', 'game'] },
  'bistro-table': { about: 'round marble cafe table with two coffees', build: (b) => bistroTable(b), breaksAt: 3, mass: 18, tags: ['cafe', 'street', 'table'] },
  'cafe-chair': { about: 'bent wood cafe chair', build: (b, { seed }) => cafeChair(b, { color: pick(['#5a3622', '#26282c', '#8a5a34'], seed) }), spots: [seat(0, 0.47, 0, 0, 'sit-tea')], breaksAt: 2, mass: 5, tags: ['cafe', 'restaurant', 'street', 'seat'] },
  'low-stool': { about: 'low stool with woven seat for street tea houses', build: (b, { seed }) => lowStool(b, { color: pick(['#8a5a34', '#2f6a8a', '#a33a2a'], seed) }), spots: [seat(0, 0.38, 0, 0, 'sit-tea')], breaksAt: 1, mass: 3, tags: ['cafe', 'street', 'seat'] },
  'high-chair': { about: 'high chair for small guests', build: (b) => highChair(b), breaksAt: 1, mass: 6, tags: ['restaurant', 'children', 'seat'] },
  'bar-counter': { about: 'bar 2.4 m with foot rail, taps and bottles; the barman stands at +Z', build: (b) => barCounter(b), spots: [stand('counter', -0.6, 'drink', -0.5), stand('counter', -0.6, 'drink', 0.5), behind(0.65)], tags: ['bar', 'counter'] },
  'back-bar': { about: 'lit bottle wall 2.2 x 2.1 m', build: (b, { seed }) => backBar(b, { seed }), tags: ['bar', 'light', 'storage'] },
  'bar-stool': { about: 'chrome bar stool 0.77 m', build: (b, { seed }) => barStool(b, { color: pick(['#7a1f22', '#26282c', '#8a6a3a'], seed) }), spots: [seat(0, 0.78, 0)], tags: ['bar', 'seat'] },
  'espresso-machine': { about: 'two-group espresso machine 0.75 m for a counter', build: (b, { seed }) => espressoMachine(b, { color: pick(['#b8322a', '#26282c', '#e8e2d2'], seed) }), tags: ['cafe', 'small'] },
  'tea-stove': { about: 'tea stove 1.1 m: copper boiler, teapots, glasses, node flame', build: (b) => teaStove(b), spots: [stand('stove', -0.65, 'cook')], tags: ['cafe', 'tea', 'fire'] },
  'charcoal-grill': { about: 'charcoal grill 1.6 m with copper hood and skewers, glowing node flame', build: (b) => charcoalGrill(b), spots: [stand('stove', -0.7, 'cook')], tags: ['restaurant', 'fire', 'light', 'food'] },
  'doner-grill': { about: 'döner spit 1.1 m for a counter: node spit turns about y, node flame', build: (b, { seed }) => donerGrill(b, { meat: pick(['#a8683a', '#c89050'], seed) }), tags: ['restaurant', 'fire', 'light', 'food'] },
  'pide-oven': { about: 'wood-fired oven 2.2 x 2.4 m with fire inside, node flame', build: (b, { seed }) => pideOven(b, { tile: pick(['#b8683a', '#3f6a7a', '#e8e0d0'], seed) }), spots: [stand('oven', -1.45, 'cook')], tags: ['restaurant', 'bakery', 'fire', 'light', 'food'] },
  'steam-table': { about: 'steam table 1.8 m with pans of home cooking; the cook stands at +Z', build: (b) => steamTable(b), spots: [stand('counter', -0.7), behind(0.7)], tags: ['restaurant', 'counter', 'light', 'food'] },
  'menu-board': { about: 'chalk board on an easel with the dishes of the day', build: (b) => menuBoard(b), breaksAt: 1, mass: 6, tags: ['restaurant', 'cafe', 'street'] },
  'water-dispenser': { about: 'water dispenser with blue bottle', build: (b) => waterDispenser(b), spots: [stand('water', -0.5, 'drink')], tags: ['office', 'restaurant', 'hospital'] },
  'tray-station': { about: 'trays, cutlery and plates of a self-service restaurant, 1 m', build: (b) => trayStation(b), spots: [stand('counter', -0.6, 'pickup')], tags: ['restaurant', 'ferry'] },
};
