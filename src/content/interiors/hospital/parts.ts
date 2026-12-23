import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;
const FRAME = '#e6eaeb', CALM = '#5fa8a0';

/** Bed on wheels with side rails and a raised head; head end at +Z. Centred. `blanket` = used. */
export function trolley(b: B, blanket: boolean): void {
  b.mat('chrome');
  for (const x of [-0.3, 0.3]) for (const z of [-0.75, 0.75]) b.cylinder(0.018, 0.5, { x, y: 0.12, z, segments: 7 }).mat('rubber').at({ x, y: 0.07, z, rz: PI / 2 }, (c) => c.cylinder(0.07, 0.035, { y: -0.018, segments: 12 })).mat('chrome');
  b.mat('metal-painted', FRAME).box(0.74, 0.06, 1.98, { y: 0.56, bevel: 0.015 }).box(0.5, 0.04, 1.5, { y: 0.3 });
  b.mat('plastic', '#3f6f8c').box(0.7, 0.1, 1.22, { y: 0.62, z: -0.36, round: 0.03 }).at({ y: 0.64, z: 0.25, rx: -0.42 }, (c) => c.box(0.7, 0.1, 0.72, { z: 0.36, round: 0.03 }).mat('fabric', '#f4f4ef').box(0.5, 0.1, 0.32, { y: 0.09, z: 0.48, round: 0.045 }));
  b.mat('fabric', '#f4f4ef').box(0.72, 0.012, 1.2, { y: 0.715, z: -0.36 });
  if (blanket) b.mat('fabric', CALM).box(0.76, 0.07, 0.8, { y: 0.7, z: -0.5, round: 0.03 }).box(0.77, 0.16, 0.8, { y: 0.56, z: -0.5, bevel: 0.02 });
  for (const s of [-1, 1]) b.mat('chrome').tube([[s * 0.4, 0.6, -0.55], [s * 0.4, 0.9, -0.5], [s * 0.4, 0.9, 0.2], [s * 0.4, 0.6, 0.25]], 0.012, { elbow: 0.06, segments: 6 }).tube([[s * 0.4, 0.75, -0.52], [s * 0.4, 0.75, 0.22]], 0.008, { segments: 5 });
  b.box(0.7, 0.3, 0.025, { y: 0.62, z: -0.99, bevel: 0.01 }).mat('plastic', '#d8dedd').box(0.2, 0.26, 0.01, { x: 0.1, y: 0.62, z: -1.01 }).mat('paper').box(0.17, 0.22, 0.012, { x: 0.1, y: 0.63, z: -1.012 });
  b.collideBox(0.8, 0.8, 2);
}

/** Drip stand with a bag, 1.95 m. */
export function drip(b: B): void {
  b.mat('chrome').ring(5, 0, (c) => c.tube([[0, 0.06, 0], [0, 0.04, -0.26]], 0.01, { segments: 5 }).mat('rubber').sphere(0.025, { y: 0.005, z: -0.26, segments: 7 }).mat('chrome')).cylinder(0.011, 1.9, { y: 0.05, segments: 7 }).tube([[-0.12, 1.86, 0], [-0.1, 1.93, 0], [0.1, 1.93, 0], [0.12, 1.86, 0]], 0.006, { segments: 5 });
  b.mat('glass', '#dff0ee').box(0.11, 0.2, 0.035, { x: 0.12, y: 1.64, round: 0.015 }).mat('paper').box(0.07, 0.07, 0.001, { x: 0.12, y: 1.71, z: -0.0185 }).cable([0.12, 1.64, 0], [0.25, 0.85, 0.2], 0.12, 0.003, 8);
}

/** Monitor on an arm with three curves. Back at z = 0. */
export function monitor(b: B): void {
  b.mat('metal-painted', FRAME).box(0.1, 0.2, 0.03, { z: -0.015 }).box(0.03, 0.03, 0.2, { y: 0.09, z: -0.1 }).box(0.42, 0.32, 0.05, { y: -0.03, z: -0.22, round: 0.015 }).mat('led-white', '#0d1c22').box(0.36, 0.25, 0.004, { y: 0.01, z: -0.246 });
  const curve = (tone: 'led-green' | 'led-red' | 'led-blue', y: number, beat: readonly number[]): void => {
    b.mat(tone);
    for (let i = 0; i < 30; i++) {
      const a = beat[i % beat.length]!, c = beat[(i + 1) % beat.length]!, x = -0.165 + i * 0.0075;
      b.quad([x + 0.0075, y + c * 0.03, -0.2495], [x, y + a * 0.03, -0.2495], [x, y + a * 0.03 + 0.004, -0.2495], [x + 0.0075, y + c * 0.03 + 0.004, -0.2495]);
    }
    b.box(0.05, 0.03, 0.002, { x: 0.13, y: y + 0.005, z: -0.249 });
  };
  curve('led-green', 0.19, [0, 0, 0.2, 0, -0.3, 1.6, -0.5, 0, 0.3, 0]);
  curve('led-red', 0.115, [0, 0.4, 0.9, 1, 0.7, 0.5, 0.3, 0.2, 0.1, 0]);
  curve('led-blue', 0.04, [0, 0.2, 0.5, 0.7, 0.7, 0.5, 0.2, 0]);
  b.mat('plastic', '#3c4246');
  for (let i = 0; i < 5; i++) b.box(0.03, 0.012, 0.006, { x: -0.12 + i * 0.05, y: -0.018, z: -0.247 });
}

