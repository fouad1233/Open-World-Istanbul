/** Inside of mosques and hamams: carpet with prayer rows, minbar, rings of lamps, marble slab and basins. */
import type { Vec2 } from '@contracts';
import type { PropSet } from '../types.ts';
import { type B, board, circle, flat, moving, pick, plain, rod, seat, shell, type Spot, stand, turned } from './parts.ts';

/** Mosque carpet w x d with prayer places in rows; they look to -Z, the direction of prayer. */
export function mosqueCarpet(b: B, o: { w?: number; d?: number; color?: string; accent?: string } = {}): void {
  const { w = 3.6, d = 3.6, color = '#8a1f26', accent = '#d8b060' } = o, nx = Math.max(1, Math.round(w / 0.6)), nz = Math.max(1, Math.round(d / 1.2)), cw = w / nx, cd = d / nz;
  if (plain(b, ['carpet', color, w, 0.012, d])) return;
  b.mat('carpet', color).box(w, 0.012, d, { skip: 'b' });
  const y = 0.0126, niche = (k: number): Vec2[] => { const hw = cw / 2 - 0.05 - k; return [[-hw, cd / 2 - 0.12 - k], [hw, cd / 2 - 0.12 - k], [hw, -cd / 2 + 0.42], [hw * 0.72, -cd / 2 + 0.28], [hw * 0.3, -cd / 2 + 0.2 + k], [0, -cd / 2 + 0.12 + k * 1.4], [-hw * 0.3, -cd / 2 + 0.2 + k], [-hw * 0.72, -cd / 2 + 0.28], [-hw, -cd / 2 + 0.42]]; };
  const lay = (c: B, tint: string, k: number, level: number): void => { c.mat('carpet', tint).polygon(niche(k).map(([x, z]) => [x, y + level * 0.0007, z] as const)); };
  const places = Array.from({ length: nx * nz }, (_, i) => ({ x: -w / 2 + ((i % nx) + 0.5) * cw, z: -d / 2 + (Math.floor(i / nx) + 0.5) * cd }));
  b.instances(places, (c) => {
    lay(c, accent, 0, 0); lay(c, color, 0.012, 1); lay(c, '#6a141c', 0.05, 2);
    c.mat('carpet', accent);
    for (const z of [-0.16, 0]) c.polygon([[0.035, y + 0.0022, z + 0.06], [0, y + 0.0022, z - 0.01], [-0.035, y + 0.0022, z + 0.06], [0, y + 0.0022, z + 0.13]]);
  });
  b.mat('carpet', accent);
  for (let r = 0; r <= nz; r++) flat(b, w, 0.02, 0, y + 0.0002, Math.max(-d / 2 + 0.01, Math.min(d / 2 - 0.01, -d / 2 + r * cd)));
}

