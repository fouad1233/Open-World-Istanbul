/** Things on a worktop, kitchen table and chairs, bins. */
import type { PropSet } from '../types.ts';
import { bottle, loaf, simit, teaGlass } from './goods.ts';
import { type B, board, flat, handle, legs, moving, panel, pick, plain, rod, seat, stand, turned } from './parts.ts';

const STEEL = '#c9cdd0', RED = '#b8322a';

/** Microwave oven 0.48 m, node `door` with hinge at the side, node `light`. */
export function microwave(b: B): void {
  const w = 0.48, h = 0.28, d = 0.36, f = -d / 2;
  if (plain(b, ['white', '#e8e8e4', w, h, d])) return;
  b.mat('white', '#e8e8e4').box(w, 0.03, d).box(w, 0.03, d, { y: h - 0.03 }).box(0.13, h, d, { x: -w / 2 + 0.065 }).box(0.02, h, d, { x: w / 2 - 0.01 }).box(w, h, 0.03, { z: d / 2 - 0.015 });
  b.mat('white').cylinder(0.12, 0.008, { x: 0.05, y: 0.034, segments: 16 });
  moving(b, 'light', [0.05, h - 0.04, 0], (c) => c.mat('led-white', '#ffe6b8').box(0.08, 0.008, 0.05));
  b.mat('black');
  panel(b, 0.1, h - 0.04, -w / 2 + 0.065, 0.02, f - 0.001);
  b.mat('led-green');
  panel(b, 0.07, 0.022, -w / 2 + 0.065, h - 0.06, f - 0.002);
  b.mat('plastic', '#9aa0a4');
  for (let i = 0; i < 9; i++) panel(b, 0.02, 0.014, -w / 2 + 0.04 + (i % 3) * 0.026, 0.1 + Math.floor(i / 3) * 0.03, f - 0.002);
  moving(b, 'door', [w / 2, 0.006, f], (c) => {
    c.mat('white', '#e8e8e4').box(w - 0.135, h - 0.012, 0.02, { x: -(w - 0.135) / 2, z: -0.01, bevel: 0.004 }).mat('glass-dark').box(w - 0.21, h - 0.09, 0.002, { x: -(w - 0.135) / 2, y: 0.04, z: -0.021 });
    handle(c, 0.2, -(w - 0.135) + 0.025, h / 2, -0.02, true);
  });
}

/** Electric kettle on its base, node `lid`. */
export function kettle(b: B, o: { color?: string } = {}): void {
  const { color = STEEL } = o;
  if (plain(b, ['metal-painted', color, 0.15, 0.22, 0.15])) return;
  b.mat('black').cylinder(0.085, 0.02, { segments: 16 }).mat('metal-painted', color);
  turned(b, [[0.082, 0], [0.078, 0.1], [0.06, 0.18], [0.058, 0.19]], 0, 0.02, 0, 18);
  b.at({ y: 0.17, z: -0.055, rx: -0.6 }, (c) => c.box(0.04, 0.05, 0.03, { taper: [0.4, 1] }));
  b.mat('black');
  rod(b, [[0, 0.2, 0.05], [0, 0.21, 0.11], [0, 0.17, 0.13], [0, 0.07, 0.115], [0, 0.05, 0.075]], 0.012, 6);
  moving(b, 'lid', [0, 0.21, 0.055], (c) => c.mat('black').cylinder(0.057, 0.01, { z: -0.055, segments: 14 }).sphere(0.012, { y: 0.008, z: -0.055, segments: 6 }));
}

/** The double teapot of every Turkish kitchen: strong tea brews above, water boils below. The upper pot is the node `lid`. */
export function doubleTeapot(b: B, o: { color?: string } = {}): void {
  const { color = STEEL } = o;
  if (plain(b, ['metal-painted', color, 0.18, 0.3, 0.18])) return;
  const pot = (c: B, r: number, h: number): void => {
    c.mat('metal-painted', color);
    turned(c, [[r * 0.85, 0], [r, h * 0.12], [r * 0.98, h * 0.6], [r * 0.72, h], [r * 0.68, h]], 0, 0, 0, 20);
    // Spout to the right of the cook, handle to his left.
    c.at({ x: -r * 0.9, y: h * 0.3, rz: 0.75 }, () => c.cylinder(r * 0.17, h * 0.85, { top: r * 0.09, segments: 8 }));
    c.mat('black');
    rod(c, [[r * 0.8, h * 0.9, 0], [r * 1.5, h * 0.85, 0], [r * 1.55, h * 0.45, 0], [r * 1.4, h * 0.2, 0]], r * 0.09, 6);
  };
  pot(b, 0.1, 0.14);
  moving(b, 'lid', [0, 0.14, 0], (c) => {
    pot(c, 0.075, 0.1);
    c.mat('metal-painted', color).dome(0.054, { y: 0.1, rise: 0.018, segments: 14 }).mat('black').sphere(0.011, { y: 0.116, segments: 8 });
  });
}

