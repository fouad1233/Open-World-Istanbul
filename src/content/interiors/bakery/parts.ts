import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;
const CRUST = ['#c17f38', '#b8732e', '#cc8d45'];

/** Turkish loaf, 0.34 m, slashed along its back. Lies along x on y = 0. */
export function loaf(b: B, tone = 0, l = 0.34): void {
  b.at({ rz: PI / 2, x: l / 2, y: 0.05 }, (c) => c.at({ s: [1, 1, 1.25] }, (k) => k.mat('food', CRUST[tone % 3]).lathe([[0, 0], [0.028, 0.02], [0.05, 0.08], [0.052, l / 2], [0.05, l - 0.08], [0.028, l - 0.02], [0, l]], { segments: 9 })));
  b.mat('food', '#ecd2a0').box(l * 0.62, 0.012, 0.018, { y: 0.094, ry: 0.06, bevel: 0.004 });
}

/** Ring of dough with sesame, 0.13 m across. */
export function simit(b: B, tone = 0): void {
  b.mat('food', ['#b5702c', '#a8622a', '#c07c34'][tone % 3]).torus(0.052, 0.014, { y: 0.014, segments: 11 });
}

/** Round flat bread with a finger pattern. */
export function pide(b: B): void {
  b.mat('food', '#c98a40').lathe([[0.13, 0], [0.145, 0.012], [0.135, 0.028], [0.1, 0.024], [0, 0.022]], { segments: 18 });
  b.mat('food', '#b06f2c');
  for (let i = -2; i <= 2; i++) b.box(0.2 - Math.abs(i) * 0.03, 0.004, 0.012, { y: 0.0235, z: i * 0.036 }).box(0.012, 0.004, 0.2 - Math.abs(i) * 0.03, { x: i * 0.036, y: 0.0235 });
}

/**
 * Stone oven in the back wall, 3.4 m wide, `h` high: brick arch, iron door swung open, loaves on the glowing floor inside.
 * Back at z = 0 with the vault behind it, face 0.6 m in front, front to -Z.
 */