/** Marble or wooden minbar: stairs with lattice sides, portal, canopy with cone and crescent. Stairs start at -Z. */
export function minbar(b: B, o: { h?: number; wood?: boolean } = {}): void {
  const { h = 5.6, wood = false } = o, w = 0.95, d = 3.4, top = 2.2, mat = wood ? 'wood-dark' : 'marble', steps = 11;
  b.collideBox(w, top, 0.9, { z: d / 2 - 0.45 }).collideBox(w, 1, d - 1);
  if (plain(b, [mat, undefined, w, top, d - 0.8, 0, 0, 0.4], [mat, undefined, w, h - top - 1, 0.8, 0, top, d / 2 - 0.45])) return;
  const f = -d / 2, z1 = d / 2 - 0.95, z0 = f + 0.45;
  b.mat(mat).stairs(w - 0.2, top / steps, (z1 - z0) / steps, steps, { z: z0, solid: true }).box(w, top, 0.95, { z: d / 2 - 0.475 });
  // Sides: triangle field with star lattice, sloping rail above.
  for (const s of [-1, 1]) {
    const x = (s * (w - 0.05)) / 2;
    b.at({ x, ry: -Math.PI / 2 }, (c) => c.loft([-0.03, 0.03].map((z) => ({ z, outline: [[z0, 0], [z1, 0], [z1, top + 0.02], [z0, 0.12]] as Array<[number, number]> })), { smooth: false }));
    b.at({ x: x + s * 0.035, y: 0.12, z: z1 - 0.55, ry: s * -Math.PI / 2 }, (c) => c.mat(wood ? 'wood-light' : 'marble-grey').lattice(0.95, 0.95, { pattern: 'hex', step: 0.16, bar: 0.025, depth: 0.02, border: 0.05 })).mat(mat);
    b.sweep([[-0.035, 0], [0.035, 0], [0.035, 0.05], [-0.035, 0.05]], [[x, 0.84, z0], [x, top + 0.76, z1]]);
    for (let i = 0; i <= 8; i++) { const k = i / 8; b.cylinder(0.022, 0.76, { x, y: 0.1 + k * top, z: z0 + (z1 - z0) * k, segments: 8 }); }
    b.mat('gold').box(0.012, 0.02, 0.86, { x: x + s * 0.03, y: top - 0.08, z: d / 2 - 0.475 }).mat(mat);
  }
  // Portal at the foot.
  for (const s of [-1, 1]) b.box(0.11, 2.25, 0.13, { x: s * (w / 2 - 0.055), z: f + 0.38, bevel: 0.01 });
  b.at({ y: 1.75, z: f + 0.38 }, (c) => c.arch(w - 0.22, 0.34, 0.11, { shape: 'pointed', pier: 0.08, top: 0.18 })).box(w + 0.1, 0.09, 0.2, { y: 2.27, z: f + 0.38, bevel: 0.015 }).mat('gold').box(w - 0.24, 0.1, 0.01, { y: 2.14, z: f + 0.315 });
  b.mat('fabric', '#1f5a3a').box(w - 0.24, 1.6, 0.02, { y: 0.12, z: f + 0.4 }).mat('gold').box(w - 0.32, 0.03, 0.024, { y: 0.5, z: f + 0.4 }).box(w - 0.32, 0.03, 0.024, { y: 1.35, z: f + 0.4 }).mat(mat);
  // Canopy.
  const zc = d / 2 - 0.475;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cylinder(0.035, 1.35, { x: x * (w / 2 - 0.05), y: top, z: zc + z * 0.41, segments: 10 });
  b.box(w + 0.06, 0.16, 0.96, { y: top + 1.35, z: zc, bevel: 0.02 }).mat('gold').box(w + 0.07, 0.03, 0.97, { y: top + 1.4, z: zc }).mat(mat).cylinder(0.42, 0.4, { y: top + 1.51, z: zc, segments: 8, flat: true });
  b.mat(wood ? 'wood-dark' : 'lead').cone(0.47, h - top - 2.25, { y: top + 1.91, z: zc, segments: 8, flat: true }).mat('gold').sphere(0.05, { y: h - 0.36, z: zc, segments: 10 }).sphere(0.03, { y: h - 0.24, z: zc, segments: 8 });
  b.at({ y: h - 0.08, z: zc, rx: Math.PI / 2 }, (c) => c.torus(0.07, 0.011, { y: -0.011, segments: 18, start: Math.PI * 0.3, sweep: Math.PI * 1.5 }));
}

