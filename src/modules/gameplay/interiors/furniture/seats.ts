import type { ModelBuilderApi } from '@contracts';
import type { Look } from './index.ts';

type B = ModelBuilderApi;

/** Deep sofa, back at z = 0: soft seat cushions, rolled arms, loose cushions, a crocheted throw over the back. */
export function sofa(b: B, { w = 2, color = '#7c2f2c', color2 = '#d9b26a' }: Look): void {
  const d = 0.88, n = Math.max(1, Math.round((w - 0.4) / 0.75)), each = (w - 0.44) / n;
  b.mat('fabric', color).box(w - 0.1, 0.26, d - 0.06, { y: 0.12, z: -d / 2, round: 0.05 }).box(w - 0.2, 0.62, 0.24, { y: 0.3, z: -0.14, round: 0.09 });
  for (const s of [-1, 1]) b.box(0.22, 0.44, d, { x: s * (w / 2 - 0.11), y: 0.12, z: -d / 2, round: 0.09 });
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.22 + each * (i + 0.5);
    b.box(each - 0.015, 0.17, 0.64, { x, y: 0.34, z: -0.55, round: 0.06 }).at({ x, y: 0.47, z: -0.24, rx: 0.16 }, (c) => c.box(each - 0.03, 0.42, 0.17, { round: 0.07 }));
  }
  for (const s of [-1, 1]) b.at({ x: s * (w / 2 - 0.4), y: 0.5, z: -0.45, rx: 0.45, ry: s * 0.25, rz: s * 0.1 }, (c) => c.mat('kilim').box(0.42, 0.42, 0.13, { round: 0.06 }));
  b.mat('fabric', color2).box(0.62, 0.012, 0.32, { x: -w * 0.12, y: 0.925, z: -0.14, bevel: 0.003 }).box(0.62, 0.34, 0.012, { x: -w * 0.12, y: 0.59, z: -0.275 });
  for (let i = 0; i < 12; i++) b.box(0.012, 0.05, 0.006, { x: -w * 0.12 - 0.3 + i * 0.054, y: 0.545, z: -0.277 });
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [-0.1, -d + 0.1]) b.mat('wood-dark').cylinder(0.022, 0.12, { x, z, segments: 8, top: 0.03 });
  b.collideBox(w, 0.46, d, { z: -d / 2 }).collideBox(w, 0.95, 0.3, { z: -0.15 });
}

/** Berjer: wing chair with buttoned back and turned legs. */
export function armchair(b: B, { color = '#35605a' }: Look): void {
  const d = 0.8;
  b.mat('fabric', color).box(0.66, 0.2, 0.62, { y: 0.22, z: -0.42, round: 0.05 }).box(0.52, 0.15, 0.56, { y: 0.36, z: -0.45, round: 0.06 });
  b.at({ y: 0.36, z: -0.18, rx: 0.13 }, (c) => c.box(0.6, 0.72, 0.17, { round: 0.08 }));
  for (const s of [-1, 1]) {
    b.box(0.13, 0.36, 0.58, { x: s * 0.33, y: 0.28, z: -0.42, round: 0.06 }).at({ x: s * 0.31, y: 0.62, z: -0.27, ry: s * 0.2 }, (c) => c.box(0.09, 0.4, 0.26, { round: 0.045 }));
    for (const y of [0.62, 0.82]) b.mat('fabric', '#22403c').sphere(0.013, { x: s * 0.12, y, z: -0.305 + (y - 0.62) * 0.13, segments: 7 }).mat('fabric', color);
    for (const z of [-0.18, -0.68]) b.mat('wood-dark').cylinder(0.016, 0.22, { x: s * 0.27, z, segments: 8, top: 0.028 }).mat('fabric', color);
  }
  b.collideBox(0.78, 0.44, d, { z: -d / 2 }).collideBox(0.7, 1.05, 0.26, { z: -0.15 });
}

/** Bentwood café chair with a woven seat, centred, back towards +Z. */
export function chair(b: B, { color = '#6b4329', color2 }: Look): void {
  b.mat('wood-dark', color).cylinder(0.2, 0.025, { y: 0.44, segments: 22 });
  if (color2) b.mat('fabric', color2).cylinder(0.185, 0.035, { y: 0.462, segments: 20, top: 0.165 });
  else b.mat('canvas-awning', '#c9a56a').cylinder(0.165, 0.006, { y: 0.463, segments: 20 });
  for (const s of [-1, 1]) {
    b.mat('wood-dark', color).tube([[s * 0.14, 0.44, -0.13], [s * 0.17, 0, -0.17]], 0.014, { segments: 7 });
    b.tube([[s * 0.19, 0, 0.21], [s * 0.165, 0.45, 0.15], [s * 0.165, 0.75, 0.2], [s * 0.12, 0.87, 0.225], [0, 0.9, 0.23]], 0.013, { segments: 7 });
    b.tube([[s * 0.09, 0.46, 0.15], [s * 0.09, 0.68, 0.19], [s * 0.05, 0.77, 0.205], [0, 0.79, 0.21]], 0.009, { segments: 6 });
  }
  b.torus(0.155, 0.008, { y: 0.2, segments: 18 });
  b.collideBox(0.38, 0.46, 0.38);
}

