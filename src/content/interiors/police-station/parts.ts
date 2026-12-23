import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;
const BLUE = '#1f3f6e', STEEL = '#7f8b93';

/** High desk of the officer on duty on a step, `w` wide. Front to -Z. */
export function dutyDesk(b: B, w: number): void {
  b.mat('wood-dark', '#5a3b26').box(w, 1.14, 0.08, { z: -0.4, bevel: 0.01 }).box(0.08, 1.14, 0.85, { x: -w / 2 + 0.04 }).box(0.08, 1.14, 0.85, { x: w / 2 - 0.04 }).mat('wood-dark', '#6b4830').box(w + 0.08, 0.045, 0.34, { y: 1.14, z: -0.34, bevel: 0.012 }).box(w - 0.1, 0.035, 0.7, { y: 0.8 });
  const n = Math.round(w / 0.62);
  for (let i = 0; i < n; i++) b.mat('wood-dark', '#6b4830').box(w / n - 0.12, 0.82, 0.02, { x: -w / 2 + (w * (i + 0.5)) / n, y: 0.16, z: -0.446, bevel: 0.012 });
  b.mat('metal-painted', BLUE).box(w + 0.01, 0.12, 0.09, { z: -0.402 }).mat('brass').box(w, 0.012, 0.004, { y: 1.09, z: -0.443 });
  b.at({ x: -w * 0.28, y: 0.835, z: 0.0, ry: PI + 0.15 }, screen);
  b.at({ x: w * 0.1, y: 0.835, z: 0.02, ry: PI - 0.1 }, screen);
  // Radio set, stamp pad, papers, handcuffs for show.
  b.at({ x: w * 0.36, y: 0.835, z: -0.05, ry: PI }, (c) => {
    c.mat('iron-black').box(0.34, 0.13, 0.26, { bevel: 0.01 }).mat('led-green').box(0.1, 0.03, 0.004, { x: -0.07, y: 0.075, z: -0.132 }).mat('steel').at({ x: 0.1, y: 0.065, z: -0.13, rx: -PI / 2 }, (k) => k.cylinder(0.024, 0.02, { segments: 12 })).mat('iron-black').tube([[0.12, 0.12, 0.05], [0.12, 0.3, 0.02], [0.05, 0.36, -0.1]], 0.007, { segments: 5 }).sphere(0.02, { x: 0.05, y: 0.34, z: -0.11, segments: 8 });
  });
  for (let i = 0; i < 6; i++) b.mat('paper').box(0.21, 0.003, 0.297, { x: -w * 0.02 + (i % 2) * 0.01, y: 1.185 + i * 0.003, z: -0.34, ry: 1.5 + i * 0.05 });
  b.mat('steel').torus(0.036, 0.005, { x: 0.32, y: 1.187, z: -0.36, segments: 16 }).torus(0.036, 0.005, { x: 0.42, y: 1.187, z: -0.33, segments: 16 }).box(0.03, 0.006, 0.008, { x: 0.37, y: 1.187, z: -0.345, ry: -0.3 });
  b.collideBox(w, 1.2, 0.9);
}

/** Flat screen with keyboard and mouse, looks to -Z. */
export function screen(b: B): void {
  b.mat('iron-black').box(0.22, 0.015, 0.18, { bevel: 0.004 }).box(0.04, 0.14, 0.02, { z: 0.03 }).at({ y: 0.11, rx: -0.08 }, (c) => c.box(0.52, 0.31, 0.02, { bevel: 0.005 }).mat('led-white', '#3f6f9c').box(0.49, 0.27, 0.004, { y: 0.02, z: -0.012 }).mat('led-white', '#cfe0ee').box(0.2, 0.18, 0.002, { x: -0.1, y: 0.06, z: -0.015 }).box(0.16, 0.012, 0.002, { x: 0.12, y: 0.21, z: -0.015 }).box(0.16, 0.012, 0.002, { x: 0.12, y: 0.18, z: -0.015 }).box(0.12, 0.012, 0.002, { x: 0.1, y: 0.15, z: -0.015 }));
  b.mat('plastic', '#2b2e33').box(0.42, 0.016, 0.14, { z: -0.24, bevel: 0.004 }).box(0.06, 0.026, 0.1, { x: 0.29, z: -0.23, round: 0.012 });
}