/** Toaster with two slices looking out. */
export function toaster(b: B, o: { color?: string } = {}): void {
  const { color = RED } = o;
  if (plain(b, ['metal-painted', color, 0.27, 0.18, 0.17])) return;
  b.mat('metal-painted', color).box(0.27, 0.17, 0.16, { y: 0.012, round: 0.035 }).mat('black').box(0.25, 0.015, 0.14);
  for (const z of [-0.03, 0.03]) b.mat('black').box(0.17, 0.003, 0.024, { y: 0.181, z }).mat('food', '#c98a45').box(0.12, 0.05, 0.014, { y: 0.17, z, bevel: 0.006 });
  b.mat('chrome').box(0.02, 0.014, 0.03, { x: -0.142, y: 0.12 }).at({ x: -0.137, y: 0.05, rz: Math.PI / 2 }, (c) => c.cylinder(0.014, 0.012, { segments: 10 }));
}

/** Frying pan or pot; `lid` closes the pot with a node. */
export function pan(b: B, o: { kind?: 'pan' | 'pot' | 'copper'; r?: number } = {}): void {
  const { kind = 'pan', r = kind === 'pan' ? 0.13 : 0.12 } = o, h = kind === 'pan' ? 0.045 : 0.15;
  const mat = kind === 'copper' ? 'metal-painted' : kind === 'pan' ? 'iron-black' : 'metal-painted', tint = kind === 'copper' ? '#b0643a' : kind === 'pot' ? '#b2b7ba' : undefined;
  if (plain(b, [mat, tint, r * 2, h, r * 2])) return;
  b.mat(mat, tint);
  turned(b, [[0, 0], [r * 0.88, 0], [r, h], [r * 0.97, h], [r * 0.86, 0.006], [0, 0.006]], 0, 0, 0, 20);
  if (kind === 'pan') { b.mat('black').at({ y: h * 0.8, z: -r - 0.09, rx: 0.12 }, (c) => c.box(0.026, 0.016, 0.2, { bevel: 0.005 })); return; }
  for (const s of [-1, 1]) rod(b, [[s * r * 0.98, h * 0.75, -0.035], [s * (r + 0.035), h * 0.78, -0.03], [s * (r + 0.035), h * 0.78, 0.03], [s * r * 0.98, h * 0.75, 0.035]], 0.006, 5);
  moving(b, 'lid', [0, h, 0], (c) => c.mat(mat, tint).dome(r * 1.01, { rise: 0.03, segments: 20 }).mat('black').cylinder(0.012, 0.02, { y: 0.03, top: 0.018, segments: 8 }));
}

/** Rail with ladles, whisk, pan and copper pot hanging from hooks; the rail is at y = 0.5. */
export function panRail(b: B, o: { w?: number } = {}): void {
  const { w = 1 } = o;
  if (plain(b, ['metal-painted', '#b2b7ba', w, 0.03, 0.03, 0, 0.5])) return;
  b.mat('chrome').box(w, 0.014, 0.014, { y: 0.5, z: -0.03 });
  for (const s of [-1, 1]) b.box(0.012, 0.012, 0.04, { x: s * (w / 2 - 0.04), y: 0.501, z: -0.01 });
  for (let i = 0; i < 6; i++) {
    const x = -w / 2 + 0.1 + i * (w - 0.2) / 5, big = i > 3;
    b.mat('metal-painted', '#b2b7ba').box(0.004, big ? 0.05 : 0.02, 0.004, { x, y: big ? 0.455 : 0.485, z: -0.038 });
    if (big) b.at({ x, y: 0.32, z: -0.038, rx: -Math.PI / 2 }, (c) => c.mat(i === 4 ? 'iron-black' : 'metal-painted', i === 4 ? undefined : '#b0643a').cylinder(0.1, 0.035, { top: 0.115, segments: 16 }).box(0.018, 0.008, 0.06, { z: -0.12, y: 0.025 }));
    else {
      b.box(0.014, 0.26, 0.004, { x, y: 0.225, z: -0.038 });
      if (i === 1) b.box(0.07, 0.09, 0.004, { x, y: 0.15, z: -0.038 }); else if (i === 3) b.sphere(0.035, { x, y: 0.15, z: -0.038, segments: 8, squash: 1.6 }); else b.sphere(0.04, { x, y: 0.165, z: -0.05, segments: 8, squash: 0.7 });
    }
  }
}

