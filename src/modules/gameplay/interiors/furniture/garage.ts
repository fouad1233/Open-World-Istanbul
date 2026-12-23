import type { ModelBuilderApi } from '@contracts';
import type { Look } from './index.ts';

type B = ModelBuilderApi;

/** Workbench with a vice, tins of paint and a radio-sized mess; back at z = 0. */
export function workbench(b: B, { w = 2.4 }: Look): void {
  const d = 0.65;
  b.mat('wood-light', '#a47f52').box(w, 0.06, d, { y: 0.84, z: -d / 2, bevel: 0.006 }).mat('metal-painted', '#2f5f8a').box(0.6, 0.76, d - 0.06, { x: w / 2 - 0.34, y: 0.06, z: -d / 2 });
  for (let i = 0; i < 4; i++) b.mat('metal-painted', '#c43a2e').box(0.55, 0.16, 0.015, { x: w / 2 - 0.34, y: 0.1 + i * 0.18, z: -d + 0.02, bevel: 0.004 }).mat('chrome').box(0.3, 0.015, 0.02, { x: w / 2 - 0.34, y: 0.22 + i * 0.18, z: -d + 0.005 });
  for (const x of [-w / 2 + 0.06, w * 0.08]) for (const z of [-0.06, -d + 0.06]) b.mat('steel').box(0.05, 0.84, 0.05, { x, z });
  b.mat('steel').box(w * 0.55, 0.03, d - 0.1, { x: -w * 0.2, y: 0.22, z: -d / 2 });
  b.mat('metal-painted', '#3a5f7c').at({ x: -w / 2 + 0.3, y: 0.9, z: -d + 0.16 }, (c) => c.box(0.14, 0.09, 0.14).box(0.16, 0.07, 0.05, { y: 0.09, z: -0.06 }).box(0.16, 0.07, 0.05, { y: 0.09, z: 0.04 }).mat('steel').tube([[0, 0.09, -0.08], [0, 0.09, -0.19]], 0.012).tube([[-0.09, 0.09, -0.18], [0.09, 0.09, -0.18]], 0.006));
  ['#c2362c', '#1f3f77', '#e3c34a', '#f3f3f0', '#2f5e41'].forEach((tone, i) => b.mat('metal-plate', '#c5cacc').cylinder(0.055, 0.13, { x: -0.25 + i * 0.13, y: 0.9, z: -0.12 - (i % 2) * 0.06, segments: 16 }).mat('metal-painted', tone).cylinder(0.05, 0.004, { x: -0.25 + i * 0.13, y: 1.03, z: -0.12 - (i % 2) * 0.06, segments: 16 }).cylinder(0.0565, 0.05, { x: -0.25 + i * 0.13, y: 0.93, z: -0.12 - (i % 2) * 0.06, segments: 16 }));
  // Spray gun and a rag.
  b.mat('steel').box(0.18, 0.05, 0.035, { x: 0.05, y: 0.9, z: -0.42, ry: 0.3, bevel: 0.01 }).mat('fabric', '#8c4a3a').box(0.22, 0.025, 0.17, { x: 0.45, y: 0.9, z: -0.4, ry: 0.5, round: 0.01 });
  b.collideBox(w, 0.92, d, { z: -d / 2 });
}

/** Pegboard with spanners in order of size, saws and a calendar of sea views. Put it at y = 1.15. */
export function toolWall(b: B, { w = 2.4, h = 1 }: Look): void {
  b.mat('wood-light', '#c2a272').box(w, h, 0.02, { z: -0.01 });
  for (let i = 0; i < 12; i++) {
    const l = 0.12 + i * 0.016, x = -w / 2 + 0.12 + i * 0.085;
    b.mat('steel').box(0.016, l, 0.007, { x, y: h - 0.14 - l, z: -0.027 }).at({ x, y: h - 0.14, z: -0.027, rx: -Math.PI / 2 }, (c) => c.torus(0.014, 0.005, { segments: 10 }));
  }
  for (let i = 0; i < 6; i++) b.mat('plastic', i % 2 ? '#d9442e' : '#e0b32e').cylinder(0.013, 0.1, { x: w * 0.02 + i * 0.07, y: h * 0.42, z: -0.035, segments: 8 }).mat('steel').cylinder(0.004, 0.13, { x: w * 0.02 + i * 0.07, y: h * 0.42 - 0.13, z: -0.035, segments: 6 });
  b.mat('steel').at({ x: -w * 0.3, y: 0.22, z: -0.025, rz: 0.2 }, (c) => c.box(0.5, 0.1, 0.003).mat('wood-dark').box(0.12, 0.13, 0.025, { x: 0.3 })).mat('wood-light').box(0.025, 0.32, 0.025, { x: w * 0.2, y: 0.05, z: -0.035 }).mat('steel').box(0.12, 0.03, 0.03, { x: w * 0.2, y: 0.35, z: -0.035 });
  b.mat('paper', '#f5efe0').box(0.3, 0.42, 0.004, { x: w / 2 - 0.24, y: 0.3, z: -0.022 }).mat('paper', '#3f7f9c').box(0.27, 0.2, 0.006, { x: w / 2 - 0.24, y: 0.5, z: -0.022 });
}

