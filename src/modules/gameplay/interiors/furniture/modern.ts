import type { ModelBuilderApi } from '@contracts';
import type { Look } from './index.ts';

type B = ModelBuilderApi;

/** Low sofa without arms at one end, for rooms with more view than walls. Back at z = 0. */
export function lowSofa(b: B, { w = 2.8, color = '#c9c4b8', color2 = '#3b4a56' }: Look): void {
  const d = 0.98, n = Math.round(w / 0.9);
  b.mat('steel').box(w - 0.2, 0.03, 0.05, { y: 0.08, z: -0.2 }).box(w - 0.2, 0.03, 0.05, { y: 0.08, z: -d + 0.2 });
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) for (const z of [-0.2, -d + 0.2]) b.box(0.04, 0.1, 0.05, { x, z });
  b.mat('fabric', color).box(w, 0.16, d, { y: 0.11, z: -d / 2, round: 0.05 }).box(0.16, 0.42, d, { x: w / 2 - 0.08, y: 0.13, z: -d / 2, round: 0.06 });
  for (let i = 0; i < n; i++) {
    const each = (w - 0.17) / n, x = -w / 2 + each * (i + 0.5);
    b.box(each - 0.01, 0.17, d - 0.22, { x, y: 0.26, z: -d / 2 - 0.1, round: 0.055 }).at({ x, y: 0.36, z: -0.2, rx: 0.14 }, (c) => c.box(each - 0.02, 0.4, 0.2, { round: 0.08 }));
  }
  for (const [x, tone] of [[-w * 0.34, color2], [-w * 0.24, '#b8863b'], [w * 0.3, color2]] as const) b.at({ x, y: 0.42, z: -0.42, rx: 0.42, rz: 0.08 }, (c) => c.mat('fabric', tone).box(0.44, 0.44, 0.13, { round: 0.06 }));
  b.collideBox(w, 0.44, d, { z: -d / 2 }).collideBox(w, 0.78, 0.3, { z: -0.15 });
}

/** Marble slab on brass legs. */
export function marbleTable(b: B, { w = 1.1, d = 0.7, h = 0.36, color = '#ded9d0' }: Look): void {
  b.mat('marble', color).box(w, 0.035, d, { y: h - 0.035, bevel: 0.006 }).mat('brass');
  for (const x of [-1, 1]) b.tube([[x * (w / 2 - 0.12), h - 0.03, -d / 2 + 0.08], [x * (w / 2 - 0.12), 0.01, -d / 2 + 0.08], [x * (w / 2 - 0.12), 0.01, d / 2 - 0.08], [x * (w / 2 - 0.12), h - 0.03, d / 2 - 0.08]], 0.013);
  b.collideBox(w, h, d);
}

/** Kitchen island with bar stools on the -Z side. */
export function island(b: B, { w = 2.4, d = 0.95, color = '#23282c', color2 = '#d9d4c8' }: Look): void {
  b.mat('wood-dark', color).box(w - 0.1, 0.82, d - 0.34, { y: 0.05, z: 0.12, bevel: 0.004 }).mat('marble', color2).box(w, 0.045, d, { y: 0.87, bevel: 0.006 }).box(0.045, 0.87, d, { x: -w / 2 + 0.0225 }).box(0.045, 0.87, d, { x: w / 2 - 0.0225 });
  for (let x = -w / 2 + 0.5; x < w / 2 - 0.2; x += 0.62) b.at(x, 0, -d / 2 - 0.12, (c) => {
    c.mat('steel').cylinder(0.19, 0.015, { segments: 24 }).cylinder(0.022, 0.62, { segments: 10 }).torus(0.13, 0.009, { y: 0.22, segments: 20 }).mat('leather', '#8a5a34').box(0.38, 0.07, 0.36, { y: 0.62, round: 0.03 }).box(0.38, 0.17, 0.045, { y: 0.68, z: -0.17, round: 0.02 });
    c.collideCylinder(0.19, 0.7);
  });
  b.mat('iznik').lathe([[0.05, 0], [0.16, 0.06], [0.155, 0.064], [0, 0.012]], { x: w * 0.22, y: 0.915, segments: 24 }).mat('glass', '#cfdadc').lathe([[0.05, 0], [0.06, 0.12], [0.035, 0.24], [0.045, 0.3]], { x: -w * 0.32, y: 0.915, z: 0.1, segments: 18 });
  b.collideBox(w, 0.92, d);
}