/** Draining rack with washed plates and glasses. */
export function plateRack(b: B): void {
  if (plain(b, ['white', '#e8ecec', 0.42, 0.2, 0.26])) return;
  b.mat('plastic', '#4a7f8a').box(0.44, 0.012, 0.3, { bevel: 0.004 }).mat('chrome');
  for (const z of [-0.12, 0.12]) for (const y of [0.05, 0.13]) b.box(0.4, 0.006, 0.006, { y, z });
  for (const x of [-0.2, 0.2]) for (const z of [-0.12, 0.12]) b.box(0.006, 0.13, 0.006, { x, y: 0.006, z });
  for (let i = 0; i < 7; i++) b.at({ x: -0.16 + i * 0.034, y: 0.02, rz: Math.PI / 2 - 0.1 }, (c) => c.mat('white', i % 3 ? '#f7f4ec' : '#cfdfe6').cylinder(0.075, 0.006, { x: 0.1, top: 0.1, segments: 16 }));
  for (const z of [-0.07, 0, 0.07]) b.mat('glass', '#e3edef').cylinder(0.03, 0.1, { x: 0.14, y: 0.014, z, segments: 10 });
}

/** Knife block with six knives. */
export function knifeBlock(b: B): void {
  if (plain(b, ['wood-dark', undefined, 0.1, 0.22, 0.14])) return;
  b.at({ rx: 0.32, y: 0.018, z: 0.02 }, (c) => {
    c.mat('wood-dark', '#7a5233').box(0.1, 0.2, 0.11, { bevel: 0.004 });
    for (let i = 0; i < 6; i++) c.mat('black').box(0.018, 0.09 - (i % 3) * 0.015, 0.022, { x: -0.03 + (i % 3) * 0.03, y: 0.2, z: i < 3 ? -0.025 : 0.025, bevel: 0.004 });
  });
  b.mat('wood-dark', '#7a5233').box(0.1, 0.05, 0.13, { z: 0.02 });
}

/** Two-storey spice rack with twelve jars. */
export function spiceRack(b: B): void {
  if (plain(b, ['wood-light', undefined, 0.36, 0.26, 0.09])) return;
  b.mat('wood-light');
  for (const y of [0, 0.13]) board(b, 0.36, 0.012, 0.08, 0, y);
  for (const s of [-1, 1]) board(b, 0.012, 0.26, 0.08, s * 0.18);
  const tones = ['#a3240f', '#c78a1c', '#4a3a1c', '#6f7a35', '#8a4a22', '#e0c890'];
  for (let i = 0; i < 12; i++) {
    const x = -0.145 + (i % 6) * 0.058, y = i < 6 ? 0.012 : 0.142;
    b.mat('food', tones[(i * 5) % 6]).cylinder(0.021, 0.06, { x, y, segments: 8 }).mat('glass', '#e3edef').cylinder(0.023, 0.075, { x, y, segments: 8 }).mat('metal-painted', '#b2b7ba').cylinder(0.024, 0.014, { x, y: y + 0.075, segments: 8 });
  }
}

/** Bread box with a roll-up front: node `lid` turns about x; loaves inside. */
export function breadBox(b: B): void {
  const w = 0.42, h = 0.22, d = 0.26;
  if (plain(b, ['wood-light', undefined, w, h, d])) return;
  b.mat('wood-light').box(w, 0.015, d).box(w, h, 0.014, { z: d / 2 - 0.007 }).box(w, 0.014, d * 0.55, { y: h - 0.014, z: d * 0.225 });
  for (const s of [-1, 1]) b.at({ x: s * (w / 2 - 0.007), ry: Math.PI / 2 }, (c) => c.loft([{ z: -0.007, outline: side(h, d) }, { z: 0.007, outline: side(h, d) }], { smooth: false }));
  loaf(b, 0.28, 0, 0.016, 0.02);
  loaf(b, 0.2, 0.06, 0.09, 0.05, 0.3);
  moving(b, 'lid', [0, h - 0.01, 0], (c) => {
    c.mat('wood-dark', '#8a5a34');
    for (let i = 0; i < 6; i++) { const a = (i / 5) * 1.35; c.at({ y: -0.2 * (1 - Math.cos(a)) * 0.95, z: -0.125 * Math.sin(a) - 0.004, rx: -a }, () => c.box(w - 0.034, 0.01, 0.045)); }
    c.mat('brass').sphere(0.012, { y: -0.13, z: -0.137, segments: 8 });
  });
}
const side = (h: number, d: number): Array<[number, number]> => [[-d / 2, 0], [d / 2, 0], [d / 2, h * 0.35], [0, h], [-d / 2, h]];