/** Stack of tyres. */
export function tyres(b: B, { h = 4 }: Look): void {
  for (let i = 0; i < h; i++) b.mat('rubber').lathe([[0.2, 0.02], [0.31, 0], [0.335, 0.04], [0.335, 0.16], [0.31, 0.2], [0.2, 0.18]], { x: (i % 2) * 0.03, y: i * 0.2, z: (i % 3) * 0.015, segments: 26 });
  b.collideCylinder(0.34, h * 0.2);
}

/** Steel shelf with canisters, boxes and a row of number plates from better days. */
export function rack(b: B, { w = 1.8, h = 2 }: Look): void {
  const d = 0.5;
  for (const x of [-1, 1]) for (const z of [-0.025, -d + 0.025]) b.mat('metal-painted', '#4d5358').box(0.04, h, 0.04, { x: x * (w / 2 - 0.02), z });
  for (let r = 0; r < 4; r++) {
    const y = 0.12 + r * ((h - 0.2) / 3);
    b.mat('metal-painted', '#5e656b').box(w, 0.03, d, { y, z: -d / 2 });
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.12; x += b.random(0.26, 0.4)) {
      const kind = b.random(), tall = b.random(0.18, 0.34);
      if (kind < 0.35) b.mat('plastic', ['#b8322c', '#28507a', '#d9a22e'][Math.floor(b.random(0, 2.99))]).box(0.2, tall, 0.26, { x, y: y + 0.03, z: -d / 2, round: 0.02 }).box(0.05, 0.04, 0.05, { x: x + 0.05, y: y + 0.03 + tall, z: -d / 2 - 0.06 });
      else if (kind < 0.75) b.mat('paper', '#b98f5d').box(0.24, tall * 0.8, 0.32, { x, y: y + 0.03, z: -d / 2, ry: b.random(-0.15, 0.15) });
      else b.mat('metal-plate', '#9fa6aa').cylinder(0.09, tall, { x, y: y + 0.03, z: -d / 2, segments: 16 });
    }
  }
  b.collideBox(w, h, d, { z: -d / 2 });
}

/** Marked bay on the floor, 2.8 x 5.4 m, with an old oil stain. */
export function bay(b: B, { w = 2.8, d = 5.4 }: Look): void {
  b.mat('line-yellow').box(0.08, 0.004, d, { x: -w / 2 }).box(0.08, 0.004, d, { x: w / 2 }).box(w, 0.004, 0.08, { z: d / 2 }).mat('asphalt', '#23201e').cylinder(0.32, 0.003, { x: 0.3, z: -0.6, segments: 14 }).cylinder(0.14, 0.0035, { x: -0.2, z: 0.4, segments: 12 });
}

/** Rolled-up sectional gate in its frame, 0 = floor; front to -Z is the room. */
export function gate(b: B, { w = 4.6, h = 2.7 }: Look): void {
  for (let i = 0; i < 6; i++) b.mat('metal-painted', '#8fa0a8').box(w, h / 6 - 0.012, 0.05, { y: (i * h) / 6, z: -0.03, bevel: 0.01 }).box(w - 0.2, 0.05, 0.02, { y: ((i + 0.4) * h) / 6, z: -0.06, bevel: 0.008 });
  for (const s of [-1, 1]) b.mat('steel').box(0.1, h + 0.1, 0.1, { x: s * (w / 2 + 0.05), z: -0.05 });
  b.box(w + 0.2, 0.12, 0.12, { y: h, z: -0.06 }).mat('led-white', '#e8f2ff').box(w * 0.4, 0.03, 0.05, { y: h + 0.2, z: -0.05 });
}

/** Fluorescent tube lamp, hangs at y = 0. */
export function tubeLight(b: B, { w = 1.5 }: Look): void {
  b.mat('metal-painted', '#d8dcdc').box(w, 0.05, 0.14, { y: 0, bevel: 0.01 }).mat('led-white', '#f2f6ff').box(w - 0.06, 0.02, 0.05, { y: -0.02 });
  for (const s of [-1, 1]) b.mat('steel').cylinder(0.003, 0.4, { x: s * w * 0.4, y: 0.05, segments: 4 });
}