export function oven(b: B, h: number): void {
  const w = 3.4, mw = 1.2, mh = 0.54, y0 = 0.95, d = 0.6;
  b.mat('ashlar-rough', '#a08f78').box(w, y0 - 0.06, d, { z: -d / 2, skip: 'k' }).mat('marble-grey', '#8f8c86').box(w + 0.06, 0.07, d + 0.16, { y: y0 - 0.07, z: -d / 2 - 0.04, bevel: 0.012 });
  for (const s of [-1, 1]) b.mat('brick-old').box((w - mw) / 2 - 0.2, h - y0, d, { x: s * ((w + mw) / 4 + 0.1), y: y0, z: -d / 2 });
  b.mat('brick-old').box(mw + 0.4, h - y0 - mh - 0.26, d, { y: y0 + mh + 0.26, z: -d / 2 });
  b.mat('brick', '#a4583f').arch(mw, mh, d + 0.05, { y: y0, z: -d / 2, shape: 'segmental', pier: 0.2, top: 0.26 - 0.12 });
  // Vault: low, black with soot, red at the back where the fire burns.
  const vd = 1.5;
  b.mat('brick-old', '#7a4a38').box(2.2, 0.05, vd, { y: y0 - 0.05, z: vd / 2, skip: 'blrfk' }).mat('brick-old', '#5a3529').box(2.2, 0.05, vd, { y: y0 + 0.62, z: vd / 2, skip: 'tlrfk' });
  b.quad([-1.1, y0, vd], [-1.1, y0, 0], [-1.1, y0 + 0.62, 0], [-1.1, y0 + 0.62, vd]).quad([1.1, y0, 0], [1.1, y0, vd], [1.1, y0 + 0.62, vd], [1.1, y0 + 0.62, 0]).mat('brick-old', '#8a4426').quad([1.1, y0, vd], [-1.1, y0, vd], [-1.1, y0 + 0.62, vd], [1.1, y0 + 0.62, vd]);
  for (let i = 0; i < 90; i++) b.mat(i % 4 ? 'led-amber' : 'black', i % 4 ? ['#f2701c', '#d9430f', '#ffa030'][i % 3] : undefined).box(b.random(0.04, 0.09), b.random(0.03, 0.08), b.random(0.04, 0.09), { x: 0.55 + b.random(-0.22, 0.5), y: y0, z: b.random(0.6, 1.4), ry: b.random(0, 3) });
  for (let i = 0; i < 5; i++) b.mat('bark', '#4a3a2c').at({ x: 0.7, y: y0 + 0.05 + (i % 2) * 0.07, z: 0.75 + i * 0.11, rz: PI / 2 + 0.1, ry: i * 0.5 }, (c) => c.cylinder(0.035, 0.55, { y: -0.27, segments: 7 }));
  for (let i = 0; i < 6; i++) b.mat('led-amber', i % 2 ? '#ff9a2c' : '#ffc14a').cone(0.05, 0.2 + (i % 3) * 0.07, { x: 0.45 + i * 0.09, y: y0 + 0.08, z: 1.0 + (i % 3) * 0.1, segments: 6 });
  for (let i = 0; i < 9; i++) b.at(-0.62 + (i % 3) * 0.34 - (i > 5 ? 0.1 : 0), y0, 0.18 + Math.floor(i / 3) * 0.3, (c) => loaf(c, i, 0.3));
  b.light([0.25, y0 + 0.36, 0.7], { color: '#ff7a2c', intensity: 11, range: 5, when: 'always' }).light([0, y0 + 0.3, -0.95], { color: '#ff9a4c', intensity: 3.6, range: 5.5, when: 'always' });
  // Iron door on its hinges, chain, thermometer, damper.
  b.at({ x: -mw / 2 - 0.03, y: y0, z: -d - 0.03, ry: 1.9 }, (c) => {
    c.mat('iron-black').box(mw * 0.98, mh + 0.03, 0.025, { x: mw * 0.49, bevel: 0.006 }).box(mw * 0.98, 0.04, 0.035, { x: mw * 0.49, y: 0.08 }).box(mw * 0.98, 0.04, 0.035, { x: mw * 0.49, y: mh - 0.1 }).mat('steel').tube([[mw * 0.85, 0.2, 0.02], [mw * 0.85, 0.22, 0.07], [mw * 0.85, 0.32, 0.07], [mw * 0.85, 0.34, 0.02]], 0.01, { segments: 6 });
  });
  b.at({ x: 0.98, y: y0 + 0.62, z: -d - 0.005, rx: -PI / 2 }, (c) => c.mat('brass').cylinder(0.095, 0.03, { segments: 20 }).mat('white').cylinder(0.08, 0.032, { segments: 20 }).ring(9, 0.06, (k) => k.mat('black').box(0.005, 0.002, 0.014, { y: 0.032 }), { start: 0.6, sweep: 5 }).mat('plastic', '#c3281f').box(0.006, 0.003, 0.075, { x: 0.02, y: 0.033, z: -0.018, ry: -0.7 }));
  b.mat('iznik').box(0.5, 0.25, 0.012, { x: 0, y: y0 + 0.98, z: -d - 0.006 });
  b.collideBox(w, h, d + 0.1, { z: -d / 2 });
}

/** Slanting racks full of loaves, 1.5 m wide. Back at z = 0. */
export function breadRack(b: B, w: number): void {
  b.mat('wood-light', '#a67c50');
  for (const s of [-1, 1]) b.box(0.035, 2.05, 0.44, { x: s * (w / 2 - 0.0175), z: -0.22 });
  b.box(w, 0.04, 0.46, { y: 2.05, z: -0.22, bevel: 0.006 }).box(w - 0.06, 0.4, 0.42, { z: -0.22 });
  for (let r = 0; r < 4; r++) b.at({ y: 0.6 + r * 0.38, z: -0.06, rx: -0.3 }, (c) => {
    c.mat('wood-light', '#a67c50');
    for (let i = 0; i < 6; i++) c.box(w - 0.07, 0.016, 0.035, { z: -i * 0.068 });
    c.box(w - 0.07, 0.045, 0.016, { z: -0.375 });
    const n = Math.floor((w - 0.1) / 0.125);
    for (let i = 0; i < n; i++) if (r !== 1 || i < n * 0.6) c.at({ x: -w / 2 + 0.11 + i * 0.125, y: 0.016, z: -0.18, ry: PI / 2 + b.random(-0.06, 0.06) }, (k) => loaf(k, i + r));
  });
  b.collideBox(w, 2, 0.46, { z: -0.23 });
}