/** Tall fitted cupboards without handles; back at z = 0. */
export function fittedWall(b: B, { w = 2.4, h = 2.4, d = 0.6, color = '#2c3236' }: Look): void {
  const n = Math.round(w / 0.6);
  b.mat('iron-black').box(w, h, d - 0.02, { z: -(d - 0.02) / 2 });
  for (let i = 0; i < n; i++) b.mat('wood-dark', color).box(w / n - 0.006, h - 0.08, 0.02, { x: -w / 2 + (w / n) * (i + 0.5), y: 0.07, z: -d + 0.01, bevel: 0.002 });
  b.collideBox(w, h, d, { z: -d / 2 });
}

/** Big canvas with a few brush strokes. */
export function canvas(b: B, { w = 1.6, h = 1.1, color = '#e6dfd0', color2 = '#1f4a63' }: Look): void {
  b.mat('paper', color).box(w, h, 0.04, { z: -0.02 });
  const tones = [color2, '#c6572f', '#d9a441', '#22262a'];
  for (let i = 0; i < 9; i++) b.mat('paper', tones[i % 4]).at({ x: b.random(-w * 0.3, w * 0.3), y: h * b.random(0.2, 0.75), z: -0.0405 - i * 0.0004, rz: b.random(-0.5, 0.5) }, (c) => c.box(b.random(0.15, w * 0.45), b.random(0.04, h * 0.2), 0.001));
}

/** Telescope on a tripod, looks through the window (-Z). */
export function telescope(b: B, _: Look): void {
  for (let i = 0; i < 3; i++) b.mat('wood-light', '#b07c44').tube([[0, 1.15, 0], [Math.cos(i * 2.09 + 0.5) * 0.38, 0, Math.sin(i * 2.09 + 0.5) * 0.38]], 0.013);
  b.mat('brass').sphere(0.045, { y: 1.12, segments: 12 }).at({ y: 1.24, rx: -Math.PI / 2 + 0.12 }, (c) => c.cylinder(0.045, 0.65, { y: -0.3, segments: 18 }).cylinder(0.054, 0.05, { y: 0.33, segments: 18 }).cylinder(0.028, 0.16, { y: -0.45, segments: 14 }));
  b.collideCylinder(0.25, 1.3);
}

/** Luggage rack with an open suitcase. */
export function suitcase(b: B, _: Look): void {
  b.mat('wood-dark').box(0.68, 0.03, 0.45, { y: 0.42 });
  for (const s of [-1, 1]) b.tube([[s * 0.3, 0.42, -0.2], [s * 0.3, 0, 0.2]], 0.013).tube([[s * 0.3, 0.42, 0.2], [s * 0.3, 0, -0.2]], 0.013);
  b.mat('leather', '#7a4a2a').box(0.64, 0.14, 0.42, { y: 0.45, bevel: 0.015 }).at({ y: 0.59, z: 0.21, rx: 0.35 }, (c) => c.box(0.64, 0.4, 0.06, { bevel: 0.015 }).mat('fabric', '#c9b48a').box(0.58, 0.34, 0.063, { y: 0.03, z: -0.002 }));
  for (let i = 0; i < 5; i++) b.mat('fabric', ['#e9e3d4', '#46617a', '#9c4238', '#dcc27a', '#5f7550'][i]).box(0.19, 0.05, 0.17, { x: -0.2 + (i % 3) * 0.2, y: 0.58, z: i > 2 ? -0.1 : 0.09, round: 0.02 });
  b.collideBox(0.66, 0.6, 0.45);
}
