import type { ModelBuilderApi } from '@contracts';

/** Shower tray with a glass screen, 0.9 x 0.9 m, open to the front. */
export function shower(b: ModelBuilderApi): void {
  b.mat('white').box(0.9, 0.09, 0.9, { z: -0.45, bevel: 0.015 }).mat('steel').cylinder(0.045, 0.004, { y: 0.09, z: -0.45, segments: 16 });
  b.mat('chrome').tube([[0, 1.0, -0.03], [0, 2.08, -0.03], [0, 2.14, -0.08], [0, 2.14, -0.36]], 0.011, { segments: 8 });
  b.at({ y: 2.1, z: -0.36 }, (c) => c.cylinder(0.1, 0.014, { segments: 24 }).cylinder(0.02, 0.05, { y: 0.01, segments: 10 }));
  b.box(0.17, 0.045, 0.05, { y: 1.0, z: -0.035, bevel: 0.01 });
  b.mat('plastic', '#9ec4cf').cylinder(0.03, 0.17, { x: 0.28, y: 1.13, z: -0.06, segments: 12 }).mat('plastic', '#d78fa7').cylinder(0.028, 0.14, { x: 0.2, y: 1.13, z: -0.06, segments: 12 }).mat('chrome').box(0.26, 0.01, 0.1, { x: 0.24, y: 1.12, z: -0.05 });
  // Olive-oil soap on its dish.
  b.mat('food', '#9c9a52').box(0.07, 0.03, 0.045, { x: -0.24, y: 1.03, z: -0.05, bevel: 0.006 }).mat('white').box(0.1, 0.01, 0.07, { x: -0.24, y: 1.02, z: -0.05 });
  b.mat('chrome').box(0.02, 1.95, 0.02, { x: -0.44, y: 0.09, z: -0.89 }).box(0.02, 1.95, 0.02, { x: 0.44, y: 0.09, z: -0.89 });
  b.mat('glass', '#d5e6e8').box(0.006, 1.93, 0.86, { x: -0.44, y: 0.1, z: -0.45, skip: 'tbfkr' });
  b.collideBox(0.9, 0.09, 0.9, { z: -0.45 }).collideBox(0.03, 2, 0.9, { x: -0.44, z: -0.45 });
}

/** Wash-basin on a small cupboard, mirror with a shelf, toothbrushes. */
export function basin(b: ModelBuilderApi): void {
  b.mat('wood-light', '#a77f55').box(0.62, 0.62, 0.4, { y: 0.16, z: -0.21, bevel: 0.004 });
  b.mat('wood-dark').box(0.006, 0.56, 0.004, { y: 0.19, z: -0.412 }).mat('brass').sphere(0.012, { x: 0.03, y: 0.48, z: -0.42, segments: 8 }).sphere(0.012, { x: -0.03, y: 0.48, z: -0.42, segments: 8 });
  for (const x of [-0.27, 0.27]) for (const z of [-0.05, -0.37]) b.mat('wood-dark').cylinder(0.016, 0.16, { x, z, segments: 8, top: 0.02 });
  b.mat('white').box(0.68, 0.035, 0.46, { y: 0.78, z: -0.23, bevel: 0.012 });
  b.lathe([[0.1, 0], [0.19, 0.06], [0.215, 0.1], [0.2, 0.1], [0.17, 0.055], [0.02, 0.012]], { y: 0.815, z: -0.24, segments: 28 });
  b.mat('chrome').tube([[0, 0.81, -0.05], [0, 1.0, -0.05], [0, 1.03, -0.08], [0, 1.02, -0.18]], 0.011, { segments: 8 }).box(0.012, 0.01, 0.05, { y: 1.03, z: -0.05 });
  b.mat('plastic', '#cfe3e6').cylinder(0.032, 0.09, { x: 0.27, y: 0.815, z: -0.1, segments: 14 });
  b.mat('plastic', '#c8433a').at({ x: 0.26, y: 0.84, z: -0.1, rz: -0.18 }, (c) => c.box(0.008, 0.17, 0.008)).mat('plastic', '#3a7fc8').at({ x: 0.28, y: 0.84, z: -0.095, rz: 0.2 }, (c) => c.box(0.008, 0.17, 0.008));
  // Kolonya.
  b.mat('glass', '#e8d489').cylinder(0.028, 0.13, { x: -0.27, y: 0.815, z: -0.1, segments: 12 }).mat('brass').cylinder(0.013, 0.03, { x: -0.27, y: 0.945, z: -0.1, segments: 10 });
  // Mirror: polished metal shows the light of the room.
  b.mat('wood-light', '#a77f55').box(0.62, 0.8, 0.025, { y: 1.22, z: -0.014, bevel: 0.008 }).mat('chrome', '#eef3f5').box(0.54, 0.72, 0.006, { y: 1.26, z: -0.03 });
  b.collideBox(0.68, 0.85, 0.46, { z: -0.23 });
}

export function toilet(b: ModelBuilderApi): void {
  b.mat('white').box(0.38, 0.4, 0.17, { y: 0.4, z: -0.09, bevel: 0.03 }).mat('chrome').cylinder(0.022, 0.008, { y: 0.8, z: -0.09, segments: 14 });
  b.mat('white').at({ z: -0.42, s: [1, 1, 1.28] }, (c) => {
    c.lathe([[0.12, 0], [0.13, 0.08], [0.115, 0.2], [0.18, 0.36], [0.185, 0.39]], { segments: 26 });
    c.lathe([[0.19, 0.39], [0.192, 0.415], [0.16, 0.43], [0, 0.434]], { segments: 26 });
  });
  b.box(0.24, 0.38, 0.2, { z: -0.24 });
  b.mat('chrome').tube([[0.36, 0.62, -0.02], [0.36, 0.62, -0.08], [0.24, 0.62, -0.08]], 0.006).mat('paper').at({ x: 0.27, y: 0.62, z: -0.08, rz: Math.PI / 2 }, (c) => c.cylinder(0.055, 0.1, { y: -0.05, segments: 18 }));
  b.collideBox(0.4, 0.8, 0.68, { z: -0.34 });
}
