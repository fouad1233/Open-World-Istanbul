import type { ModelBuilderApi } from '@contracts';
import { cupboardDoors, WORKTOP } from '../shapes/kitchen.ts';
import type { Look } from './index.ts';

type B = ModelBuilderApi;
const CABINET = '#7f9a92', STONE = '#e4e0d6';

/** Base cupboards with a worktop, back at z = 0; the same height as cooker and sink. */
export function counter(b: B, { w = 1, color = CABINET, color2 = STONE }: Look): void {
  const d = 0.58;
  b.mat('white', color).box(w, 0.74, d - 0.04, { y: 0.1, z: -d / 2 + 0.02, skip: 'tb' }).mat('iron-black').box(w - 0.02, 0.1, d - 0.1, { z: -d / 2 + 0.05, skip: 'tb' });
  cupboardDoors(b, w, Math.max(1, Math.round(w / 0.5)), color, -d);
  b.mat('marble', color2).box(w, 0.04, d + 0.02, { y: WORKTOP - 0.04, z: -(d + 0.02) / 2, bevel: 0.004 });
  b.collideBox(w, 0.9, d, { z: -d / 2 });
}

/** Wall cupboards; put them at y = 1.45. */
export function wallCupboard(b: B, { w = 1, h = 0.7, color = CABINET }: Look): void {
  const d = 0.33;
  b.mat('white', color).box(w, h, d, { z: -d / 2 });
  cupboardDoors(b, w, Math.max(1, Math.round(w / 0.5)), color, -d, 0.01, h - 0.02);
  b.box(w + 0.03, 0.04, d + 0.04, { y: h, z: -d / 2, bevel: 0.01 });
  b.collideBox(w, h, d, { z: -d / 2 });
}

/** Everything that stands on a worktop: jars, oil, breadboard with bread, cutting knife, spice rack. Put it at y = 0.88. */
export function worktopThings(b: B, { w = 1 }: Look): void {
  const tones = ['#7c2d1c', '#c29a3a', '#8a9a4d', '#d8cdb4', '#b34a2a', '#4a3a2c'];
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.07 + i * 0.085, h = 0.1 + (i % 3) * 0.02;
    b.mat('plastic', tones[i]).cylinder(0.032, h * 0.75, { x, z: -0.08, segments: 12 }).mat('glass', '#dfe8e6').cylinder(0.035, h, { x, z: -0.08, segments: 12 }).mat('wood-light').cylinder(0.034, 0.02, { x, y: h, z: -0.08, segments: 12 });
  }
  // Olive oil tin, bottle, breadboard.
  b.mat('metal-plate', '#4f7a43').box(0.11, 0.2, 0.08, { x: w / 2 - 0.1, z: -0.09, bevel: 0.006 }).mat('gold').box(0.085, 0.08, 0.002, { x: w / 2 - 0.1, y: 0.07, z: -0.131 }).mat('glass', '#5d7436').lathe([[0.034, 0], [0.034, 0.16], [0.013, 0.21], [0.013, 0.27]], { x: w / 2 - 0.22, z: -0.09, segments: 14 });
  b.at({ x: w * 0.08, z: -0.34, ry: 0.15 }, (c) => {
    c.mat('wood-light').box(0.36, 0.02, 0.22, { bevel: 0.006 });
    c.mat('food', '#c98a45').box(0.22, 0.075, 0.1, { x: -0.03, y: 0.02, round: 0.035 });
    for (let i = 0; i < 3; i++) c.mat('food', '#efdcb4').at({ x: 0.1 + i * 0.022, y: 0.02, rz: -0.5 - i * 0.2 }, (k) => k.box(0.014, 0.07, 0.09, { round: 0.006 }));
    c.mat('steel').box(0.17, 0.003, 0.028, { x: 0.02, y: 0.021, z: -0.09 }).mat('wood-dark').box(0.1, 0.016, 0.022, { x: 0.15, y: 0.02, z: -0.09 });
  });
}

/** Tomatoes, peppers, aubergine and lemons in a bowl. */
export function fruitBowl(b: B, _: Look): void {
  b.mat('iznik').lathe([[0.05, 0], [0.13, 0.05], [0.15, 0.085], [0.145, 0.085], [0.12, 0.052], [0, 0.015]], { segments: 26 });
  const items = [['#c9302a', 0.036], ['#e7c53a', 0.03], ['#d98324', 0.038], ['#c9302a', 0.034], ['#7fa53c', 0.034], ['#e7c53a', 0.03], ['#b8322f', 0.036]] as const;
  items.forEach(([tone, r], i) => b.mat('food', tone).sphere(r, { x: i ? Math.cos(i * 1.05) * 0.075 : 0, y: i ? 0.045 : 0.075, z: i ? Math.sin(i * 1.05) * 0.075 : 0, segments: 14, squash: 0.92 }));
}