/** Counter with a glass case: simit in piles, poğaça, açma, börek; scales and till on top. Front to -Z. */
export function bakeryCounter(b: B, w: number): void {
  const d = 0.7, h = 1.0;
  b.mat('wood-light', '#a67c50').box(w, 0.5, d - 0.06, { y: 0.08 }).mat('iron-black').box(w - 0.06, 0.08, d - 0.14).mat('marble', '#ece6d8').box(w + 0.04, 0.03, d, { y: 0.56, bevel: 0.006 });
  const n = Math.round(w / 0.55);
  for (let i = 0; i < n; i++) b.mat('wood-light', '#8f6740').box(w / n - 0.08, 0.38, 0.016, { x: -w / 2 + (w * (i + 0.5)) / n, y: 0.13, z: -d / 2 + 0.026, bevel: 0.008 });
  b.mat('wood-light', '#a67c50').box(w + 0.04, 0.035, 0.42, { y: h, z: 0.15, bevel: 0.006 });
  for (const s of [-1, 1]) b.box(0.03, h - 0.59, 0.03, { x: s * (w / 2 - 0.02), y: 0.59, z: -0.05 }).box(0.03, h - 0.59, 0.03, { x: s * (w / 2 - 0.02), y: 0.59, z: 0.32 });
  b.mat('glass', '#e4eeec').quad([w / 2, 0.59, -d / 2 + 0.03], [-w / 2, 0.59, -d / 2 + 0.03], [-w / 2, h + 0.02, -0.06], [w / 2, h + 0.02, -0.06]).mat('led-white', '#ffe2b0').box(w - 0.1, 0.012, 0.02, { y: h - 0.014, z: 0.0 });
  for (let i = 0; i < n; i++) b.at(-w / 2 + (w * (i + 0.5)) / n, 0.592, 0.02, (c) => {
    c.mat('steel').box(w / n - 0.05, 0.012, 0.5);
    const kind = i % 4;
    for (let k = 0; k < (kind ? 15 : 24); k++) {
      const x = -0.17 + (k % 4) * 0.115 + (kind ? 0 : b.random(-0.01, 0.01)), z = -0.18 + (Math.floor(k / 4) % 4) * 0.12;
      if (kind === 0) c.at({ x: -0.17 + (k % 4) * 0.115, y: 0.012 + Math.floor(k / 12) * 0.026, z: -0.17 + (Math.floor(k / 4) % 3) * 0.13, rx: b.random(-0.1, 0.1), ry: k }, (t) => simit(t, k));
      else if (kind === 1) c.mat('food', '#c98a3c').sphere(0.045, { x, y: 0.008, z, squash: 0.7, segments: 9 }).mat('black', '#2a211b').sphere(0.006, { x, y: 0.068, z, segments: 4 });
      else if (kind === 2) c.at({ x, y: 0.012, z, ry: k }, (t) => t.mat('food', '#d69a48').torus(0.036, 0.021, { y: 0.02, segments: 9 }));
      else c.mat('food', k % 2 ? '#d6a04e' : '#c98c3c').box(0.09, 0.045, 0.09, { x, y: 0.012, z, ry: b.random(-0.1, 0.1), bevel: 0.008 });
    }
  });
  // Scales with a brass dish.
  b.at(w / 2 - 0.35, h + 0.035, 0.15, (c) => c.mat('metal-painted', '#b7372c').box(0.3, 0.14, 0.22, { bevel: 0.02, taper: [0.8, 0.7] }).mat('white').box(0.18, 0.08, 0.012, { y: 0.03, z: -0.105 }).mat('brass').cylinder(0.02, 0.05, { y: 0.14, segments: 8 }).lathe([[0.05, 0.19], [0.14, 0.215], [0.136, 0.22], [0, 0.195]], { segments: 18 }));
  b.collideBox(w, h + 0.05, d);
}