/** Preacher's high seat with steps. */
export function preacherSeat(b: B): void {
  b.collideBox(0.95, 1.2, 0.95);
  if (plain(b, ['wood-dark', undefined, 0.9, 1.2, 0.9], ['wood-dark', undefined, 0.9, 0.7, 0.05, 0, 1.2, 0.42])) return;
  b.mat('wood-dark');
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.07, z > 0 ? 1.95 : 1.62, 0.07, { x: x * 0.42, z: z * 0.42 }).sphere(0.045, { x: x * 0.42, y: z > 0 ? 1.93 : 1.6, z: z * 0.42, segments: 8 });
  b.box(0.84, 0.05, 0.84, { y: 1.12 }).box(0.8, 0.6, 0.025, { y: 1.2, z: 0.42 });
  for (const s of [-1, 1]) b.box(0.025, 0.32, 0.78, { x: s * 0.42, y: 1.2 }).at({ x: s * 0.44, y: 0.14, ry: -s * Math.PI / 2 }, (c) => c.mat('wood-light').lattice(0.72, 0.9, { pattern: 'hex', step: 0.15, bar: 0.022, depth: 0.018, border: 0.05 }).mat('wood-dark'));
  b.at({ y: 0.14, z: -0.43 }, (c) => c.mat('wood-light').lattice(0.72, 0.9, { pattern: 'hex', step: 0.15, bar: 0.022, depth: 0.018, border: 0.05 }).mat('wood-dark'));
  for (let i = 0; i < 4; i++) b.box(0.24, 0.03, 0.34, { x: 0.52 + (3 - i) * 0.13, y: 0.24 + i * 0.24, z: 0.1 }).box(0.24, 0.24, 0.02, { x: 0.52 + (3 - i) * 0.13, y: i * 0.24, z: 0.26 });
  for (const z of [-0.08, 0.28]) b.at({ x: 0.72, y: 0.52, z, rz: -1.07 }, (c) => c.box(1.1, 0.05, 0.03));
  b.mat('fabric', '#8a1f26').box(0.7, 0.1, 0.7, { y: 1.17, round: 0.045 });
}

/** Folding book rest with an open book. */
export function bookRest(b: B): void {
  if (plain(b, ['wood-dark', undefined, 0.4, 0.3, 0.3])) return;
  b.mat('wood-dark');
  for (const s of [-1, 1]) b.at({ y: 0.17, rz: s * 0.72 }, (c) => c.box(0.018, 0.44, 0.24, { y: -0.21, bevel: 0.004 }));
  for (const s of [-1, 1]) b.at({ x: s * 0.012, y: 0.2, rz: s * 0.8 }, (c) => c.mat('leather', '#1f4a3a').box(0.2, 0.01, 0.26, { x: s * 0.1 }).mat('paper', '#f4ecd4').box(0.185, 0.022, 0.245, { x: s * 0.098, y: 0.01, bevel: 0.004 }).mat('gold').box(0.15, 0.0006, 0.012, { x: s * 0.098, y: 0.032, z: 0.105, skip: 'b' }).box(0.15, 0.0006, 0.012, { x: s * 0.098, y: 0.032, z: -0.105, skip: 'b' }).mat('paper', '#3a2a20').repeat(8, [0, 0, 0.021], (k) => k.box(0.14, 0.0006, 0.007, { x: s * 0.098, y: 0.032, z: -0.075, skip: 'b' })));
}

/** Large iron ring with glass oil lamps, hung low over the carpet; y = 0 is where the chains meet, `drop` metres above the ring. */
export function lampRing(b: B, o: { r?: number; drop?: number; rings?: 1 | 2 | 3; every?: number } = {}): void {
  const { r = 1.6, drop = 2.4, rings = 2, every = 0.42 } = o;
  b.light([0, -drop + 0.1, 0], { color: '#ffd9a0', intensity: 5 + rings * 2, range: 5 + r * 1.5, when: 'always' });
  if (plain(b, ['lamp', '#ffe2b0', r * 1.7, 0.1, r * 1.7, 0, -drop])) return;
  const outer = r;
  b.mat('iron-black').ring(6, 0, (c) => c.tube([[0, 0, 0], [0, -drop + 0.05, -outer]], 0.006, { segments: 4 }));
  for (let q = 0; q < rings; q++) {
    const k = outer * (1 - q * 0.34), y = -drop - q * 0.12, n = Math.max(6, Math.round((k * Math.PI * 2) / every));
    b.mat('iron-black').tube(circle(k, 32, y), 0.018, { segments: 5, closed: true }).tube(circle(k, 32, y + 0.09), 0.009, { segments: 4, closed: true });
    if (q) b.ring(6, 0, (c) => c.tube([[0, y + 0.09, -k], [0, y + 0.17, -outer * (1.34 - q * 0.34)]], 0.006, { segments: 4 }));
    b.instances(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return { x: Math.sin(a) * k, y, z: Math.cos(a) * k }; }), (c) => { c.mat('iron-black').box(0.008, 0.1, 0.008).mat('glass-lit', '#ffe6b8').lathe([[0.012, -0.14], [0.034, -0.1], [0.028, -0.05], [0.045, 0.0]], { segments: 9 }).mat('lamp', '#fff0c8').sphere(0.018, { y: -0.08, segments: 6 }); });
  }
}

