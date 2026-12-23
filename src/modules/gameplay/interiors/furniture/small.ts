import type { ModelBuilderApi } from '@contracts';
import type { Look } from './index.ts';

type B = ModelBuilderApi;

/** Rack with shoes; the slippers for the house and for guests stand in front of it. Nobody walks in with shoes on. */
export function shoeRack(b: B, { w = 0.8 }: Look): void {
  const d = 0.3;
  b.mat('wood-light', '#a67c50');
  for (const s of [-1, 1]) b.box(0.025, 0.5, d, { x: s * (w / 2 - 0.0125), z: -d / 2 });
  for (const y of [0.12, 0.32, 0.485]) b.box(w - 0.05, 0.018, d, { y, z: -d / 2 });
  const pair = (x: number, y: number, z: number, tone: string, heel: number): void => {
    for (const s of [-1, 1]) b.mat('leather', tone).box(0.075, 0.05, 0.24, { x: x + s * 0.045, y: y + heel, z, bevel: 0.018 }).box(0.072, 0.075, 0.1, { x: x + s * 0.045, y: y + heel, z: z + 0.07, bevel: 0.02 }).mat('rubber').box(0.078, 0.014, 0.245, { x: x + s * 0.045, y, z });
  };
  ['#2a2220', '#7a4a2a', '#e6e2d8', '#33475a'].forEach((tone, i) => pair(-w / 2 + 0.14 + (i % 3) * 0.24, i < 3 ? 0.14 : 0.34, -d / 2, tone, 0.012));
  // Slippers: open at the heel.
  for (const [x, tone] of [[-0.22, '#8a3b3b'], [0.06, '#4c6a7a'], [0.3, '#c8a25a']] as const) for (const s of [-1, 1]) b.at({ x: x + s * 0.05, z: -d - 0.16, ry: s * 0.06 + 0.1 }, (c) => {
    c.mat('fabric', tone).box(0.085, 0.018, 0.25, { bevel: 0.006 }).at({ z: -0.05 }, (k) => k.box(0.09, 0.055, 0.12, { bevel: 0.02 }));
  });
  b.collideBox(w, 0.5, d, { z: -d / 2 });
}

/** Hooks with coats, scarf, umbrella and a string bag. Put it at y = 1.75. */
export function coatHooks(b: B, { w = 0.9 }: Look): void {
  b.mat('wood-dark').box(w, 0.1, 0.025, { z: -0.0125, bevel: 0.006 }).box(w, 0.02, 0.2, { y: 0.1, z: -0.1, bevel: 0.005 });
  const coat = (x: number, tone: string, long: number): void => {
    b.mat('fabric', tone).at({ x, y: -long, z: -0.1 }, (c) => c.box(0.34, long - 0.02, 0.13, { round: 0.05, taper: [0.55, 0.7] })).at({ x: x - 0.15, y: -0.62, z: -0.1, rz: -0.1 }, (c) => c.box(0.1, 0.5, 0.1, { round: 0.04 })).at({ x: x + 0.15, y: -0.62, z: -0.1, rz: 0.1 }, (c) => c.box(0.1, 0.5, 0.1, { round: 0.04 }));
  };
  coat(-w / 2 + 0.2, '#3a4654', 0.98);
  coat(-w / 2 + 0.52, '#8a6a43', 0.85);
  b.mat('fabric', '#a33a34').box(0.1, 0.8, 0.03, { x: w / 2 - 0.14, y: -0.78, z: -0.07, bevel: 0.01 }).box(0.09, 0.62, 0.03, { x: w / 2 - 0.1, y: -0.6, z: -0.1, bevel: 0.01 });
  for (let i = 0; i < 4; i++) b.mat('brass').tube([[-w / 2 + 0.12 + (i * (w - 0.24)) / 3, 0.05, -0.025], [-w / 2 + 0.12 + (i * (w - 0.24)) / 3, 0.03, -0.08], [-w / 2 + 0.12 + (i * (w - 0.24)) / 3, 0.07, -0.09]], 0.006);
  // Straw hat on the shelf.
  b.mat('canvas-awning', '#d9b878').lathe([[0.17, 0], [0.09, 0.012], [0.085, 0.09], [0, 0.105]], { x: 0.05, y: 0.12, z: -0.12, segments: 20 });
}

