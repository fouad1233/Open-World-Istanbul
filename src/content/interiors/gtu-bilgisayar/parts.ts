import type { ModelBuilderApi, Vec3 } from '@contracts';

/** Furniture and fittings of the department. Things at a wall have their back at z = 0, others are centred; front to -Z. */
type B = ModelBuilderApi;
export const PI = Math.PI, ALU = '#dfe3e4', OAK = '#cfa273', BEECH = '#d6bd8f';
const BLACK = '#23201f';

/** Lift: brushed steel leaves in a narrow frame, lamp field above, buttons on the pier to the right of it. */
export function lift(b: B): void {
  b.mat('metal-painted', '#a9afb3').box(0.98, 2.12, 0.05, { z: -0.02 }).mat('metal-painted', '#cfd4d7');
  for (const s of [-1, 1]) b.box(0.42, 2.02, 0.02, { x: s * 0.213, z: -0.05 });
  b.mat('black').box(0.006, 2.02, 0.012, { z: -0.058 }).mat('led-blue', '#3f9fd8').box(0.18, 0.11, 0.02, { y: 2.14, z: -0.02 });
  b.mat('steel').box(0.09, 0.26, 0.015, { x: -0.72, y: 1.02, z: -0.008 }).mat('led-red').box(0.05, 0.06, 0.004, { x: -0.72, y: 1.19, z: -0.018 }).mat('plastic', '#eef0ee').box(0.12, 0.2, 0.004, { x: -0.74, y: 1.42, z: -0.004 });
}

/** One flight with stone steps that stand out over a rendered stringer, and a railing of steel posts and four rods on one side. Climbs from z = 0 to +Z. */
export function flight(b: B, w: number, n: number, rise: number, run: number, rail: readonly (1 | -1)[]): void {
  const top = n * rise, l = n * run, slope = Math.atan2(rise, run);
  b.mat('limestone-smooth', '#e8e0d0');
  for (let i = 0; i < n; i++) b.box(w, 0.045, run + 0.03, { y: (i + 1) * rise - 0.045, z: (i + 0.5) * run - 0.015 }).box(w - 0.03, rise - 0.04, 0.03, { y: i * rise, z: i * run + 0.015, skip: 'tbk' });
  // Sloping slab below the steps.
  const z0 = 0.35, y0 = -0.02;
  b.mat('white', '#f1ebdf');
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const a: Vec3 = [(s * w) / 2, Math.max(y0, (i * run - z0) * (rise / run)), i * run], c: Vec3 = [(s * w) / 2, Math.max(y0, ((i + 1) * run - z0) * (rise / run)), (i + 1) * run], y = (i + 1) * rise - 0.04;
    if (s > 0) b.quad(c, a, [a[0], y, a[2]], [c[0], y, c[2]]);
    else b.quad(a, c, [c[0], y, c[2]], [a[0], y, a[2]]);
  }
  b.quad([w / 2, y0, z0], [w / 2, top - z0 * (rise / run), l], [-w / 2, top - z0 * (rise / run), l], [-w / 2, y0, z0]);
  b.at({ y: rise * 0.5, rx: -slope }, () => b.collideBox(w, 0.12, Math.hypot(l, top), { y: -0.06, z: Math.hypot(l, top) / 2 }));
  b.mat('steel', '#c8cdd0');
  for (const s of rail) {
    const x = s * (w / 2 - 0.03), at = (t: number): number => t * top + rise * 0.6;
    b.tube([[x, 0.92, -0.06], [x, at(0) + 0.88, 0.05], [x, at(1) + 0.88, l]], 0.024, { segments: 7 });
    for (const k of [0.3, 0.45, 0.6, 0.75]) b.tube([[x, at(0) + k, 0.05], [x, at(1) + k, l]], 0.008, { segments: 4 });
    for (let i = 0; i <= 5; i++) b.cylinder(0.019, i ? 0.9 : 0.93, { x, y: i ? at(i / 5) : 0, z: i ? (i / 5) * l - 0.02 : -0.06, segments: 7 });
    b.at({ y: rise * 0.5, rx: -slope }, () => b.collideBox(0.06, 0.95, Math.hypot(l, top), { x, z: Math.hypot(l, top) / 2 }));
  }
}