/** Pedal bin with node `lid`. */
export function pedalBin(b: B, o: { color?: string; h?: number } = {}): void {
  const { color = STEEL, h = 0.42 } = o;
  b.collideCylinder(0.15, h);
  if (plain(b, ['metal-painted', color, 0.27, h, 0.27])) return;
  b.mat('metal-painted', color).cylinder(0.14, h - 0.05, { y: 0.02, segments: 20, caps: false }).mat('black').cylinder(0.145, 0.03, { segments: 20 }).cylinder(0.143, 0.02, { y: h - 0.05, segments: 20 }).mat('paper', '#3a4a6a').cylinder(0.12, 0.004, { y: h - 0.029, segments: 14 });
  b.mat('black').box(0.07, 0.012, 0.05, { y: 0.012, z: -0.16 });
  moving(b, 'lid', [0, h - 0.03, 0.13], (c) => c.mat('metal-painted', color).dome(0.144, { z: -0.13, y: 0.003, rise: 0.045, segments: 20 }));
}

/** Kitchen table under a chequered oilcloth, breakfast laid when `laid`. */
export function kitchenTable(b: B, o: { w?: number; d?: number; cloth?: string; laid?: boolean } = {}): void {
  const { w = 1.2, d = 0.75, cloth = '#c23b33', laid = true } = o, h = 0.75;
  b.collideBox(w, h, d);
  if (plain(b, ['white', cloth, w, 0.05, d, 0, h - 0.05], ['wood-dark', undefined, w - 0.1, h - 0.05, d - 0.1])) return;
  b.mat('wood-light');
  legs(b, w - 0.08, d - 0.08, h - 0.02, 0.055);
  // The cloth hangs down all round, in a slight flare.
  b.mat('plastic', '#f3efe4').box(w + 0.02, 0.008, d + 0.02, { y: h - 0.008 });
  b.tint('#f3efe4').at(0, h - 0.17, 0, (c) => c.box(w + 0.06, 0.165, d + 0.06, { taper: [(w + 0.02) / (w + 0.06), (d + 0.02) / (d + 0.06)], skip: 'tb' }));
  b.tint(cloth);
  const nx = Math.round(w / 0.12), nz = Math.round(d / 0.12);
  for (let i = 0; i < nx; i++) flat(b, 0.045, d + 0.02, -w / 2 + (i + 0.5) * (w / nx), h + 0.0012, 0);
  for (let i = 0; i < nz; i++) flat(b, w + 0.02, 0.045, 0, h + 0.002, -d / 2 + (i + 0.5) * (d / nz));
  for (const s of [-1, 1]) {
    for (let i = 0; i < nx; i++) b.at({ x: -w / 2 + (i + 0.5) * (w / nx), y: h - 0.17, z: s * (d / 2 + 0.031), rx: -s * 0.12 }, (c) => c.box(0.045, 0.165, 0.003, { skip: 'tb' }));
    for (let i = 0; i < nz; i++) b.at({ x: s * (w / 2 + 0.031), y: h - 0.17, z: -d / 2 + (i + 0.5) * (d / nz), rz: s * 0.12 }, (c) => c.box(0.003, 0.165, 0.045, { skip: 'tb' }));
    b.box(w + 0.054, 0.04, 0.003, { y: h - 0.11, z: s * (d / 2 + 0.026) }).box(0.003, 0.04, d + 0.054, { x: s * (w / 2 + 0.026), y: h - 0.11 });
  }
  if (!laid) return;
  for (const s of [-1, 1]) {
    plate(b, s * w * 0.26, h, -s * 0.12, 0.105);
    b.mat('metal-painted', '#b2b7ba').box(0.012, 0.004, 0.18, { x: s * w * 0.26 + 0.14, y: h + 0.002, z: -s * 0.12 }).box(0.012, 0.004, 0.18, { x: s * w * 0.26 - 0.14, y: h + 0.002, z: -s * 0.12 });
    teaGlass(b, s * w * 0.4, h + 0.002, s * 0.05);
  }
  for (const [x, z, tint] of [[-0.09, 0.12, '#f4f0e2'], [0.05, 0.16, '#2c2a1c'], [0.02, -0.02, '#c43a24'], [-0.13, -0.05, '#d9a441'], [0.13, 0.05, '#6f8f3a']] as const) b.mat('white').cylinder(0.035, 0.018, { x, y: h + 0.002, z, top: 0.05, segments: 12 }).mat('food', tint).cylinder(0.043, 0.012, { x, y: h + 0.014, z, segments: 10 });
  simit(b, 0.14, h + 0.002, 0.24);
  simit(b, 0.16, h + 0.028, 0.23, '#b06c30');
}