/** Rubber plant or fern in a pot; `h` = total height. */
export function plant(b: B, { h = 1, color = '#a5583a', color2 = '#3f7a45' }: Look): void {
  const r = 0.09 + h * 0.06, pot = r * 1.7;
  b.mat('brick', color).lathe([[r * 0.72, 0], [r, pot * 0.9], [r * 1.1, pot * 0.9], [r * 1.1, pot], [r * 0.95, pot], [0, pot * 0.9]], { segments: 20 }).mat('dirt').cylinder(r * 0.93, 0.005, { y: pot * 0.9, segments: 14 });
  const stems = Math.round(6 + h * 5);
  for (let i = 0; i < stems; i++) {
    const a = i * 2.4, tall = (h - pot) * (0.45 + (i / stems) * 0.55), out = 0.05 + (1 - i / stems) * 0.22 * h, x = Math.cos(a) * out, z = Math.sin(a) * out;
    b.mat('bark', '#5d5a35').tube([[0, pot * 0.9, 0], [x * 0.4, pot + tall * 0.6, z * 0.4], [x, pot + tall, z]], 0.006, { segments: 5 });
    // Broad waxy leaf: a folded diamond.
    const l = 0.13 + h * 0.05, w = l * 0.32;
    b.mat('plastic', i % 3 ? color2 : '#5b9355').at({ x, y: pot + tall, z, ry: -a - Math.PI / 2, rx: 0.5 + b.random(-0.3, 0.3) }, (c) => {
      for (const s of [-1, 1]) {
        c.tri([0, 0, 0], [s * w, 0.012, -l * 0.5], [0, 0, -l]).tri([0, 0, -l], [s * w, 0.012, -l * 0.5], [0, 0, 0]);
      }
    });
  }
  if (h > 0.7) b.collideCylinder(r, h * 0.8);
}

/** Basil and geranium in olive-oil tins on a window sill. */
export function sillPots(b: B, { w = 0.8 }: Look): void {
  const n = Math.max(2, Math.round(w / 0.24));
  for (let i = 0; i < n; i++) b.at(-w / 2 + (w * (i + 0.5)) / n, 0, 0, (c) => {
    c.mat('metal-plate', ['#4f7a43', '#c9a23a', '#a83a30'][i % 3]).box(0.11, 0.13, 0.11, { bevel: 0.004 });
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4, r = 0.015 * Math.sqrt(k);
      c.mat('plastic', k % 3 ? '#4e8a45' : '#6aa656').sphere(0.022, { x: Math.cos(a) * r * 1.3, y: 0.13 + (14 - k) * 0.007, z: Math.sin(a) * r * 1.3, segments: 6, squash: 0.7 });
      if (i % 2 && k < 5) c.mat('plastic', '#d2333f').sphere(0.02, { x: Math.cos(a) * r * 2.4, y: 0.25 + (k % 3) * 0.02, z: Math.sin(a) * r * 2.4, segments: 7 });
    }
  });
}

/** Round wall clock, a little fast as usual. */
export function clock(b: B, { w = 0.34, color = '#6b4329' }: Look): void {
  b.at({ y: w / 2, rx: -Math.PI / 2 }, (c) => {
    c.mat('wood-dark', color).lathe([[w / 2 - 0.03, 0.01], [w / 2 - 0.015, 0.035], [w / 2, 0.03], [w / 2, 0]], { segments: 32 }).mat('paper', '#faf5e8').cylinder(w / 2 - 0.02, 0.012, { segments: 32 });
    c.ring(12, w / 2 - 0.05, (k, i) => k.mat('black').box(i % 3 ? 0.005 : 0.01, 0.002, i % 3 ? 0.015 : 0.024, { y: 0.012 }));
    c.mat('black').box(0.008, 0.003, w * 0.24, { y: 0.014, z: -w * 0.1 }).box(w * 0.32, 0.003, 0.006, { x: w * 0.12, y: 0.0165 }).cylinder(0.01, 0.006, { y: 0.014, segments: 8 });
  });
}

/** Bed-side or desk clutter: books, glasses, a phone. */
export function bookPile(b: B, _: Look): void {
  ['#8b2f2a', '#26425c', '#d8cba9', '#5b6e46'].forEach((tone, i) => b.at({ y: i * 0.026, ry: (i % 2 ? 0.2 : -0.12) * i }, (c) => c.mat('paper', '#f3ecd9').box(0.138, 0.018, 0.2, { y: 0.004 }).mat('paper', tone).box(0.145, 0.004, 0.208).box(0.145, 0.004, 0.208, { y: 0.022 }).box(0.004, 0.026, 0.208, { x: -0.0725 })));
  b.mat('black').at({ y: 0.105, ry: 0.4 }, (c) => c.torus(0.022, 0.0025, { x: -0.026, segments: 14 }).torus(0.022, 0.0025, { x: 0.026, segments: 14 }).box(0.01, 0.003, 0.003, { y: 0.002 }));
}

