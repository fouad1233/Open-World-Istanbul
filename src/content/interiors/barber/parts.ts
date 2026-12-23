import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;

/** Hydraulic barber's chair, seat at 0.55 m, looks to -Z. */
export function barberChair(b: B, tone: string): void {
  b.mat('chrome').lathe([[0.32, 0], [0.31, 0.025], [0.1, 0.05], [0.06, 0.09], [0.055, 0.36]], { segments: 26 }).box(0.42, 0.04, 0.42, { y: 0.36 });
  b.mat('leather', tone).box(0.54, 0.15, 0.52, { y: 0.4, z: -0.02, round: 0.05 }).at({ y: 0.5, z: 0.25, rx: 0.2 }, (c) => {
    c.box(0.52, 0.56, 0.12, { round: 0.05 }).mat('chrome').box(0.05, 0.2, 0.03, { y: 0.54, z: 0.02 }).mat('leather', tone).box(0.27, 0.15, 0.09, { y: 0.63, round: 0.035 });
    for (const y of [0.18, 0.36]) for (const x of [-0.13, 0, 0.13]) c.mat('leather', '#2a1512').sphere(0.013, { x, y, z: -0.062, segments: 6 });
  });
  for (const s of [-1, 1]) {
    b.mat('chrome').tube([[s * 0.29, 0.45, 0.2], [s * 0.31, 0.74, 0.18], [s * 0.31, 0.74, -0.2], [s * 0.29, 0.45, -0.22]], 0.016, { elbow: 0.05, segments: 7 }).mat('leather', tone).box(0.085, 0.05, 0.36, { x: s * 0.31, y: 0.735, round: 0.02 });
    b.mat('chrome').tube([[s * 0.17, 0.42, -0.26], [s * 0.17, 0.2, -0.46], [s * 0.17, 0.15, -0.6]], 0.012, { segments: 6 });
  }
  b.mat('metal-plate').at({ y: 0.14, z: -0.58, rx: 0.35 }, (c) => c.box(0.4, 0.02, 0.2, { bevel: 0.005 })).mat('chrome').tube([[0.33, 0.12, 0.14], [0.42, 0.14, 0.2], [0.46, 0.2, 0.22]], 0.01, { segments: 6 });
  b.collideBox(0.6, 0.5, 0.56).collideBox(0.54, 1.1, 0.16, { z: 0.3 });
}