/** Shoe shelves at the door of a mosque with shoes of the visitors. */
export function mosqueShoeShelf(b: B, o: { w?: number; seed?: number } = {}): void {
  const { w = 1.6, seed = 0 } = o, h = 1.5, d = 0.32, rows = 5, nx = Math.round(w / 0.27);
  b.collideBox(w, h, d);
  if (plain(b, ['wood-light', '#a8743f', w, h, d])) return;
  b.mat('wood-light', '#a8743f').at({ y: 0.05 }, (c) => { shell(c, w, h - 0.05, d); }).box(w, 0.05, d - 0.02);
  for (let i = 1; i < nx; i++) b.box(0.012, h - 0.08, d - 0.03, { x: -w / 2 + (i * w) / nx, y: 0.06 });
  for (let r = 1; r < rows; r++) b.box(w - 0.03, 0.014, d - 0.03, { y: 0.05 + (r * (h - 0.05)) / rows });
  for (let i = 0; i < nx * rows; i++) if ((i * 7 + seed) % 5 > 1) for (const s of [-1, 1]) {
    const x = -w / 2 + ((i % nx) + 0.5) * (w / nx) + s * 0.05, y = 0.066 + (Math.floor(i / nx) * (h - 0.05)) / rows, t = pick(['#26211f', '#5a3a26', '#8d9397', '#2f3f57', '#e4e2dc', '#7a2a26'], i * 5 + seed);
    b.mat('leather', t).box(0.078, 0.05, 0.13, { x, y, z: -0.06, bevel: 0.016, skip: 'b' }).box(0.075, 0.085, 0.11, { x, y, z: 0.055, taper: 0.8, bevel: 0.01, skip: 'b' }).mat('black').box(0.05, 0.002, 0.075, { x, y: y + 0.0845, z: 0.055, skip: 'b' });
  }
}

/** Octagonal heated marble slab in the middle of a hamam; guests lie on it. */
export function hamamSlab(b: B, o: { r?: number; h?: number } = {}): void {
  const { r = 1.7, h = 0.46 } = o, oct = (k: number): Vec2[] => Array.from({ length: 8 }, (_, i) => { const a = -((i + 0.5) / 8) * Math.PI * 2; return [Math.cos(a) * k, Math.sin(a) * k]; });
  b.collideCylinder(r, h);
  if (plain(b, ['marble', undefined, r * 1.8, h, r * 1.8])) return;
  b.mat('marble-grey').extrude(oct(r - 0.09), h - 0.07, { caps: 'none' }).extrude(oct(r - 0.03), 0.08, { bevel: 0.012 }).mat('marble').at({ y: h - 0.07 }, (c) => c.extrude(oct(r), 0.07, { bevel: 0.015 }));
  // Inlaid star.
  const y = h + 0.0008, star = (k: number, q: number, turn: number): Array<readonly [number, number, number]> => Array.from({ length: 16 }, (_, i) => { const a = -(i / 16) * Math.PI * 2 + turn, m = i % 2 ? q : k; return [Math.cos(a) * m, 0, Math.sin(a) * m] as const; });
  b.mat('marble-red').at({ y }, (c) => c.polygon(star(r * 0.52, r * 0.4, 0))).mat('marble', '#f2efe8').at({ y: y + 0.0006 }, (c) => c.polygon(star(r * 0.47, r * 0.36, 0))).mat('marble', '#5f7f74').at({ y: y + 0.0012 }, (c) => c.polygon(star(r * 0.24, r * 0.17, 0)));
  for (let i = 0; i < 8; i++) { b.mat('marble').at({ ry: (i * Math.PI) / 4 }, (c) => c.at({ z: -(r - 0.09) * Math.cos(Math.PI / 8) - 0.012 }, () => c.box(r * 0.5, h - 0.2, 0.024, { y: 0.1, bevel: 0.008 }))); }
  b.mat('fabric', '#b8432f').box(0.55, 0.016, 1.2, { x: r * 0.35, y: h + 0.002, bevel: 0.005 }).mat('fabric', '#f1ede0');
  for (let i = 0; i < 5; i++) b.box(0.02, 0.0012, 1.2, { x: r * 0.35 - 0.2 + i * 0.1, y: h + 0.018 });
  b.mat('fabric', '#f1ede0').at({ x: r * 0.35, y: h + 0.08, z: 0.5, rz: Math.PI / 2 }, (c) => c.cylinder(0.065, 0.4, { y: -0.2, segments: 12 }));
}