/** Dinner plate; `food` puts something on it. */
export function plate(b: B, x: number, y: number, z: number, r = 0.12, food?: string): void {
  b.mat('white', '#f7f4ec');
  turned(b, [[r * 0.6, 0], [r, 0.018], [r * 0.97, 0.02], [r * 0.6, 0.006], [0, 0.006]], x, y, z, 18);
  if (food) b.mat('food', food).cylinder(r * 0.5, 0.02, { x, y: y + 0.006, z, top: r * 0.36, segments: 10 });
}

/** Light kitchen chair, padded seat on four round legs. */
export function kitchenChair(b: B, o: { color?: string; seat?: string } = {}): void {
  const { color = '#b98d5e', seat: pad = '#c23b33' } = o;
  b.collideBox(0.42, 0.46, 0.42).collideBox(0.4, 0.44, 0.05, { y: 0.46, z: 0.2 });
  if (plain(b, ['wood-light', color, 0.42, 0.46, 0.42], ['wood-light', color, 0.4, 0.42, 0.03, 0, 0.46, 0.2])) return;
  b.mat('wood-light', color);
  legs(b, 0.38, 0.38, 0.43, 0.036, { round: true });
  board(b, 0.42, 0.022, 0.42, 0, 0.425);
  b.mat('leather', pad).box(0.39, 0.035, 0.39, { y: 0.44, round: 0.017 });
  b.mat('wood-light', color);
  for (const s of [-1, 1]) rod(b, [[s * 0.18, 0.44, 0.18], [s * 0.18, 0.88, 0.235]], 0.017, 7);
  for (const [y, z] of [[0.6, 0.203], [0.72, 0.218], [0.84, 0.231]] as const) board(b, 0.37, 0.05, 0.016, 0, y, z);
  for (const s of [-1, 1]) b.box(0.014, 0.02, 0.34, { x: s * 0.172, y: 0.2 });
}

/** Tray with a teapot, filled tea glasses, sugar bowl and a plate of biscuits. */
export function teaTraySet(b: B, o: { glasses?: number } = {}): void {
  const { glasses = 4 } = o;
  if (plain(b, ['metal-painted', '#b2b7ba', 0.42, 0.02, 0.3])) return;
  b.mat('metal-painted', '#b2b7ba').box(0.44, 0.008, 0.3, { bevel: 0.003 }).box(0.44, 0.02, 0.006, { z: -0.15 }).box(0.44, 0.02, 0.006, { z: 0.15 }).box(0.006, 0.02, 0.3, { x: -0.22 }).box(0.006, 0.02, 0.3, { x: 0.22 });
  for (let i = 0; i < glasses; i++) teaGlass(b, -0.15 + (i % 4) * 0.1, 0.008, i < 4 ? -0.075 : 0.03);
  b.mat('white').cylinder(0.03, 0.035, { x: 0.15, y: 0.008, z: 0.08, top: 0.042, segments: 12 });
  for (let i = 0; i < 6; i++) b.box(0.014, 0.012, 0.014, { x: 0.135 + (i % 3) * 0.015, y: 0.042, z: 0.072 + (i > 2 ? 0.016 : 0), ry: i });
  plate(b, -0.06, 0.008, 0.075, 0.07);
  for (let i = 0; i < 6; i++) b.mat('food', i % 2 ? '#c98a45' : '#6b3f22').cylinder(0.019, 0.01, { x: -0.06 + Math.cos(i) * 0.028, y: 0.02 + (i % 2) * 0.006, z: 0.075 + Math.sin(i) * 0.028, segments: 8 });
}