/** Low stool with a kilim top. */
export function stool(b: B, _: Look): void {
  b.mat('kilim').box(0.4, 0.1, 0.4, { y: 0.32, round: 0.035 }).mat('wood-dark').box(0.36, 0.04, 0.36, { y: 0.29 });
  for (const x of [-0.14, 0.14]) for (const z of [-0.14, 0.14]) b.tube([[x, 0.3, z], [x * 1.25, 0, z * 1.25]], 0.017, { segments: 7 });
  b.collideBox(0.38, 0.4, 0.38);
}

/** Sedir: the long bench under the windows, with bolsters in kilim. Back at z = 0. */
export function divan(b: B, { w = 2.6, color = '#a8432f' }: Look): void {
  const d = 0.78;
  b.mat('wood-dark', '#6d4630').box(w, 0.3, d - 0.04, { z: -d / 2, bevel: 0.008 }).mat('fabric', color).box(w - 0.02, 0.16, d, { y: 0.29, z: -d / 2, round: 0.05 });
  // White lace hem over the front board.
  b.mat('fabric', '#f4efe2').box(w - 0.04, 0.012, d - 0.02, { y: 0.45, z: -d / 2 }).box(w - 0.04, 0.13, 0.006, { y: 0.325, z: -d - 0.003 });
  for (let i = 0; i < (w - 0.1) / 0.1; i++) b.at({ x: -w / 2 + 0.09 + i * 0.1, y: 0.325, z: -d - 0.003, rx: -Math.PI / 2 }, (c) => c.cylinder(0.05, 0.006, { segments: 8, start: 0, sweep: Math.PI }));
  const n = Math.round(w / 0.62);
  for (let i = 0; i < n; i++) b.at({ x: -w / 2 + (w * (i + 0.5)) / n, y: 0.47, z: -0.12, rx: 0.2 }, (c) => c.mat('kilim').box(w / n - 0.03, 0.4, 0.15, { round: 0.06 }));
  b.collideBox(w, 0.46, d, { z: -d / 2 });
}

/** Bed with the head at z = 0. */
export function bed(b: B, { w = 1.6, color = '#7a4e31', color2 = '#4f6f8c' }: Look): void {
  const l = 2.06, top = 0.52;
  b.mat('wood-dark', color).box(w + 0.1, 1.1, 0.06, { z: -0.03, bevel: 0.012 }).box(w - 0.1, 0.62, 0.02, { y: 0.4, z: -0.068, bevel: 0.012 }).box(w + 0.1, 0.52, 0.05, { z: -l, bevel: 0.012 });
  for (const s of [-1, 1]) b.box(0.03, 0.2, l - 0.06, { x: s * (w / 2 + 0.02), y: 0.14, z: -l / 2 }).sphere(0.04, { x: s * (w / 2 + 0.02), y: 1.09, z: -0.03, segments: 10 });
  b.mat('fabric', '#f3efe6').box(w, 0.24, l - 0.1, { y: 0.24, z: -l / 2, round: 0.05 });
  // Quilt, turned back at the top so the lining shows.
  b.mat('fabric', color2).box(w + 0.1, 0.13, 1.3, { y: 0.41, z: -1.37, round: 0.06 }).mat('fabric', '#f6f1e4').box(w + 0.1, 0.05, 0.36, { y: top - 0.015, z: -0.86, round: 0.024 });
  for (const s of w > 1.2 ? [-1, 1] : [0]) {
    b.at({ x: s * w * 0.24, y: 0.47, z: -0.34, rx: 0.3 }, (c) => c.mat('fabric', '#fbf8f0').box(Math.min(0.68, w * 0.46), 0.15, 0.44, { round: 0.07 }));
    b.at({ x: s * w * 0.22, y: 0.53, z: -0.48, rx: 0.5 }, (c) => c.mat('fabric', '#dcd2bb').box(0.44, 0.12, 0.34, { round: 0.055 }));
  }
  b.mat('fabric', '#c9b27a').box(w + 0.12, 0.025, 0.5, { y: 0.525, z: -1.7, round: 0.012 });
  b.collideBox(w + 0.1, 0.52, l, { z: -l / 2 }).collideBox(w + 0.1, 1.1, 0.08, { z: -0.04 });
}