/** Marble basin of a hamam with two brass taps and a copper bowl, carved back plate; back at z = +0.3. */
export function hamamBasin(b: B): void {
  b.collideBox(0.7, 0.55, 0.55);
  if (plain(b, ['marble', undefined, 0.7, 0.55, 0.55], ['marble', undefined, 0.8, 0.7, 0.06, 0, 0.5, 0.27])) return;
  b.mat('marble').at({ z: -0.02 }, (c) => { c.lathe([[0.2, 0], [0.2, 0.06], [0.15, 0.12], [0.17, 0.2], [0.3, 0.42], [0.33, 0.5], [0.33, 0.54], [0.27, 0.54], [0.24, 0.42], [0.1, 0.34], [0, 0.33]], { segments: 24 }); });
  b.ring(12, 0.252, (c) => c.at({ rx: 0.52, y: 0.27, z: 0.035 }, () => c.box(0.07, 0.18, 0.02, { bevel: 0.008, taper: [1.3, 1] })));
  b.mat('glass', '#8fc4cf').cylinder(0.255, 0.003, { y: 0.47, z: -0.02, segments: 20 });
  b.mat('marble').at({ z: 0.27 }, (c) => c.extrude([[-0.42, 0.03], [0.42, 0.03], [0.42, -0.03], [-0.42, -0.03]], 0.9, { bevel: 0.01 }));
  b.at({ y: 0.9, z: 0.27 }, (c) => c.loft([-0.03, 0.03].map((z) => ({ z, outline: [[-0.42, 0], [0.42, 0], [0.36, 0.09], [0.2, 0.13], [0.09, 0.24], [0, 0.34], [-0.09, 0.24], [-0.2, 0.13], [-0.36, 0.09]] as Array<[number, number]> })), { smooth: false }));
  b.mat('marble-grey').at({ y: 0.98, z: 0.236, rx: -Math.PI / 2 }, (c) => c.cylinder(0.07, 0.012, { segments: 16 }).ring(8, 0.045, () => c.sphere(0.018, { y: 0.006, segments: 6 })));
  for (const s of [-1, 1]) { b.mat('brass').at({ x: s * 0.13, y: 0.72, z: 0.24, rx: -Math.PI / 2 }, (c) => c.cylinder(0.022, 0.1, { segments: 9 })).box(0.09, 0.014, 0.014, { x: s * 0.13, y: 0.77, z: 0.17, bevel: 0.004 }).cylinder(0.014, 0.05, { x: s * 0.13, y: 0.67, z: 0.145, segments: 8 }).box(0.014, 0.05, 0.014, { x: s * 0.13, y: 0.735, z: 0.17 }); }
  b.mat('metal-painted', '#b0643a'); turned(b, [[0.03, 0], [0.095, 0.035], [0.105, 0.055], [0.1, 0.055], [0.03, 0.008], [0, 0.008]], 0.2, 0.54, -0.24, 16);
}