/** Perforated screen on wheels for posters, 1.1 x 2 m, with a printed strip below. Centred. */
export function screen(b: B): void {
  b.mat('metal-painted', '#b9bdbe').box(1.1, 1.18, 0.02, { y: 0.8 }).mat('black');
  for (let i = 0; i < 19; i++) for (let k = 0; k < 9; k++) b.quad([0.5 - k * 0.12, 0.86 + i * 0.058, -0.012], [0.44 - k * 0.12, 0.86 + i * 0.058, -0.012], [0.44 - k * 0.12, 0.872 + i * 0.058, -0.012], [0.5 - k * 0.12, 0.872 + i * 0.058, -0.012]);
  b.mat('paper', '#e4eef4').box(1.06, 0.6, 0.012, { y: 0.16 }).mat('paper', '#3f86b5');
  for (let i = 0; i < 9; i++) b.box(0.07, b.random(0.05, 0.16), 0.004, { x: -0.46 + i * 0.115, y: 0.18, z: -0.008 });
  for (const [x, y, r] of [[0.05, 0.46, 0.6], [0.16, 0.5, 0.2], [-0.08, 0.5, 1]] as const) b.at({ x, y, z: -0.009, rz: r }, () => b.box(0.24, 0.045, 0.004));
  b.mat('metal-painted', '#d3d6d6');
  for (const s of [-1, 1]) b.box(0.045, 1.95, 0.045, { x: s * 0.57, y: 0.06 }).box(0.05, 0.04, 0.5, { x: s * 0.57, y: 0.06 }).mat('rubber').sphere(0.035, { x: s * 0.57, z: -0.22, segments: 7 }).sphere(0.035, { x: s * 0.57, z: 0.22, segments: 7 }).mat('metal-painted', '#d3d6d6');
  b.collideBox(1.2, 1.9, 0.3);
}

/** Double door of grey-white leaves with small panes in an oak frame, or a single one with a tall slit of glass. */
export function woodDoor(b: B, o: { leaves?: 1 | 2; slit?: boolean; plate?: string } = {}): void {
  const { leaves = 1, slit = false, plate } = o, w = leaves * 0.92, h = 2.05;
  b.mat('wood-light', OAK);
  for (const s of [-1, 1]) b.box(0.07, h + 0.07, 0.07, { x: s * (w / 2 + 0.035), z: -0.02 });
  b.box(w, 0.07, 0.07, { y: h, z: -0.02 });
  for (let i = 0; i < leaves; i++) {
    const x = leaves === 1 ? 0 : (i - 0.5) * 0.92, hinge = i ? 1 : -1;
    b.mat('plastic', '#d3d7d6').box(0.905, h - 0.01, 0.045, { x, y: 0.008, z: -0.01 });
    if (slit) b.mat('glass-lit', '#cfe0f2').box(0.26, 1.35, 0.006, { x: x + 0.02, y: 0.42, z: -0.034 }).mat('led-white', '#b9d3ee').box(0.25, 0.8, 0.004, { x: x + 0.02, y: 0.95, z: -0.037 });
    else b.mat('black').box(0.22, 0.16, 0.006, { x, y: 1.5, z: -0.034 });
    if (leaves === 1 || i) b.mat('steel').box(0.035, 0.2, 0.012, { x: x - hinge * 0.38, y: 0.93, z: -0.036 }).tube([[x - hinge * 0.38, 1.05, -0.03], [x - hinge * 0.38, 1.05, -0.08], [x - hinge * 0.26, 1.05, -0.08]], 0.009, { segments: 5 });
  }
  if (plate) b.sign(plate, 0.3, 0.09, { x: w / 2 + 0.33, y: 1.62, z: -0.012, background: '#4a2a2c', color: '#e9e4da', font: 'sans', glow: 0.1 });
}