/** Steel desk with drawers, files, mug and lamp. Officer sits at +Z. Centred. */
export function officeDesk(b: B, busy: number): void {
  b.mat('wood-light', '#b8935f').box(1.6, 0.035, 0.8, { y: 0.72, bevel: 0.006 }).mat('metal-painted', STEEL).box(0.42, 0.7, 0.7, { x: 0.55 }).box(0.04, 0.72, 0.72, { x: -0.75 }).box(1.1, 0.4, 0.02, { x: -0.18, y: 0.3, z: -0.3 });
  for (let i = 0; i < 3; i++) b.mat('metal-painted', '#93a0a8').box(0.38, 0.2, 0.014, { x: 0.55, y: 0.05 + i * 0.22, z: 0.356, bevel: 0.004 }).mat('steel').box(0.12, 0.014, 0.016, { x: 0.55, y: 0.17 + i * 0.22, z: 0.368 });
  b.at({ x: -0.22, y: 0.755, z: -0.08, ry: PI + 0.2 }, screen);
  for (let i = 0; i < 5 + busy * 4; i++) b.mat('paper', i % 4 ? '#f1ead6' : ['#d98a5a', '#5f7f9f', '#e0c04a'][i % 3]).box(0.22, 0.012, 0.3, { x: 0.58 + b.random(-0.015, 0.015), y: 0.755 + i * 0.012, z: -0.12, ry: b.random(-0.12, 0.12) });
  b.at(0.3, 0.755, 0.2, (c) => c.mat('glass', '#e4eeec').lathe([[0.022, 0], [0.026, 0.02], [0.019, 0.05], [0.027, 0.085]], { segments: 10 }).mat('food', '#8f3a14').cylinder(0.02, 0.055, { y: 0.006, segments: 9 }).mat('white').cylinder(0.045, 0.006, { segments: 14 }));
  b.collideBox(1.6, 0.8, 0.8);
}

/** Swivel chair, seat 0.48 m, looks to -Z. */
export function swivel(b: B): void {
  b.mat('iron-black').ring(5, 0, (c) => c.at({ ry: 0 }, (k) => k.box(0.04, 0.03, 0.28, { y: 0.06, z: -0.15 }).sphere(0.03, { z: -0.28, segments: 7 }))).cylinder(0.025, 0.36, { y: 0.08, segments: 9 }).mat('fabric', '#2b3440').box(0.48, 0.08, 0.46, { y: 0.42, round: 0.035 }).at({ y: 0.52, z: 0.23, rx: 0.12 }, (c) => c.box(0.44, 0.52, 0.07, { round: 0.03 }));
}

/** Bars, `w` long along x, 2.4 m high; `from`..`to` stays open for the door. */
export function bars(b: B, w: number, from: number, to: number): void {
  b.mat('metal-painted', '#4d565c');
  for (const y of [0.08, 1.15, 2.36]) for (const [a, e] of [[-w / 2, from], [to, w / 2]] as const) if (e - a > 0.05 && y < 2) b.box(e - a, 0.05, 0.03, { x: (a + e) / 2, y });
  b.box(w, 0.06, 0.05, { y: 2.36 });
  for (let x = -w / 2 + 0.05; x < w / 2; x += 0.115) if (x < from - 0.02 || x > to + 0.02) b.cylinder(0.011, 2.4, { x, segments: 7 });
  for (const x of [from, to]) b.box(0.06, 2.4, 0.06, { x });
  for (const [a, e] of [[-w / 2, from], [to, w / 2]] as const) if (e - a > 0.05) b.collideBox(e - a, 2.4, 0.08, { x: (a + e) / 2 });
}

