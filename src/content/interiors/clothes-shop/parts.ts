import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;
const CLOTH = ['#1f2a3a', '#7a7f86', '#e9e4d8', '#8a2f2b', '#c4633a', '#d2a13c', '#59683a', '#2f6a67', '#3e6ea0', '#5b3d2a', '#d8c3b0', '#26282c'];

export type Garment = 'coat' | 'shirt' | 'dress' | 'trousers';

/** One garment on a hanger; the hook is at y = 0, the piece hangs down and is seen from its side along x. */
export function garment(b: B, kind: Garment, tone: string): void {
  b.mat('wood-light').tube([[0, -0.09, -0.2], [0, -0.045, 0], [0, -0.09, 0.2]], 0.008, { segments: 4 }).mat('steel').tube([[0, -0.05, 0], [0, -0.01, 0], [0, 0.012, 0.014]], 0.003, { segments: 4 });
  b.mat('fabric', tone);
  if (kind === 'trousers') return void b.box(0.035, 0.62, 0.34, { y: -0.7, taper: [1, 0.94] }).box(0.045, 0.04, 0.35, { y: -0.12 });
  const long = kind === 'coat' ? 1.05 : kind === 'dress' ? 1.1 : 0.72, wide = kind === 'dress' ? 0.52 : 0.44, deep = kind === 'coat' ? 0.09 : 0.05;
  b.box(deep, long - 0.13, wide, { y: -long, taper: [0.9, kind === 'dress' ? 0.62 : 0.94] }).box(deep * 0.9, 0.08, wide * 0.9, { y: -0.135, taper: [0.5, 0.4] });
  if (kind === 'dress') return;
  for (const s of [-1, 1]) b.at({ y: -0.13, z: s * wide * 0.44, rx: s * -0.12 }, (c) => c.box(deep * 0.85, kind === 'coat' ? 0.62 : 0.5, 0.11, { y: kind === 'coat' ? -0.62 : -0.5 }));
}

/** Rail with garments, `w` long along x, 1.5 m high, free-standing on feet. */
export function rail(b: B, w: number, kinds: readonly Garment[], shift = 0): void {
  b.mat('iron-black').at({ x: -w / 2, y: 1.52, rz: -PI / 2 }, (c) => c.cylinder(0.014, w, { segments: 8 }));
  for (const s of [-1, 1]) b.cylinder(0.014, 1.52, { x: s * (w / 2 - 0.02), segments: 8 }).box(0.04, 0.025, 0.5, { x: s * (w / 2 - 0.02) });
  const n = Math.round(w / 0.075);
  for (let i = 1; i < n; i++) b.at({ x: -w / 2 + (i * w) / n, y: 1.51, ry: b.random(-0.12, 0.12) }, (c) => garment(c, kinds[Math.floor((i / n) * kinds.length)]!, CLOTH[(Math.floor(i / 2) + shift) % CLOTH.length]!));
  b.collideBox(w, 1.5, 0.46);
}

/** Folded pullovers and jeans on a table in piles by colour; shoes underneath. Centred. */
export function foldTable(b: B): void {
  const w = 1.5, d = 0.85, h = 0.82;
  b.mat('wood-light', '#c2a071').box(w, 0.05, d, { y: h - 0.05, bevel: 0.006 }).box(w - 0.1, 0.03, d - 0.1, { y: 0.24 }).mat('iron-black');
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.035, h - 0.05, 0.035, { x: x * (w / 2 - 0.04), z: z * (d / 2 - 0.04) });
  for (let i = 0; i < 8; i++) for (let k = 0; k < 4 + (i % 3); k++) b.mat('fabric', CLOTH[(i + (k > 3 ? 1 : 0)) % CLOTH.length]!).box(0.28, 0.034, 0.32, { x: -0.54 + (i % 4) * 0.36, y: h + k * 0.036, z: i < 4 ? -0.2 : 0.2, ry: b.random(-0.05, 0.05), bevel: 0.01 });
  for (let i = 0; i < 5; i++) b.at(-0.56 + i * 0.28, 0.27, -0.12, (c) => shoes(c, ['#1c1a19', '#5a3a25', '#e8e6e0', '#9c2f2a', '#2e4a6e'][i]!));
  b.collideBox(w, h + 0.1, d);
}

export function shoes(b: B, tone: string): void {
  for (const s of [-1, 1]) b.at({ x: s * 0.052, ry: s * -0.05 }, (c) => c.mat('rubber', '#e8e6e0').box(0.088, 0.022, 0.27, { bevel: 0.008 }).mat('leather', tone).box(0.08, 0.05, 0.26, { y: 0.02, bevel: 0.018 }).box(0.076, 0.055, 0.12, { y: 0.06, z: 0.065, bevel: 0.018 }).mat('white').box(0.03, 0.008, 0.07, { y: 0.069, z: -0.02 }));
}