/** Changing room of a hamam: curtained bench with folded towels and clogs. */
export function hamamBench(b: B, o: { w?: number } = {}): void {
  const { w = 1.8 } = o, d = 0.65;
  b.collideBox(w, 0.45, d);
  if (plain(b, ['wood-dark', undefined, w, 0.45, d], ['wood-dark', undefined, w, 0.6, 0.05, 0, 0.45, d / 2])) return;
  b.mat('wood-dark').box(w, 0.36, d, { bevel: 0.008 }).box(w, 0.65, 0.04, { y: 0.36, z: d / 2 - 0.02 }).box(w + 0.04, 0.05, 0.09, { y: 1.0, z: d / 2 - 0.03, bevel: 0.012 });
  for (let i = 0, n = Math.round(w / 0.45); i < n; i++) b.box(w / n - 0.08, 0.24, 0.014, { x: -w / 2 + (i + 0.5) * (w / n), y: 0.06, z: -d / 2 - 0.005, bevel: 0.006 });
  b.mat('fabric', '#a83a2c').box(w - 0.04, 0.1, d - 0.1, { y: 0.36, z: -0.02, round: 0.04 });
  for (let i = 0; i < 4; i++) b.mat('fabric', pick(['#f1ede0', '#d8c8a0', '#8fb0b8', '#c86a4a'], i)).box(0.36, 0.06, 0.26, { x: w / 2 - 0.28, y: 0.45 + i * 0.058, z: 0.05, round: 0.024 });
  // Wooden clogs with mother-of-pearl.
  for (const s of [-1, 1]) b.mat('wood-dark', '#7a4a28').at({ x: -0.4 + s * 0.06, z: -d / 2 - 0.2 }, (c) => c.box(0.09, 0.018, 0.24, { y: 0.05, bevel: 0.006 }).box(0.08, 0.05, 0.018, { z: -0.06 }).box(0.08, 0.05, 0.018, { z: 0.06 }).mat('leather', '#b98d3e').tube([[-0.046, 0.06, -0.04], [-0.036, 0.1, -0.045], [0.036, 0.1, -0.045], [0.046, 0.06, -0.04]], 0.012, { segments: 5 }));
}

/** Church pew 2.2 m with carved ends. */
export function churchPew(b: B, o: { w?: number } = {}): void {
  const { w = 2.2 } = o;
  b.collideBox(w, 0.46, 0.5).collideBox(w, 0.5, 0.08, { y: 0.46, z: 0.24 });
  if (plain(b, ['wood-dark', undefined, w, 0.46, 0.48], ['wood-dark', undefined, w, 0.5, 0.05, 0, 0.46, 0.24])) return;
  b.mat('wood-dark');
  board(b, w - 0.08, 0.035, 0.42, 0, 0.42, -0.03);
  b.at({ y: 0.44, z: 0.2, rx: 0.13 }, (c) => { board(c, w - 0.08, 0.52, 0.025); }).box(w, 0.04, 0.09, { y: 0.96, z: 0.26, bevel: 0.01 }).box(w - 0.08, 0.14, 0.02, { y: 0.28, z: -0.16 });
  for (const s of [-1, 1]) b.at({ x: s * (w / 2 - 0.02), ry: Math.PI / 2 }, (c) => c.loft([-0.025, 0.025].map((z) => ({ z, outline: [[-0.32, 0], [0.26, 0], [0.25, 0.42], [0.2, 0.62], [0.05, 0.68], [-0.12, 0.72], [-0.2, 1.02], [-0.27, 1.08], [-0.34, 1.02]] as Array<[number, number]> })), { smooth: false }));
}

/** Iron stand with burning candles in sand. */
export function candleStand(b: B): void {
  b.collideCylinder(0.25, 0.95);
  b.light([0, 1.25, 0], { color: '#ffb35a', intensity: 1.6, range: 3, when: 'always' });
  if (plain(b, ['brass', undefined, 0.5, 0.95, 0.5])) return;
  b.mat('brass'); turned(b, [[0.2, 0], [0.18, 0.03], [0.04, 0.08], [0.03, 0.4], [0.05, 0.5], [0.03, 0.6], [0.06, 0.84], [0.26, 0.9], [0.27, 0.97], [0.255, 0.97], [0.25, 0.93], [0, 0.93]], 0, 0, 0, 20);
  b.mat('sand', '#d8c8a0').cylinder(0.25, 0.01, { y: 0.93, segments: 18 });
  moving(b, 'flame', [0, 0.94, 0], (c) => { for (let i = 0; i < 17; i++) { const a = i * 2.4, r = 0.055 * Math.sqrt(i + 0.3), h = 0.1 + ((i * 7) % 6) * 0.022; c.mat('paper', '#ecd9a0').cylinder(0.0045, h, { x: Math.cos(a) * r, z: Math.sin(a) * r, segments: 5 }).mat('led-amber', '#ffc860').cone(0.007, 0.028, { x: Math.cos(a) * r, y: h, z: Math.sin(a) * r, segments: 5, caps: false }); } });
}