/** Oil bottle, vinegar, salt and a tin of sunflower oil together. */
export function oilAndSalt(b: B): void {
  if (plain(b, ['plastic', '#c9a227', 0.24, 0.24, 0.1])) return;
  bottle(b, 0.034, 0.27, -0.1, 0, 0, '#6f7f2a', '#2c2f22', '#f1ead8');
  bottle(b, 0.03, 0.24, -0.02, 0, 0.02, '#7a2a1c', '#e8e2d2', '#f1ead8');
  b.mat('metal-painted', '#e2b32c').box(0.1, 0.2, 0.07, { x: 0.08, bevel: 0.006 }).tint(RED);
  panel(b, 0.07, 0.07, 0.08, 0.06, -0.0365);
  b.mat('white').cylinder(0.018, 0.06, { x: 0.02, z: -0.05, top: 0.014, segments: 8 }).mat('metal-painted', '#b2b7ba').sphere(0.014, { x: 0.02, y: 0.052, z: -0.05, segments: 8 });
}

export const KITCHENWARE: PropSet = {
  microwave: { about: 'microwave 0.48 m, nodes door and light', build: (b) => microwave(b), tags: ['kitchen', 'small'] },
  kettle: { about: 'electric kettle, node lid', build: (b, { seed }) => kettle(b, { color: pick([STEEL, '#e8e8e4', '#a33a30'], seed) }), tags: ['kitchen', 'small'] },
  'double-teapot': { about: 'Turkish double teapot, upper pot is the node lid', build: (b) => doubleTeapot(b), tags: ['kitchen', 'small', 'tea'] },
  toaster: { about: 'toaster with two slices', build: (b, { seed }) => toaster(b, { color: pick([RED, '#e6e0d0', '#5f8a8c'], seed) }), tags: ['kitchen', 'small'] },
  'frying-pan': { about: 'cast-iron frying pan, 26 cm', build: (b) => pan(b), tags: ['kitchen', 'small'] },
  'cooking-pot': { about: 'steel pot with node lid', build: (b) => pan(b, { kind: 'pot' }), tags: ['kitchen', 'small'] },
  'copper-saucepan': { about: 'tinned copper pot with node lid', build: (b) => pan(b, { kind: 'copper' }), tags: ['kitchen', 'small'] },
  'pan-rail': { about: 'rail 1 m with ladles and pans, back on z = 0, hang it at 1.3 m', build: (b) => panRail(b), tags: ['kitchen', 'wall'] },
  'plate-rack': { about: 'draining rack with washed plates', build: (b) => plateRack(b), tags: ['kitchen', 'small'] },
  'knife-block': { about: 'block with six knives', build: (b) => knifeBlock(b), tags: ['kitchen', 'small'] },
  'spice-rack': { about: 'rack with twelve spice jars', build: (b) => spiceRack(b), tags: ['kitchen', 'small'] },
  'bread-box': { about: 'wooden bread box, node lid rolls up about x', build: (b) => breadBox(b), tags: ['kitchen', 'small', 'bread'] },
  'pedal-bin': { about: 'steel pedal bin 0.42 m, node lid', build: (b) => pedalBin(b), spots: [stand('bin', -0.5, 'pickup')], tags: ['kitchen', 'bath', 'bin'] },
  'kitchen-table': { about: 'kitchen table 1.2 x 0.75 m under an oilcloth, breakfast laid', build: (b, { seed }) => kitchenTable(b, { cloth: pick(['#c23b33', '#2f6f9f', '#4d8a4a'], seed) }), spots: [{ ...stand('table', -0.6, 'stand-eat') }], tags: ['kitchen', 'table'] },
  'kitchen-table-bare': { about: 'kitchen table 1.2 x 0.75 m, only the oilcloth', build: (b, { seed }) => kitchenTable(b, { cloth: pick(['#4d8a4a', '#c23b33', '#2f6f9f'], seed), laid: false }), tags: ['kitchen', 'table'] },
  'kitchen-chair': { about: 'light wooden chair with a padded seat', build: (b, { seed }) => kitchenChair(b, { seat: pick(['#c23b33', '#2f6f9f', '#4d8a4a'], seed) }), spots: [seat(0, 0.47, 0, 0, 'sit-eat')], tags: ['kitchen', 'seat'] },
  'tea-tray': { about: 'tray with four teas, sugar and biscuits', build: (b) => teaTraySet(b), tags: ['small', 'tea'] },
  'oil-and-salt': { about: 'oil, vinegar, tin of sunflower oil and salt', build: (b) => oilAndSalt(b), tags: ['kitchen', 'small'] },
};