/** Tailor's bust dressed in a jacket or a dress, 1.65 m, on a turned foot. */
export function mannequin(b: B, tone: string, lower: string, dress: boolean): void {
  b.mat('steel').cylinder(0.19, 0.02, { segments: 20 }).cylinder(0.014, 0.8, { y: 0.02, segments: 8 });
  const body = (points: ReadonlyArray<readonly [number, number]>, squash: number): void => void b.at({ s: [1, 1, squash] }, (c) => c.lathe(points, { segments: 18 }));
  b.mat('fabric', lower);
  if (dress) body([[0.3, 0.55], [0.24, 0.8], [0.17, 1.05]], 0.7);
  else for (const s of [-1, 1]) b.at({ x: s * 0.085, rz: s * 0.02 }, (c) => c.cylinder(0.062, 0.82, { y: 0.12, top: 0.085, segments: 12 }));
  b.mat('fabric', tone);
  body([[0.175, 0.88], [0.15, 1.05], [0.19, 1.28], [0.2, 1.38], [0.13, 1.47], [0.055, 1.5]], 0.62);
  if (!dress) for (const s of [-1, 1]) b.at({ x: s * 0.215, y: 1.42, rz: s * 0.1 }, (c) => c.cylinder(0.045, 0.6, { y: -0.6, top: 0.062, segments: 10 }));
  if (!dress) b.mat('fabric', '#e9e4d8').tri([-0.05, 1.49, -0.09], [0, 1.24, -0.125], [0.05, 1.49, -0.09]).tri([0.05, 1.49, -0.09], [0, 1.24, -0.125], [-0.05, 1.49, -0.09]);
  b.mat('white', '#e6ddcc').cylinder(0.05, 0.09, { y: 1.49, segments: 12 }).sphere(0.1, { y: 1.56, squash: 1.2, segments: 14 });
  b.collideCylinder(0.24, 1.7);
}

/** Two fitting cabins with curtains; the left curtain is open, the mirror at its back wall. Front to -Z, back at z = 0. */
export function cabins(b: B): void {
  const w = 2.3, d = 1.15, h = 2.15;
  b.mat('wood-painted', '#e9e2d2');
  for (const x of [-w / 2, 0, w / 2]) b.box(0.05, h, d, { x, z: -d / 2 }).collideBox(0.05, h, d, { x, z: -d / 2 });
  b.box(w + 0.05, 0.14, 0.05, { y: h, z: -d }).mat('brass').at({ x: -w / 2, y: h - 0.06, z: -d + 0.03, rz: -PI / 2 }, (c) => c.cylinder(0.013, w, { segments: 8 }));
  const curtain = (x: number, width: number): void => {
    const n = Math.round(width / 0.028);
    b.mat('fabric', '#7a2f34');
    for (let i = 0; i < n; i++) {
      const p = (k: number): readonly [number, number] => [x - width / 2 + (k * width) / n, -d + 0.03 + Math.sin(k * 1.4) * 0.035], [ax, az] = p(i), [bx, bz] = p(i + 1);
      b.quad([bx, 0.12, bz], [ax, 0.12, az], [ax, h - 0.07, az], [bx, h - 0.07, bz]).quad([ax, 0.12, az], [bx, 0.12, bz], [bx, h - 0.07, bz], [ax, h - 0.07, az]);
    }
  };
  curtain(0.94, 0.36);
  curtain(-w / 4, 1.05);
  b.collideBox(1.1, h, 0.08, { x: -w / 4, z: -d + 0.03 });
  b.mat('chrome', '#e9eff2').box(0.62, 1.75, 0.012, { x: w / 4, y: 0.2, z: -0.012 }).mat('wood-dark').box(0.7, 0.05, 0.03, { x: w / 4, y: 0.15, z: -0.015 }).box(0.7, 0.05, 0.03, { x: w / 4, y: 1.95, z: -0.015 }).box(0.05, 1.85, 0.03, { x: w / 4 - 0.335, y: 0.15, z: -0.015 }).box(0.05, 1.85, 0.03, { x: w / 4 + 0.335, y: 0.15, z: -0.015 });
  b.mat('led-white', '#ffe9c8').box(0.6, 0.03, 0.05, { x: w / 4, y: 2.02, z: -0.04 }).light([w / 4, 1.95, -0.35], { color: '#ffe0b8', intensity: 1.8, range: 2.6, when: 'always' });
  b.mat('brass').at({ x: w / 4 + 0.5, y: 1.6, z: -0.5 }, (c) => c.box(0.03, 0.03, 0.05, { x: -0.01 })).mat('fabric', '#3e6ea0').at({ x: w / 4 + 0.47, y: 1.6, z: -0.5, ry: PI / 2 }, (c) => garment(c, 'shirt', '#3e6ea0'));
  b.mat('carpet', '#6d6a62').box(w / 2 - 0.1, 0.012, d - 0.1, { x: w / 4, z: -d / 2 });
}

/** Till with folded bags, card reader and a hanging lamp of its own. Front to -Z. */
export function till(b: B): void {
  b.mat('wood-light', '#c2a071').box(1.5, 0.98, 0.6, { bevel: 0.006 }).mat('marble', '#e9e4da').box(1.56, 0.035, 0.66, { y: 0.98, bevel: 0.006 }).mat('iron-black').box(1.44, 0.08, 0.02, { z: -0.3 });
  b.at({ x: 0.3, y: 1.015, z: 0.1, ry: PI }, (c) => c.mat('iron-black').box(0.2, 0.015, 0.16, { bevel: 0.004 }).box(0.03, 0.14, 0.02).at({ y: 0.12, rx: -0.15 }, (k) => k.box(0.36, 0.24, 0.018, { bevel: 0.004 }).mat('led-white', '#4a6f8c').box(0.33, 0.2, 0.004, { y: 0.02, z: -0.011 })));
  for (let i = 0; i < 3; i++) b.at({ x: -0.45 + i * 0.05, y: 1.015, z: 0.08 - i * 0.04 }, (c) => c.mat('paper', i % 2 ? '#e9e2d2' : '#7a2f34').box(0.3, 0.36, 0.02).mat('canvas-awning').tube([[-0.06, 0.35, 0], [-0.05, 0.44, 0], [0.05, 0.44, 0], [0.06, 0.35, 0]], 0.004, { segments: 4 }));
  b.mat('plastic', '#2b2e33').box(0.08, 0.05, 0.16, { x: -0.02, y: 1.015, z: -0.18, ry: 0.3, bevel: 0.01 });
  b.collideBox(1.56, 1.05, 0.66);
}