/** Grey cabinet of the electricity set into the wall. */
export function cabinet(b: B): void {
  b.mat('metal-painted', '#b7bfb8').box(1.1, 1.0, 0.05, { z: -0.02 }).mat('metal-painted', '#a7afa9').box(1.02, 0.92, 0.012, { y: 0.04, z: -0.05 }).mat('black').box(0.006, 0.9, 0.004, { y: 0.05, z: -0.058 });
  for (const s of [-1, 1]) b.mat('black').box(0.03, 0.09, 0.025, { x: s * 0.07, y: 0.42, z: -0.062 });
  for (const [i, c] of ['#3a7a4a', '#b8322a', '#d9a02a', '#b8322a', '#d9a02a', '#3a7a4a'].entries()) b.mat('plastic', c).sphere(0.017, { x: 0.36 - i * 0.075 - (i > 2 ? 0.3 : 0), y: 0.76, z: -0.056, segments: 6 });
  b.mat('plastic', '#e2d43a').box(0.1, 0.14, 0.003, { x: 0.26, y: 0.44, z: -0.058 });
}

/** Long high table on black steel, `w` wide. Back at z = 0. */
export function highTable(b: B, w: number): void {
  b.mat('plastic', BEECH).box(w, 0.035, 0.62, { y: 1.02, z: -0.33 }).mat('iron-black', BLACK);
  for (const s of [-1, 1]) for (const z of [-0.08, -0.58]) b.box(0.05, 1.02, 0.05, { x: s * (w / 2 - 0.06), z });
  for (const s of [-1, 1]) b.box(0.05, 0.05, 0.5, { x: s * (w / 2 - 0.06), y: 0.1, z: -0.33 }).box(0.05, 0.05, 0.5, { x: s * (w / 2 - 0.06), y: 0.96, z: -0.33 });
  for (const z of [-0.08, -0.58]) b.box(w - 0.12, 0.05, 0.04, { y: 0.97, z });
  b.box(w - 0.12, 0.05, 0.05, { y: 0.1, z: -0.33 }).collideBox(w, 1.05, 0.64, { z: -0.33 });
}

/** Chair with a writing board on its right arm; seat 0.45 m. `frame` black or white. */
export function boardChair(b: B, frame = BLACK, wood = BEECH): void {
  b.mat('metal-painted', frame);
  for (const s of [-1, 1]) b.tube([[s * 0.19, 0, 0.2], [s * 0.18, 0.44, 0.17], [s * 0.17, 0.82, 0.23]], 0.012, { segments: 4 }).tube([[s * 0.19, 0, -0.21], [s * 0.18, 0.43, -0.18], [s * 0.18, 0.43, 0.17]], 0.012, { segments: 4 });
  for (let i = 0; i < 4; i++) b.box(0.35, 0.01, 0.01, { y: 0.2, z: -0.14 + i * 0.09 });
  b.tube([[-0.19, 0.43, -0.1], [-0.27, 0.6, -0.16], [-0.27, 0.68, -0.1], [-0.2, 0.68, 0.18]], 0.011, { segments: 4 });
  b.mat('plastic', wood).box(0.4, 0.018, 0.39, { y: 0.44, z: -0.02 }).box(0.38, 0.2, 0.016, { y: 0.63, z: 0.215 }).box(0.26, 0.016, 0.5, { x: -0.25, y: 0.69, z: -0.17 });
}