/** Barred door, hinge at x = 0, `w` wide to +X; origin on the floor. */
export function barDoor(b: B, w: number): void {
  b.mat('metal-painted', '#5d686f');
  for (const y of [0.06, 1.05, 2.24]) b.box(w - 0.06, 0.05, 0.035, { x: w / 2, y });
  for (const x of [0.045, w - 0.045]) b.box(0.05, 2.23, 0.035, { x, y: 0.06 });
  for (let x = 0.15; x < w - 0.1; x += 0.115) b.cylinder(0.011, 2.2, { x, y: 0.07, segments: 7 });
  b.box(0.12, 0.2, 0.06, { x: w - 0.08, y: 0.98 }).mat('brass').box(0.03, 0.06, 0.066, { x: w - 0.08, y: 1.05 });
}

/** Lockers in a row, back at z = 0. */
export function lockers(b: B, n: number): void {
  const w = 0.4;
  for (let i = 0; i < n; i++) b.at(-((n - 1) * w) / 2 + i * w, 0, 0, (c) => {
    c.mat('metal-painted', '#5b7690').box(w, 1.85, 0.48, { z: -0.24 }).mat('metal-painted', '#6d8aa6').box(w - 0.03, 1.76, 0.014, { y: 0.05, z: -0.486, bevel: 0.005 }).mat('iron-black');
    for (let k = 0; k < 4; k++) c.box(0.18, 0.01, 0.004, { y: 1.55 + k * 0.035, z: -0.4945 });
    c.mat('steel').box(0.02, 0.09, 0.02, { x: 0.13, y: 0.95, z: -0.5 }).mat('white').box(0.08, 0.03, 0.003, { x: -0.07, y: 1.44, z: -0.4945 });
  });
  b.collideBox(n * w, 1.85, 0.5, { z: -0.25 });
}

/** Cork board with notices; back at z = 0. */
export function board(b: B, w: number, h: number): void {
  b.mat('wood-light', '#8f6740').box(w, h, 0.03, { z: -0.015, bevel: 0.006 }).mat('bark', '#c29a6a').box(w - 0.08, h - 0.08, 0.004, { y: 0.04, z: -0.031 });
  for (let i = 0; i < 7; i++) b.at({ x: -w / 2 + 0.25 + (i % 4) * ((w - 0.5) / 3), y: i > 3 ? 0.1 : h / 2 + 0.04, z: -0.034, rz: b.random(-0.06, 0.06) }, (c) => {
    c.mat('paper', i % 3 ? '#f4eedc' : '#e8d9a8').box(0.26, 0.34, 0.002).mat('paper', '#3a3a3a').box(0.2, 0.035, 0.001, { y: 0.285, z: -0.0015 }).mat('paper', ['#8fa3ad', '#b09a7a', '#a88f8f'][i % 3]).box(0.15, 0.15, 0.001, { y: 0.11, z: -0.0015 }).mat('paper', '#7a7468');
    for (let k = 0; k < 3; k++) c.box(0.19, 0.008, 0.001, { y: 0.03 + k * 0.022, z: -0.0015 });
    c.mat('plastic', '#c8322b').sphere(0.01, { y: 0.32, z: -0.006, segments: 6 });
  });
}

/** Flag on a pole with a gilded tip, cloth hanging in folds. */
export function flag(b: B): void {
  b.mat('wood-dark').cylinder(0.18, 0.06, { segments: 18 }).cylinder(0.016, 2.3, { y: 0.05, segments: 9 }).mat('gold').cone(0.03, 0.12, { y: 2.35, segments: 10 }).mat('fabric', '#c4161c');
  const n = 12;
  for (let i = 0; i < n; i++) {
    const p = (k: number, low: number): readonly [number, number, number] => [0.02 + (k / n) * (low ? 0.4 : 0.52), low ? 0.95 - (k / n) * 0.2 : 2.28 - (k / n) ** 1.5 * 0.42, Math.sin(k * 1.35) * 0.05 * (0.4 + k / n)];
    b.quad(p(i + 1, 1), p(i, 1), p(i, 0), p(i + 1, 0)).quad(p(i, 1), p(i + 1, 1), p(i + 1, 0), p(i, 0));
  }
}