/** Breakfast for two: olives, cheese, honey, simit in a basket. Lies on a table of 1.2 m; keep the middle free for hot dishes. */
export function breakfast(b: B, _: Look): void {
  const bowl = (x: number, z: number, tone: string, bits: number): void => {
    b.mat('white', '#fbf8f0').lathe([[0.03, 0], [0.055, 0.025], [0.052, 0.026], [0, 0.008]], { x, z, segments: 18 });
    for (let i = 0; i < bits; i++) b.mat('food', tone).sphere(0.011, { x: x + Math.cos(i * 2.4) * 0.011 * Math.sqrt(i), y: 0.012, z: z + Math.sin(i * 2.4) * 0.011 * Math.sqrt(i), segments: 7 });
  };
  bowl(-0.38, 0.1, '#2c2622', 14);
  bowl(-0.46, -0.03, '#6c7a35', 14);
  b.mat('white', '#fbf8f0').lathe([[0.05, 0], [0.09, 0.012], [0.088, 0.015], [0, 0.007]], { x: -0.3, z: -0.14, segments: 20 }).mat('food', '#f6f1e2').box(0.075, 0.028, 0.055, { x: -0.3, y: 0.008, z: -0.14, ry: 0.4, bevel: 0.004 });
  b.at({ x: 0.42, z: 0.04 }, (c) => {
    c.mat('canvas-awning', '#b98b4e').lathe([[0.1, 0], [0.14, 0.055], [0.135, 0.055], [0, 0.01]], { segments: 22 });
    for (let i = 0; i < 3; i++) c.at({ x: (i - 1) * 0.025, y: 0.03 + i * 0.018, z: (i % 2) * 0.03, rx: 0.12 * (i - 1), rz: 0.1 }, (k) => k.mat('food', '#b8651f').torus(0.06, 0.016, { segments: 20 }));
  });
}

/** Front-loading washing machine with a basket of laundry on top. */
export function washingMachine(b: B, _: Look): void {
  b.mat('white').box(0.6, 0.85, 0.55, { z: -0.275, round: 0.02 }).mat('plastic', '#d9dcdd').box(0.56, 0.1, 0.01, { y: 0.73, z: -0.553 });
  b.at({ y: 0.42, z: -0.555, rx: -Math.PI / 2 }, (c) => c.mat('chrome').lathe([[0.15, 0], [0.19, 0.012], [0.2, 0]], { segments: 30 }).mat('glass-dark', '#1b2328').dome(0.155, { rise: 0.05, segments: 26 }));
  b.mat('chrome').at({ x: 0.2, y: 0.78, z: -0.56, rx: -Math.PI / 2 }, (c) => c.cylinder(0.026, 0.02, { segments: 16 })).mat('led-green').box(0.008, 0.008, 0.003, { x: 0.1, y: 0.777, z: -0.56 });
  b.mat('plastic', '#87a9b8').lathe([[0.17, 0.85], [0.22, 1.05]], { z: -0.27, segments: 20 });
  for (let i = 0; i < 7; i++) b.mat('fabric', ['#e8e3d6', '#a84a3d', '#4f7185', '#dcc27a'][i % 4]).box(0.17, 0.07, 0.14, { x: Math.cos(i * 1.9) * 0.08, y: 0.97 + (i % 3) * 0.035, z: -0.27 + Math.sin(i * 1.9) * 0.08, ry: i, round: 0.032 });
  b.collideBox(0.6, 1, 0.56, { z: -0.28 });
}

/** Wall-hung boiler with its pipes, as in every flat since natural gas arrived. Put it at y = 1.5. */
export function boiler(b: B, _: Look): void {
  b.mat('white').box(0.42, 0.7, 0.3, { z: -0.15, round: 0.02 }).mat('plastic', '#3a4147').box(0.2, 0.06, 0.006, { y: 0.09, z: -0.302 }).mat('led-green').box(0.05, 0.02, 0.003, { x: 0.02, y: 0.11, z: -0.306 });
  b.mat('metal-plate', '#dfe2e2').cylinder(0.05, 0.25, { y: 0.7, z: -0.12, segments: 14 });
  for (const x of [-0.14, -0.05, 0.05, 0.14]) b.mat(x === 0.14 ? 'metal-painted' : 'copper-green', x === 0.14 ? '#d9b13b' : '#b87345').tube([[x, 0, -0.1], [x, -0.35, -0.03], [x, -0.55, -0.03]], 0.009);
}