/** Black office chair on five feet with a foot ring. */
export function drawingChair(b: B): void {
  b.mat('plastic', '#1d1f22').ring(5, 0, () => b.box(0.045, 0.035, 0.29, { y: 0.05, z: -0.15 }).sphere(0.028, { z: -0.29, segments: 5 })).cylinder(0.024, 0.45, { y: 0.06, segments: 6 }).box(0.44, 0.07, 0.43, { y: 0.52, round: 0.03 }).box(0.38, 0.3, 0.05, { y: 0.74, z: 0.2, round: 0.022 }).box(0.05, 0.25, 0.02, { y: 0.56, z: 0.23 }).torus(0.2, 0.01, { y: 0.24, segments: 12 });
}

/** Reception desk, bowed: brown and light panels between upright profiles, dark top. */
export function reception(b: B): void {
  const n = 8, r = 3.1, a = 0.78;
  b.ring(n, r, (_, i) => {
    b.mat('wood-dark', '#6b4630').box(0.3, 1.02, 0.03, { y: 0.03, z: 0.02 }).mat('plastic', '#d9dcdc').box(0.3, 0.13, 0.034, { y: 0.55, z: 0.02 });
    b.mat('metal-painted', '#d2d6d8').box(0.03, 1.06, 0.05, { x: 0.165, z: 0.015 });
    if (i === n - 1) b.box(0.03, 1.06, 0.05, { x: -0.165, z: 0.015 });
    b.mat('metal-painted', '#4a3a32').box(0.36, 0.035, 0.34, { y: 1.06, z: 0.13 }).collideBox(0.36, 1.1, 0.34, { z: 0.13 });
  }, { start: PI / 2 - a / 2, sweep: a });
}

/** Pin board in an aluminium frame, two halves, with drawings of nobody's notices. */
export function pinBoard(b: B, w: number): void {
  b.mat('metal-painted', '#c8cccd').box(w, 1.0, 0.03, { z: -0.015 }).mat('fabric', '#a79c97').box(w / 2 - 0.05, 0.93, 0.01, { x: w / 4, y: 0.035, z: -0.032 }).box(w / 2 - 0.05, 0.93, 0.01, { x: -w / 4, y: 0.035, z: -0.032 });
  const tones = ['#f2f1ec', '#2f5f96', '#f2f1ec', '#e9dfc4', '#7a2630', '#f2f1ec', '#cfe3ea', '#f2f1ec'];
  for (let i = 0; i < Math.round(w * 4.5); i++) {
    const x = -w / 2 + 0.2 + ((i * 0.37) % (w - 0.4)), y = 0.1 + ((i * 0.29) % 0.5), p = i % 3 ? 0.21 : 0.29;
    b.mat('paper', tones[i % 8]!).box(p, p * 1.38, 0.003, { x, y, z: -0.0385 }).mat('paper', i % 2 ? '#5a5f66' : '#c8553a').box(p * 0.7, 0.02, 0.002, { x, y: y + p * 1.1, z: -0.041 }).box(p * 0.7, 0.01, 0.002, { x, y: y + p * 0.6, z: -0.041 });
  }
}

/** Water dispenser, 1.15 m. */
export function dispenser(b: B): void {
  b.mat('plastic', '#eef0ef').box(0.36, 1.15, 0.38, { z: -0.2, round: 0.025 }).mat('plastic', '#1d2023').box(0.2, 0.34, 0.02, { y: 0.66, z: -0.392 }).box(0.24, 0.05, 0.02, { y: 1.06, z: -0.392 }).mat('steel').cylinder(0.012, 0.05, { x: -0.04, y: 0.86, z: -0.41, segments: 6 }).cylinder(0.012, 0.05, { x: 0.04, y: 0.86, z: -0.41, segments: 6 }).collideBox(0.38, 1.15, 0.42, { z: -0.2 });
}