const PRAYER: Spot[] = [-1.5, -0.9, -0.3, 0.3, 0.9, 1.5].map((x) => ({ position: [x, 0.02, 0.2], yaw: 0, pose: 'pray', kind: 'prayer' }));

export const WORSHIP: PropSet = {
  'mosque-carpet': { about: 'mosque carpet 3.6 x 3.6 m with eighteen prayer places that look to -Z; lay them side by side', build: (b, { seed }) => mosqueCarpet(b, pick([{}, { color: '#1f5f6a', accent: '#d8c890' }, { color: '#2f5a3a', accent: '#d8b860' }], seed)), spots: PRAYER, tags: ['mosque', 'floor'] },
  minbar: { about: 'marble minbar 5.6 m high, 3.4 m long, stairs start at -Z', build: (b) => minbar(b), tags: ['mosque'] },
  'minbar-wood': { about: 'wooden minbar 4.8 m for small mosques', build: (b) => minbar(b, { wood: true, h: 4.8 }), tags: ['mosque'] },
  'preacher-seat': { about: 'raised wooden seat of the preacher with steps', build: (b) => preacherSeat(b), spots: [seat(0, 1.27, 0)], tags: ['mosque', 'seat'] },
  'book-rest': { about: 'folding book rest with an open book', build: (b) => bookRest(b), tags: ['mosque', 'small'] },
  'lamp-ring': { about: 'iron ring 3.2 m with glass lamps in two circles, 2.4 m below y = 0', build: (b) => lampRing(b), tags: ['mosque', 'light', 'ceiling'] },
  'lamp-ring-large': { about: 'iron rings 5.2 m with glass lamps in three circles, 5 m below y = 0', build: (b) => lampRing(b, { r: 2.6, rings: 3, drop: 5 }), tags: ['mosque', 'light', 'ceiling'] },
  'mosque-shoe-shelf': { about: 'shoe shelves 1.6 x 1.5 m for the door of a mosque', build: (b, { seed }) => mosqueShoeShelf(b, { seed }), spots: [stand('shelf', -0.55, 'pickup')], tags: ['mosque', 'storage'] },
  'hamam-slab': { about: 'octagonal heated marble slab 3.4 m with towel', build: (b) => hamamSlab(b), spots: [{ position: [0.6, 0.47, 0], yaw: 0, pose: 'sit', kind: 'bed' }, seat(-1.35, 0.46, 0, Math.PI / 2), seat(0, 0.46, -1.35)], tags: ['hamam', 'seat'] },
  'hamam-basin': { about: 'marble basin with two brass taps and copper bowl', build: (b) => hamamBasin(b), spots: [stand('sink', -0.7, 'crouch')], tags: ['hamam', 'water'] },
  'hamam-bench': { about: 'padded bench 1.8 m with towels and clogs', build: (b) => hamamBench(b), spots: [seat(-0.4, 0.46, -0.05), seat(0.1, 0.46, -0.05)], tags: ['hamam', 'seat'] },
  'church-pew': { about: 'church pew 2.2 m', build: (b) => churchPew(b), spots: [-0.7, 0, 0.7].map((x) => seat(x, 0.46, -0.05)), tags: ['church', 'seat'] },
  'candle-stand': { about: 'brass stand with burning candles in sand', build: (b) => candleStand(b), spots: [stand('candles', -0.6)], tags: ['church', 'light', 'fire'] },
};