/** Desk with a typewriter-age lamp spot, papers and a cup of pencils. */
export function desk(b: B, { w = 1.2, d = 0.6, color = '#6b4329' }: Look): void {
  b.mat('wood-dark', color).box(w, 0.035, d, { y: 0.715, z: -d / 2, bevel: 0.008 }).box(0.38, 0.56, d - 0.06, { x: w / 2 - 0.22, y: 0.15, z: -d / 2 });
  for (let i = 0; i < 3; i++) b.box(0.34, 0.165, 0.015, { x: w / 2 - 0.22, y: 0.165 + i * 0.18, z: -d + 0.024, bevel: 0.005 }).mat('brass').sphere(0.012, { x: w / 2 - 0.22, y: 0.24 + i * 0.18, z: -d + 0.008, segments: 8 }).mat('wood-dark', color);
  for (const z of [-0.06, -d + 0.06]) b.cylinder(0.018, 0.715, { x: -w / 2 + 0.06, z, segments: 9, top: 0.026 });
  b.mat('paper', '#f6f1e3').box(0.21, 0.004, 0.297, { x: -0.1, y: 0.75, z: -d * 0.55, ry: 0.12 }).box(0.21, 0.004, 0.297, { x: -0.07, y: 0.754, z: -d * 0.5, ry: -0.08 }).mat('iron-black').box(0.32, 0.016, 0.22, { x: 0.22, y: 0.75, z: -d * 0.55, bevel: 0.004 }).at({ x: 0.22, y: 0.76, z: -d * 0.38, rx: 0.3 }, (c) => c.box(0.32, 0.21, 0.01).mat('glass-dark', '#141b22').box(0.3, 0.19, 0.012, { y: 0.01 }));
  b.mat('iznik').cylinder(0.035, 0.1, { x: -w / 2 + 0.12, y: 0.75, z: -0.1, segments: 14 });
  for (let i = 0; i < 5; i++) b.mat('wood-light', ['#d8a93a', '#a83a30', '#2f5f78'][i % 3]).at({ x: -w / 2 + 0.12, y: 0.76, z: -0.1, rx: 0.12 * Math.cos(i * 1.3), rz: 0.12 * Math.sin(i * 1.3) }, (c) => c.cylinder(0.004, 0.17, { segments: 6 }));
  b.collideBox(w, 0.75, d, { z: -d / 2 });
}

/** Towels on a rail with a peştemal, put it at y = 1.1. */
export function towelRail(b: B, { w = 0.55 }: Look): void {
  b.mat('chrome').tube([[-w / 2, 0, 0], [-w / 2, 0, -0.07], [w / 2, 0, -0.07], [w / 2, 0, 0]], 0.009);
  b.mat('fabric', '#f2ede0').box(w * 0.42, 0.52, 0.04, { x: -w * 0.23, y: -0.51, z: -0.07, round: 0.018 }).mat('fabric', '#c25a44').box(w * 0.42, 0.62, 0.03, { x: w * 0.23, y: -0.61, z: -0.07, bevel: 0.01 }).mat('fabric', '#f2ede0');
  for (const y of [-0.5, -0.44, -0.12, -0.06]) b.box(w * 0.424, 0.018, 0.033, { x: w * 0.23, y, z: -0.07 });
}

/** Bathroom mat. */
export function bathMat(b: B, { w = 0.7, d = 0.45, color = '#6f9aa0' }: Look): void {
  b.mat('carpet', color).box(w, 0.018, d, { round: 0.008 });
}

/** Brazier-shaped copper pot with dried flowers. */
export function copperPot(b: B, { h = 0.35 }: Look): void {
  b.mat('metal-plate', '#b8703a').lathe([[h * 0.28, 0], [h * 0.42, h * 0.3], [h * 0.34, h * 0.75], [h * 0.4, h], [h * 0.38, h], [0, h * 0.7]], { segments: 26 });
  for (let i = 0; i < 16; i++) {
    const a = i * 2.4, r = 0.02 + i * 0.006;
    b.mat('bark', '#8a7748').tube([[0, h * 0.8, 0], [Math.cos(a) * r, h + 0.2 + (i % 4) * 0.05, Math.sin(a) * r]], 0.003, { segments: 4 }).mat('food', i % 2 ? '#c9a45a' : '#a85f6b').sphere(0.017, { x: Math.cos(a) * r, y: h + 0.19 + (i % 4) * 0.05, z: Math.sin(a) * r, segments: 6 });
  }
}