/** Curtain on a ceiling rail along x, `w` wide. */
export function curtain(b: B, w: number, tone: string): void {
  const n = Math.round(w / 0.04);
  b.mat('metal-painted', FRAME).box(w + 0.05, 0.025, 0.03, { y: 2.32 }).mat('fabric', tone);
  for (let i = 0; i < n; i++) {
    const p = (k: number): readonly [number, number] => [-w / 2 + (k * w) / n, Math.sin(k * 1.3) * 0.045], [ax, az] = p(i), [bx, bz] = p(i + 1);
    b.quad([bx, 0.3, bz], [ax, 0.3, az], [ax, 2.31, az], [bx, 2.31, bz]).quad([ax, 0.3, az], [bx, 0.3, bz], [bx, 2.31, bz], [ax, 2.31, az]);
  }
}

/** `n` linked steel seats with pads, front to -Z; seat 0.44 m. */
export function waitingRow(b: B, n: number): void {
  const step = 0.58, w = n * step;
  b.mat('steel').box(w - 0.1, 0.05, 0.06, { y: 0.33, z: 0.02 });
  for (const s of [-1, 1]) b.box(0.06, 0.33, 0.05, { x: s * (w / 2 - 0.3), z: 0.02 }).box(0.06, 0.025, 0.56, { x: s * (w / 2 - 0.3), z: 0 });
  for (let i = 0; i < n; i++) b.at(-w / 2 + (i + 0.5) * step, 0, 0, (c) => {
    c.mat('chrome').box(0.5, 0.02, 0.48, { y: 0.385, bevel: 0.006 }).mat('leather', '#2f6f7a').box(0.48, 0.04, 0.44, { y: 0.4, z: -0.01, round: 0.018 });
    c.at({ y: 0.42, z: 0.24, rx: 0.17 }, (k) => k.mat('chrome').box(0.5, 0.42, 0.016, { bevel: 0.005 }).mat('leather', '#2f6f7a').box(0.46, 0.34, 0.03, { y: 0.05, z: -0.02, round: 0.013 }));
  });
  for (let i = 0; i <= n; i++) b.mat('chrome').tube([[-w / 2 + i * step, 0.36, 0.2], [-w / 2 + i * step, 0.62, 0.18], [-w / 2 + i * step, 0.62, -0.2], [-w / 2 + i * step, 0.4, -0.22]], 0.013, { elbow: 0.05, segments: 5 });
  b.collideBox(w, 0.45, 0.5, { z: 0.02 }).collideBox(w, 0.9, 0.12, { z: 0.27 });
}

/** Curved reception desk, 4 m, with glass, screens and a lit front. Front to -Z. */
export function reception(b: B, w: number): void {
  b.mat('wood-light', '#c9a87a').box(w, 1.06, 0.12, { z: -0.36, bevel: 0.01 }).mat('marble', '#f2f1ec').box(w + 0.06, 0.04, 0.34, { y: 1.06, z: -0.3, bevel: 0.01 }).box(w, 0.035, 0.62, { y: 0.72 }).mat('metal-painted', FRAME).box(0.05, 0.72, 0.6, { x: -w / 2 + 0.03 }).box(0.05, 0.72, 0.6, { x: w / 2 - 0.03 });
  b.mat('led-white', '#8fe0d4').box(w - 0.2, 0.025, 0.012, { y: 0.16, z: -0.424 }).mat('metal-painted', CALM).box(w, 0.12, 0.125, { z: -0.362 });
  for (let i = 0; i < 8; i++) b.mat('wood-light', '#b8935f').box(0.012, 0.8, 0.006, { x: -w / 2 + ((i + 0.5) * w) / 8, y: 0.22, z: -0.423 });
  for (const x of [-w * 0.27, w * 0.27]) b.at({ x, y: 0.755, z: -0.05, ry: PI }, (c) => c.mat('iron-black').box(0.22, 0.015, 0.18).box(0.04, 0.14, 0.02).at({ y: 0.12, rx: -0.1 }, (k) => k.box(0.5, 0.3, 0.02, { bevel: 0.005 }).mat('led-white', '#b9d6da').box(0.47, 0.26, 0.004, { y: 0.02, z: -0.012 })).box(0.4, 0.014, 0.13, { z: -0.24 }));
  b.mat('glass', '#dfe8ea').box(w * 0.5, 0.62, 0.008, { y: 1.12, z: -0.3 }).mat('steel').cylinder(0.012, 0.64, { x: -w * 0.25, y: 1.1, z: -0.3, segments: 7 }).cylinder(0.012, 0.64, { x: w * 0.25, y: 1.1, z: -0.3, segments: 7 });
  b.at(w * 0.38, 1.1, -0.3, (c) => c.mat('plastic', '#e9eeee').cylinder(0.035, 0.15, { segments: 12 }).mat('plastic', CALM).cylinder(0.012, 0.04, { y: 0.15, segments: 7 }).box(0.02, 0.012, 0.07, { y: 0.185, z: -0.02 }));
  b.collideBox(w, 1.15, 0.8, { z: -0.1 });
}