/** Blue bin for paper and grey bin for the rest, side by side. */
export function bins(b: B): void {
  for (const [x, tone, lid] of [[0.2, '#2b56a5', '#1d3c78'], [-0.2, '#8d9195', '#55595d']] as const) {
    b.mat('plastic', tone).box(0.38, 0.66, 0.34, { x, z: -0.18, taper: 0.97 }).mat('plastic', lid).box(0.4, 0.07, 0.36, { x, y: 0.66, z: -0.18, bevel: 0.012 }).mat('black').box(0.2, 0.012, 0.14, { x, y: 0.726, z: -0.18 });
    b.mat('paper', '#dfe6ee').box(0.24, 0.26, 0.004, { x, y: 0.22, z: -0.352 }).mat('paper', tone).box(0.1, 0.13, 0.003, { x, y: 0.29, z: -0.355 }).mat('paper', '#dfe6ee').box(0.26, 0.05, 0.004, { x, y: 0.06, z: -0.352 });
  }
  b.collideBox(0.8, 0.75, 0.38, { z: -0.18 });
}

/** Bench of the lecture room, 2.2 m: slanted brown front, narrow top, grey steel feet, four seats fixed behind it. Students look to -Z. */
export function lectureDesk(b: B): void {
  b.mat('plastic', '#dcbca2').box(2.2, 0.026, 0.36, { y: 0.74, z: 0.02 }).mat('plastic', '#b98f75').at({ y: 0.36, z: -0.12, rx: 0.12 }, () => b.box(2.16, 0.38, 0.02));
  b.mat('metal-painted', '#84898d');
  for (const x of [-0.95, 0, 0.95]) b.box(0.05, 0.72, 0.09, { x, z: 0.02 }).box(0.06, 0.05, 0.62, { x, z: 0.2 }).box(0.04, 0.05, 0.5, { x, y: 0.4, z: 0.3 });
  for (let i = 0; i < 4; i++) b.mat('plastic', i % 4 === 1 ? '#b98a62' : '#dccdb0').box(0.44, 0.02, 0.36, { x: 0.81 - i * 0.54, y: 0.45, z: 0.5 }).box(0.44, 0.34, 0.02, { x: 0.81 - i * 0.54, y: 0.56, z: 0.72 });
  b.collideBox(2.2, 0.76, 0.3, { z: 0.02 });
}

/** Table football. */
export function tableFootball(b: B): void {
  b.mat('plastic', '#8f2547').box(1.4, 0.28, 0.74, { y: 0.62 }).mat('wood-light', '#8f979b').box(1.44, 0.03, 0.78, { y: 0.9 }).mat('plastic', '#3f8a4a').box(1.2, 0.01, 0.58, { y: 0.926 }).mat('metal-painted', '#d9dcdc');
  for (const x of [-0.62, 0.62]) for (const z of [-0.3, 0.3]) b.box(0.08, 0.62, 0.08, { x, z });
  for (let i = 0; i < 8; i++) {
    const x = -0.52 + i * 0.149;
    b.mat('chrome').box(0.014, 0.014, 1.2, { x, y: 0.985 }).mat('plastic', i % 2 ? '#c8322b' : '#2b56a5');
    for (const z of [-0.16, 0, 0.16]) b.box(0.028, 0.1, 0.03, { x, y: 0.935, z });
  }
  b.collideBox(1.44, 0.95, 0.8);
}

/** Glass fridge with rows of drinks. Back at z = 0. */
export function drinksFridge(b: B): void {
  b.mat('plastic', '#17191c').box(0.68, 1.95, 0.62, { z: -0.31 }).mat('led-white', '#dcebf2').box(0.56, 1.45, 0.01, { y: 0.28, z: -0.622 });
  const tones = ['#b8322a', '#d9822a', '#3f7a3a', '#2b56a5', '#e4e0d4', '#6a3a24'];
  for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) b.mat('plastic', tones[(i + r * 2) % 6]!).box(0.065, 0.2, 0.03, { x: -0.23 + i * 0.092, y: 0.3 + r * 0.285, z: -0.64 });
  b.collideBox(0.7, 1.95, 0.66, { z: -0.31 });
}