/** Working place at the mirror, 1.7 m wide: marble shelf, basin, bottles, brushes, towel steamer. Back at z = 0. */
export function station(b: B, basin: boolean): void {
  const w = 1.66, h = 0.86;
  b.mat('wood-dark', '#5b3422').box(w, 0.62, 0.36, { y: 0.2, z: -0.19, bevel: 0.006 }).mat('marble', '#ece7dc').box(w + 0.04, 0.035, 0.44, { y: h - 0.035, z: -0.22, bevel: 0.008 }).box(w + 0.04, 0.12, 0.02, { y: h, z: -0.01 });
  for (const x of [-0.55, 0, 0.55]) b.mat('wood-dark', '#6f4329').box(0.5, 0.25, 0.016, { x, y: 0.51, z: -0.376, bevel: 0.006 }).box(0.5, 0.25, 0.016, { x, y: 0.23, z: -0.376, bevel: 0.006 }).mat('brass').sphere(0.013, { x, y: 0.63, z: -0.395, segments: 7 }).sphere(0.013, { x, y: 0.35, z: -0.395, segments: 7 });
  b.mat('wood-dark', '#5b3422').box(1.24, 0.05, 0.035, { y: 1.02, z: -0.018, bevel: 0.01 }).box(1.24, 0.08, 0.05, { y: 2.06, z: -0.025, bevel: 0.015 });
  for (const s of [-1, 1]) b.box(0.06, 1.05, 0.035, { x: s * 0.59, y: 1.03, z: -0.018, bevel: 0.01 }).mat('brass').cylinder(0.03, 0.05, { x: s * 0.7, y: 1.6, z: -0.05, segments: 10 }).mat('led-white', '#ffe8c6').sphere(0.065, { x: s * 0.7, y: 1.64, z: -0.05, segments: 14 }).mat('wood-dark', '#5b3422');
  b.mat('chrome', '#e9eff2').box(1.13, 1.02, 0.012, { y: 1.05, z: -0.01 });
  if (basin) {
    b.mat('white', '#f4f3ee').lathe([[0.1, 0.02], [0.2, 0.07], [0.215, 0.1], [0.2, 0.1], [0.12, 0.045], [0, 0.035]], { y: h - 0.02, z: -0.24, segments: 24 }).mat('chrome').tube([[0, h, -0.05], [0, h + 0.17, -0.06], [0, h + 0.2, -0.13], [0, h + 0.16, -0.17]], 0.012, { segments: 7 });
  }
  // Bottles: cologne, tonic, powder; brush in its bowl; combs in blue liquid; clippers.
  for (let i = 0; i < 7; i++) {
    const x = (basin ? -0.78 : -0.7) + i * 0.075, tone = ['#d9e6a0', '#8fc3dc', '#e2b45a', '#c9e0d2'][i % 4]!, tall = 0.13 + (i % 3) * 0.03;
    b.mat('glass', tone).lathe([[0.026, 0], [0.029, tall * 0.6], [0.011, tall * 0.8], [0.011, tall]], { x, y: h, z: -0.12 - (i % 2) * 0.07, segments: 9 }).mat(i % 2 ? 'gold' : 'plastic', i % 2 ? undefined : '#22384f').cylinder(0.013, 0.025, { x, y: h + tall, z: -0.12 - (i % 2) * 0.07, segments: 8 });
  }
  b.at(0.36, h, -0.16, (c) => {
    c.mat('glass', '#3f7fc4').cylinder(0.034, 0.15, { segments: 12 });
    for (let i = 0; i < 4; i++) c.mat('black').at({ x: -0.015 + i * 0.01, y: 0.02, rz: (i - 1.5) * 0.1 }, (k) => k.box(0.005, 0.19, 0.024));
  });
  b.at(0.5, h, -0.2, (c) => c.mat('steel').lathe([[0.03, 0], [0.055, 0.04], [0.05, 0.04], [0, 0.015]], { segments: 14 }).mat('white').sphere(0.04, { y: 0.015, squash: 0.7, segments: 9 }).at({ x: 0.03, y: 0.05, rz: -0.9 }, (k) => k.mat('wood-dark').cylinder(0.011, 0.06, { segments: 8 }).mat('white', '#e6dcc4').cylinder(0.012, 0.05, { y: 0.06, top: 0.022, segments: 9 })));
  b.at({ x: 0.68, y: h, z: -0.2, ry: 0.3 }, (c) => c.mat('black').box(0.045, 0.04, 0.17, { round: 0.015 }).mat('steel').box(0.045, 0.012, 0.03, { y: 0.03, z: -0.09 }).cable([0, 0.02, 0.085], [0.05, 0.0, 0.18], 0.0, 0.004, 4));
  b.collideBox(w, 0.9, 0.44, { z: -0.22 });
}

/** Red, white and blue pole that turns in a glass tube, back at z = 0; the turning part is the node `pole`. */
export function pole(b: B): void {
  b.mat('chrome').box(0.05, 0.05, 0.12, { y: 0.1, z: -0.06 }).box(0.05, 0.05, 0.12, { y: 0.62, z: -0.06 });
  for (const y of [0, 0.7]) b.mat('chrome').cylinder(0.095, 0.05, { y, z: -0.16, segments: 18 });
  b.sphere(0.075, { y: 0.74, z: -0.16, segments: 14 }).mat('glass', '#e4eeec').cylinder(0.088, 0.65, { y: 0.05, z: -0.16, segments: 18, caps: false });
  b.node('pole', [0, 0.05, -0.16], (c) => {
    const n = 12, turns = 24;
    for (let i = 0; i < turns; i++) for (let k = 0; k < n; k++) {
      const p = (kk: number, ii: number): readonly [number, number, number] => [Math.sin((kk / n + ii / turns) * PI * 2) * 0.07, (ii / turns) * 0.65, -Math.cos((kk / n + ii / turns) * PI * 2) * 0.07];
      c.mat('led-white', ['#f4f1ea', '#c8322b', '#f4f1ea', '#23569a'][Math.floor(k / 1.5) % 4]!).quad(p(k + 1, i), p(k, i), p(k, i + 1), p(k + 1, i + 1));
    }
  });
}