/** Red crash cart with drawers and a defibrillator. Back at z = 0. */
export function crashCart(b: B): void {
  b.mat('metal-painted', '#c0302a').box(0.62, 0.78, 0.46, { y: 0.12, z: -0.23, bevel: 0.01 });
  for (let i = 0; i < 5; i++) b.mat('metal-painted', '#d8483f').box(0.56, 0.12, 0.014, { y: 0.16 + i * 0.145, z: -0.466, bevel: 0.004 }).mat('chrome').box(0.2, 0.014, 0.02, { y: 0.235 + i * 0.145, z: -0.48 });
  b.mat('plastic', '#3c4246').box(0.36, 0.2, 0.26, { y: 0.9, z: -0.2, round: 0.03 }).mat('led-green').box(0.14, 0.09, 0.004, { x: -0.06, y: 0.97, z: -0.332 }).mat('led-amber').sphere(0.014, { x: 0.1, y: 1.03, z: -0.33, segments: 7 }).mat('plastic', '#d9b02c').box(0.05, 0.07, 0.1, { x: 0.22, y: 0.9, z: -0.24, bevel: 0.01 }).mat('rubber');
  for (const x of [-0.25, 0.25]) for (const z of [-0.06, -0.4]) b.sphere(0.055, { x, z, segments: 8 });
  b.collideBox(0.62, 1.1, 0.48, { z: -0.24 });
}

/** Snack and drinks machine, 0.95 x 1.9 m. Back at z = 0. */
export function vending(b: B): void {
  b.mat('metal-painted', '#2f6f7a').box(0.95, 1.9, 0.7, { z: -0.35, bevel: 0.015 }).mat('iron-black').box(0.66, 1.3, 0.02, { x: -0.1, y: 0.46, z: -0.7 }).mat('led-white', '#cfe9f2').box(0.6, 0.015, 0.02, { x: -0.1, y: 1.73, z: -0.715 });
  const tones = ['#c8322b', '#e8b02a', '#3f8f4a', '#d9682a', '#7a3f8f', '#2b6cb0'];
  for (let r = 0; r < 5; r++) {
    b.mat('steel').box(0.62, 0.012, 0.05, { x: -0.1, y: 0.5 + r * 0.245, z: -0.735 });
    for (let i = 0; i < 6; i++) b.mat('plastic', tones[(i * 2 + r) % 6]!);
    for (let i = 0; i < 6; i++) {
      const x = -0.355 + i * 0.102, y = 0.512 + r * 0.245;
      if (r < 2) b.mat('plastic', ['#a8d0e0', '#d9682a', '#8f2f2a'][(i + r) % 3]!).lathe([[0.028, 0], [0.03, 0.13], [0.011, 0.17], [0.011, 0.19]], { x, y, z: -0.745, segments: 8 });
      else b.mat('plastic', tones[(i + r * 2) % 6]!).box(0.08, 0.13, 0.04, { x, y, z: -0.74, taper: [1, 0.3] });
    }
  }
  b.mat('glass', '#dfe8ea').quad([0.23, 0.46, -0.79], [-0.43, 0.46, -0.79], [-0.43, 1.76, -0.79], [0.23, 1.76, -0.79]).mat('metal-painted', '#2f6f7a').box(0.03, 1.34, 0.1, { x: 0.245, y: 0.44, z: -0.745 }).box(0.03, 1.34, 0.1, { x: -0.445, y: 0.44, z: -0.745 }).box(0.72, 0.03, 0.1, { x: -0.1, y: 1.76, z: -0.745 }).box(0.72, 0.03, 0.1, { x: -0.1, y: 0.42, z: -0.745 });
  b.mat('plastic', '#1f2427').box(0.13, 0.42, 0.02, { x: 0.36, y: 0.95, z: -0.705 }).box(0.55, 0.16, 0.02, { x: -0.1, y: 0.18, z: -0.705 }).mat('led-green').box(0.09, 0.03, 0.004, { x: 0.36, y: 1.3, z: -0.717 });
  for (let i = 0; i < 12; i++) b.mat('plastic', '#d8dedd').box(0.02, 0.02, 0.006, { x: 0.33 + (i % 3) * 0.03, y: 1.02 + Math.floor(i / 3) * 0.05, z: -0.717 });
  b.collideBox(0.95, 1.9, 0.8, { z: -0.4 });
}