/** Wooden dough table with resting dough, flour, scraper and rolling pin. Centred. */
export function doughTable(b: B): void {
  const w = 1.7, d = 0.8, h = 0.86;
  b.mat('wood-light', '#b98d5e').box(w, 0.06, d, { y: h - 0.06, bevel: 0.008 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.08, h - 0.06, 0.08, { x: x * (w / 2 - 0.1), z: z * (d / 2 - 0.1) });
  b.box(w - 0.2, 0.03, d - 0.2, { y: 0.2 }).mat('white', '#f7f2e6').box(w * 0.6, 0.003, d * 0.7, { x: -0.2, y: h, ry: 0.05 });
  for (let i = 0; i < 12; i++) b.mat('food', '#f1e4c6').sphere(0.06, { x: -0.62 + (i % 4) * 0.17, y: h, z: -0.22 + Math.floor(i / 4) * 0.2, squash: 0.62, segments: 10 });
  b.at({ x: 0.3, y: h + 0.025, z: -0.1, ry: 0.4, rz: PI / 2 }, (c) => c.mat('wood-light').cylinder(0.025, 0.5, { y: -0.25, segments: 9 }));
  b.mat('steel').lathe([[0.12, 0], [0.17, 0.12], [0.165, 0.12], [0, 0.03]], { x: 0.58, y: h, z: 0.12, segments: 16 }).mat('white', '#f7f2e6').cylinder(0.155, 0.004, { x: 0.58, y: h + 0.095, z: 0.12, segments: 16 }).mat('steel').box(0.12, 0.1, 0.003, { x: 0.1, y: h, z: 0.24, ry: 0.6 });
  b.collideBox(w, h, d);
}

/** A stack of flour sacks, slumped, one open. */
export function sacks(b: B): void {
  const sack = (x: number, y: number, z: number, ry: number): void => void b.at({ x, y, z, ry }, (c) => c.mat('fabric', '#e6dcc4').box(0.78, 0.2, 0.46, { round: 0.085 }).mat('paper', '#a63427').box(0.3, 0.003, 0.05, { y: 0.199 }).box(0.22, 0.003, 0.03, { y: 0.199, z: 0.09 }));
  sack(0, 0, 0, 0.03);
  sack(0.02, 0.185, 0.01, -0.06);
  sack(-0.03, 0.37, 0, 0.05);
  sack(0.0, 0.555, 0, -0.03);
  b.at(0.68, 0, 0.02, (c) => c.mat('fabric', '#e6dcc4').lathe([[0.2, 0], [0.25, 0.1], [0.24, 0.42], [0.27, 0.5], [0.23, 0.52], [0.2, 0.46], [0, 0.46]], { segments: 14 }).mat('white', '#f7f2e6').sphere(0.2, { y: 0.42, squash: 0.35, segments: 12 }).mat('metal-plate').box(0.09, 0.05, 0.16, { x: 0.04, y: 0.5, z: -0.06, ry: 0.5, bevel: 0.01 }).mat('wood-light').box(0.025, 0.025, 0.14, { x: 0.1, y: 0.53, z: -0.17, ry: 0.5 }));
  b.collideBox(0.8, 0.75, 0.48).collideCylinder(0.26, 0.5, { x: 0.68 });
}

/** Long wooden shovels leaning at a wall, back at z = 0. */
export function peels(b: B): void {
  for (const [x, l, a] of [[-0.18, 2.35, 0.07], [0.05, 2.5, -0.05], [0.26, 2.2, 0.03]] as const) b.at({ x, z: -0.28, rx: 0.11, rz: a }, (c) => c.mat('wood-light', '#b98d5e').cylinder(0.017, l - 0.5, { segments: 7 }).box(0.24, 0.52, 0.018, { y: l - 0.55, bevel: 0.006 }));
}
