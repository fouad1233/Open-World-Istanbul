import type { ModelBuilderApi } from '@contracts';
import { nazar } from '../shapes/living.ts';
import type { Look } from './index.ts';

type B = ModelBuilderApi;

/** Table with turned legs and a cloth; `color2` = cloth, `h` = height. */
export function table(b: B, { w = 1.3, d = 0.8, h = 0.75, color = '#6b4329', color2 }: Look): void {
  b.mat('wood-dark', color).box(w, 0.03, d, { y: h - 0.03, bevel: 0.008 }).box(w - 0.14, 0.09, d - 0.14, { y: h - 0.12 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.lathe([[0.018, 0], [0.026, 0.1], [0.02, h * 0.4], [0.034, h * 0.62], [0.024, h * 0.72], [0.034, h - 0.04]], { x: x * (w / 2 - 0.09), z: z * (d / 2 - 0.09), segments: 12 });
  if (color2) {
    b.mat('fabric', color2).box(w + 0.02, 0.006, d + 0.02, { y: h });
    for (const s of [-1, 1]) b.box(w + 0.02, 0.2, 0.006, { y: h - 0.194, z: s * (d / 2 + 0.012) }).box(0.006, 0.2, d + 0.02, { x: s * (w / 2 + 0.012), y: h - 0.194 });
    b.mat('fabric', '#f5f0e3').box(w * 0.42, 0.003, d * 0.5, { y: h + 0.006, ry: Math.PI / 4 });
  }
  b.collideBox(w, h, d);
}

/** Low table with a brass tray on it. */
export function coffeeTable(b: B, { w = 1, d = 0.55, color = '#5b3a25' }: Look): void {
  b.mat('wood-dark', color).box(w, 0.03, d, { y: 0.4, bevel: 0.01 }).box(w - 0.1, 0.02, d - 0.1, { y: 0.14 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cylinder(0.02, 0.4, { x: x * (w / 2 - 0.06), z: z * (d / 2 - 0.06), segments: 10, top: 0.026 });
  b.mat('paper', '#d8d2c2').box(0.21, 0.012, 0.28, { x: -w * 0.3, y: 0.16, ry: 0.2 }).mat('paper', '#a9583c').box(0.19, 0.02, 0.25, { x: -w * 0.28, y: 0.172, ry: -0.1 });
  b.at(w * 0.18, 0.43, 0, (c) => teaTray(c, {}));
  b.collideBox(w, 0.43, d);
}

/** Two glasses of tea, sugar and lokum on a brass tray. */
export function teaTray(b: B, _: Look): void {
  b.mat('brass').lathe([[0, 0.004], [0.17, 0.004], [0.19, 0.022], [0.186, 0.024], [0.168, 0.007], [0, 0.007]], { segments: 30 });
  for (const [x, z] of [[-0.08, 0.03], [0.07, -0.05]] as const) b.at(x, 0.007, z, (c) => {
    c.mat('white').lathe([[0, 0], [0.028, 0.001], [0.05, 0.008], [0.048, 0.01], [0, 0.004]], { segments: 18 }).mat('plastic', '#b3261f').lathe([[0.042, 0.0078], [0.047, 0.0096], [0.0445, 0.0102]], { segments: 18 });
    c.mat('plastic', '#96280f').lathe([[0, 0.012], [0.02, 0.014], [0.0205, 0.03], [0.0165, 0.05], [0.0205, 0.07], [0, 0.07]], { segments: 14 }).mat('glass', '#e2dcd0').lathe([[0.022, 0.01], [0.0225, 0.03], [0.018, 0.05], [0.024, 0.083]], { segments: 14 }).mat('steel').box(0.005, 0.002, 0.085, { x: 0.033, y: 0.011, ry: 0.5 });
  });
  b.mat('iznik').lathe([[0.03, 0.007], [0.055, 0.03], [0.052, 0.031], [0, 0.012]], { x: 0.06, z: 0.09, segments: 18 });
  for (let i = 0; i < 6; i++) b.mat('food', ['#d98a9c', '#e7c46a', '#b7c98a'][i % 3]).box(0.02, 0.018, 0.02, { x: 0.06 + Math.cos(i * 2.1) * 0.02, y: 0.02 + (i > 3 ? 0.014 : 0), z: 0.09 + Math.sin(i * 2.1) * 0.02, ry: i, bevel: 0.004 });
}

/** Books, a radio-sized gap, photographs in frames, little treasures. Back at z = 0. */
export function bookshelf(b: B, { w = 1.2, h = 2.1, color = '#6b4329' }: Look): void {
  const d = 0.3, rows = Math.round(h / 0.36), step = (h - 0.1) / rows;
  const tones = ['#7e2b26', '#1f3d57', '#3d5a3c', '#c9a24b', '#e5dcc6', '#5a3f5f', '#a8553a', '#2b2b2e', '#7f8f93', '#d3c3a0'];
  b.mat('wood-dark', color);
  for (const s of [-1, 1]) b.box(0.028, h, d, { x: s * (w / 2 - 0.014), z: -d / 2 });
  b.box(w - 0.05, h, 0.012, { z: -0.008 }).box(w + 0.04, 0.035, d + 0.03, { y: h, z: -d / 2, bevel: 0.008 });
  for (let r = 0; r < rows; r++) {
    const y = 0.08 + r * step;
    b.mat('wood-dark', color).box(w - 0.05, 0.024, d - 0.01, { y: y - 0.024, z: -d / 2 });
    let x = -w / 2 + 0.04;
    while (x < w / 2 - 0.08) {
      if (b.random() < 0.09) {
        // A framed photograph, a bead, a small vase.
        const kind = b.random();
        if (kind < 0.4) b.at({ x: x + 0.07, y, z: -0.17, rx: 0.12 }, (c) => c.mat('brass').box(0.12, 0.15, 0.012).mat('paper', '#a99d88').box(0.095, 0.125, 0.014, { y: 0.0125, z: -0.001 }).mat('paper', '#4b443c').sphere(0.022, { y: 0.06, z: -0.002, squash: 1, segments: 8 }));
        else if (kind < 0.7) b.at(0, y + 0.05, 0, (c) => nazar(c, x + 0.07, 0, -0.18, 0.045));
        else b.mat('iznik').lathe([[0.03, 0], [0.05, 0.05], [0.028, 0.11], [0.036, 0.13]], { x: x + 0.07, y, z: -0.17, segments: 16 });
        x += 0.16;
        continue;
      }
      const t = b.random(0.016, 0.046), tall = b.random(0.18, Math.min(0.27, step - 0.06)), deep = b.random(0.14, 0.2), lean = b.random() < 0.07 ? 0.14 : 0;
      b.mat('paper', tones[Math.floor(b.random(0, tones.length - 0.001))]).at({ x: x + t / 2, y, z: -0.02 - deep / 2, rz: lean }, (c) => c.box(t, tall, deep, { skip: 'bk' }));
      if (b.random() < 0.4) b.mat('gold').box(t + 0.001, 0.008, 0.002, { x: x + t / 2, y: y + tall * 0.8, z: -0.021 - deep });
      x += t + 0.002 + lean * 0.2;
    }
  }
  b.collideBox(w, h, d, { z: -d / 2 });
}

/** Vitrin: glass-fronted cabinet with the good glasses nobody may use. */
export function vitrine(b: B, { w = 1.3, color = '#5b3a25' }: Look): void {
  const h = 1.95, d = 0.42;
  b.mat('wood-dark', color).box(w, 0.72, d, { y: 0.08, z: -d / 2, bevel: 0.006 }).box(w + 0.04, 0.03, d + 0.04, { y: 0.8, z: -d / 2, bevel: 0.01 });
  for (const s of [-1, 1]) b.box(0.03, h - 0.83, d - 0.08, { x: s * (w / 2 - 0.015), y: 0.83, z: -d / 2 + 0.04 }).box(0.05, h - 0.83, 0.02, { x: s * (w / 2 - 0.025), y: 0.83, z: -d + 0.07 });
  b.box(w, h - 0.83, 0.015, { y: 0.83, z: -0.008 }).box(w + 0.05, 0.06, d - 0.02, { y: h, z: -d / 2 + 0.04, bevel: 0.015 }).box(0.05, h - 0.83, 0.02, { y: 0.83, z: -d + 0.07 });
  for (const s of [-1, 1]) {
    b.box(w / 2 - 0.05, 0.56, 0.014, { x: s * w * 0.25, y: 0.16, z: -d - 0.006, bevel: 0.01 }).mat('brass').sphere(0.013, { x: s * 0.05, y: 0.5, z: -d - 0.02, segments: 8 }).mat('wood-dark', color);
  }
  for (const y of [1.12, 1.5]) b.mat('glass', '#b9cfd2').box(w - 0.06, 0.006, d - 0.12, { y, z: -d / 2 + 0.04 });
  for (const y of [0.832, 1.127, 1.507]) for (let i = 0; i < 9; i++) {
    const x = -w / 2 + 0.1 + (i * (w - 0.2)) / 8;
    if (y > 1.4) b.mat('white', '#fbf8f0').at({ x, y, z: -0.06, rx: 0.12 }, (c) => c.at({ y: 0.1, rx: -Math.PI / 2 }, (p) => p.lathe([[0.03, 0], [0.1, 0.012], [0.098, 0.016], [0, 0.006]], { segments: 14 }).mat('gold').lathe([[0.093, 0.0125], [0.099, 0.0165]], { segments: 14 }).mat('white', '#fbf8f0')));
    else for (const z of [-0.12, -0.24]) b.mat('glass', i % 2 ? '#dfe8ea' : '#e3c7b0').lathe([[0.022, 0], [0.024, 0.02], [0.018, 0.045], [0.026, 0.085]], { x, y, z, segments: 8 }).mat('gold').cylinder(0.0265, 0.003, { x, y: y + 0.081, z, segments: 8, caps: false });
  }
  b.mat('glass', '#dfe8ea').box(w - 0.1, h - 0.88, 0.005, { y: 0.85, z: -d + 0.07, skip: 'tblrk' });
  // Lace on top with a vase.
  b.mat('fabric', '#f5f0e3').box(w * 0.6, 0.004, 0.3, { y: h + 0.06, z: -0.2 }).mat('iznik').lathe([[0.05, 0], [0.09, 0.1], [0.04, 0.2], [0.055, 0.25]], { x: 0.1, y: h + 0.063, z: -0.2, segments: 20 });
  b.collideBox(w, h, d, { z: -d / 2 });
}

/** Chest of drawers, 0.8 m high; `h` changes it into a night stand. */
export function drawers(b: B, { w = 1, h = 0.82, d = 0.45, color = '#6d4630' }: Look): void {
  b.mat('wood-dark', color).box(w, h - 0.09, d - 0.02, { y: 0.07, z: -d / 2, bevel: 0.005 }).box(w + 0.04, 0.025, d + 0.02, { y: h - 0.025, z: -d / 2, bevel: 0.008 });
  const n = Math.max(1, Math.round((h - 0.1) / 0.24)), each = (h - 0.13) / n;
  for (let i = 0; i < n; i++) {
    b.mat('wood-dark', color).box(w - 0.06, each - 0.02, 0.018, { y: 0.09 + i * each, z: -d - 0.002, bevel: 0.006 }).mat('brass');
    for (const x of w > 0.6 ? [-w / 4, w / 4] : [0]) b.sphere(0.014, { x, y: 0.09 + (i + 0.5) * each - 0.014, z: -d - 0.02, segments: 8 });
  }
  for (const x of [-1, 1]) for (const z of [-0.05, -d + 0.05]) b.mat('wood-dark').cylinder(0.016, 0.07, { x: x * (w / 2 - 0.05), z, segments: 8, top: 0.022 });
  b.mat('fabric', '#f5f0e3').box(w * 0.7, 0.003, d * 0.7, { y: h, z: -d / 2 });
  b.collideBox(w, h, d, { z: -d / 2 });
}

/** Rug with fringes; `color` set = plain carpet in this colour with a border, absent = kilim. */
export function rug(b: B, { w = 2, d = 1.4, color, color2 = '#e2d3b0' }: Look): void {
  if (color) {
    b.mat('carpet', color2).box(w, 0.008, d, { skip: 'b' }).mat('carpet', color).box(w - 0.16, 0.01, d - 0.16, { skip: 'b' }).mat('carpet', color2).box(w - 0.42, 0.011, d - 0.42, { skip: 'b' }).mat('carpet', color).box(w - 0.46, 0.012, d - 0.46, { skip: 'b' });
    // Medallion and corner pieces of a Hereke carpet.
    b.mat('carpet', color2).cylinder(d * 0.2, 0.0135, { segments: 8, flat: true }).mat('carpet', '#27405c').cylinder(d * 0.15, 0.0145, { segments: 8, flat: true }).mat('carpet', color2).cylinder(d * 0.05, 0.0155, { segments: 8, flat: true });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.mat('carpet', '#27405c').box(d * 0.16, 0.0132, d * 0.16, { x: x * (w / 2 - 0.3 - d * 0.05), z: z * (d / 2 - 0.3 - d * 0.05), ry: Math.PI / 4 });
  } else b.mat('kilim').box(w, 0.01, d, { skip: 'b' });
  b.mat('fabric', '#ece2ca');
  for (const s of [-1, 1]) for (let i = 0; i < d / 0.035; i++) b.box(0.05, 0.004, 0.012, { x: s * (w / 2 + 0.022), z: -d / 2 + 0.02 + i * 0.035, ry: b.random(-0.3, 0.3), skip: 'b' });
}

/** Two or three framed pictures would be boring without different contents: sea, tulip, calligraphy-like strokes, a face. */
export function picture(b: B, { w = 0.5, h = 0.4, color = '#8fb1bd', color2 = '#b98a3e' }: Look): void {
  b.mat('wood-dark', color2);
  b.box(w + 0.08, 0.04, 0.025, { y: -0.04, z: -0.0125, bevel: 0.006 }).box(w + 0.08, 0.04, 0.025, { y: h, z: -0.0125, bevel: 0.006 }).box(0.04, h, 0.025, { x: -w / 2 - 0.02, z: -0.0125, bevel: 0.006 }).box(0.04, h, 0.025, { x: w / 2 + 0.02, z: -0.0125, bevel: 0.006 });
  b.mat('paper', '#f0e9d8').box(w, h, 0.006, { z: -0.004 }).mat('paper', color).box(w * 0.8, h * 0.76, 0.008, { y: h * 0.12, z: -0.005 });
  const kind = Math.floor(b.random(0, 2.999));
  const flat = (x: number, y: number, r: number, tone: string, squash = 1): void => void b.at({ x, y, z: -0.0095, rx: -Math.PI / 2 }, (c) => c.mat('paper', tone).at({ s: [1, 1, squash] }, (k) => k.cylinder(r, 0.001, { segments: 14 })));
  if (kind === 0) {
    // Sea, a hill, a sail.
    b.mat('paper', '#2f5f78').box(w * 0.8, h * 0.26, 0.0086, { y: h * 0.12, z: -0.0052 }).mat('paper', '#51704f').box(w * 0.4, h * 0.08, 0.009, { x: w * 0.2, y: h * 0.38, z: -0.0052 });
    b.mat('paper', '#fbf7ee').tri([-w * 0.1, h * 0.33, -0.0102], [-w * 0.24, h * 0.33, -0.0102], [-w * 0.12, h * 0.68, -0.0102]);
    flat(w * 0.22, h * 0.66, h * 0.07, '#f2c15e');
  } else if (kind === 1) {
    // Ottoman tulips.
    for (const x of [-0.2, 0, 0.2]) {
      b.mat('paper', '#3f6b46').box(0.006, h * 0.42, 0.009, { x: w * x, y: h * 0.16, z: -0.0052 });
      flat(w * x, h * 0.62, h * 0.07, '#b52f2c', 1.7);
      flat(w * x + 0.012, h * 0.3, h * 0.03, '#3f6b46', 3);
    }
  } else {
    // Portrait of a grandfather.
    flat(0, h * 0.24, h * 0.2, '#2e2a2a', 0.9);
    flat(0, h * 0.52, h * 0.11, '#c99b77', 1.25);
    flat(0, h * 0.64, h * 0.085, '#6b1f1f', 0.8);
  }
}

/** Oval mirror in a carved gilt frame. */
export function mirror(b: B, { w = 0.6, h = 0.9 }: Look): void {
  b.at({ y: h / 2, z: -0.01, rx: -Math.PI / 2, s: [w / h, 1, 1] }, (c) => {
    c.mat('gold').lathe([[h / 2 - 0.05, 0.005], [h / 2 - 0.02, 0.03], [h / 2 + 0.02, 0.02], [h / 2 + 0.03, 0]], { segments: 40 }).mat('chrome', '#eef3f4').cylinder(h / 2 - 0.04, 0.008, { segments: 40 });
    c.ring(18, h / 2, (k) => k.mat('gold').sphere(0.022, { y: 0.01, segments: 6 }));
  });
}

/** Cast-iron radiator under a window. */
export function radiator(b: B, { w = 0.9, color = '#e8e2d2' }: Look): void {
  const n = Math.round(w / 0.07);
  b.mat('metal-painted', color);
  for (let i = 0; i < n; i++) b.box(0.05, 0.6, 0.12, { x: -w / 2 + (i + 0.5) * (w / n), y: 0.1, z: -0.11, bevel: 0.018 });
  b.at({ x: -w / 2, y: 0.2, z: -0.11, rz: -Math.PI / 2 }, (c) => c.cylinder(0.02, w, { segments: 8 })).tube([[w / 2, 0.2, -0.11], [w / 2 + 0.07, 0.2, -0.11], [w / 2 + 0.07, 0, -0.11]], 0.011).mat('brass').sphere(0.025, { x: w / 2 + 0.07, y: 0.2, z: -0.11, segments: 8 });
  // The towel that always dries there.
  b.mat('fabric', '#c9d7d2').box(0.34, 0.02, 0.15, { x: w * 0.15, y: 0.7, z: -0.11, round: 0.009 }).box(0.34, 0.34, 0.012, { x: w * 0.15, y: 0.38, z: -0.18 });
  b.collideBox(w, 0.7, 0.18, { z: -0.1 });
}

/** Iron stove on four feet; the pipe climbs, bends and goes through the wall behind. `h` = height of the bend. */
export function stove(b: B, { h = 2 }: Look): void {
  const z = -0.42;
  b.mat('metal-plate', '#b9bec1').box(0.75, 0.006, 0.8, { z: -0.42 });
  for (const x of [-0.2, 0.2]) for (const dz of [-0.14, 0.14]) b.mat('iron-black').box(0.035, 0.16, 0.035, { x, z: z + dz });
  b.mat('iron-black', '#2b2523').box(0.52, 0.5, 0.4, { y: 0.15, z, bevel: 0.02 }).box(0.58, 0.035, 0.46, { y: 0.65, z, bevel: 0.01 }).mat('chrome', '#b7a37a').box(0.54, 0.02, 0.42, { y: 0.63, z });
  b.mat('iron-black').box(0.24, 0.2, 0.02, { y: 0.32, z: z - 0.21, bevel: 0.008 }).box(0.26, 0.07, 0.02, { y: 0.19, z: z - 0.21, bevel: 0.006 }).mat('led-amber', '#e85a16').box(0.16, 0.05, 0.004, { y: 0.4, z: z - 0.2215 }).box(0.13, 0.012, 0.004, { y: 0.215, z: z - 0.2215 });
  b.mat('iron-black');
  for (let i = 0; i < 5; i++) b.box(0.012, 0.06, 0.01, { x: -0.06 + i * 0.03, y: 0.395, z: z - 0.226 });
  // Pipe in three lengths with seams.
  b.mat('metal-plate', '#8d9295').cylinder(0.06, h - 0.68, { y: 0.68, z: z + 0.1, segments: 16 }).sphere(0.066, { y: h - 0.066, z: z + 0.1, segments: 14 }).at({ y: h, z: z + 0.1, rx: Math.PI / 2 }, (c) => c.cylinder(0.06, 0.4, { segments: 16 }));
  for (const y of [1.05, 1.5]) if (y < h - 0.1) b.cylinder(0.064, 0.03, { y, z: z + 0.1, segments: 16 });
  // Kettle, chestnuts and orange peel on the plate.
  b.mat('steel', '#c7ccd0').lathe([[0.075, 0.685], [0.09, 0.71], [0.07, 0.78], [0.03, 0.8]], { x: -0.13, z: z - 0.03, segments: 18 }).tube([[-0.13, 0.74, z - 0.11], [-0.13, 0.79, z - 0.17]], 0.01).mat('food', '#d9812c').box(0.05, 0.006, 0.03, { x: 0.14, y: 0.685, z: z - 0.12, ry: 0.6 });
  for (let i = 0; i < 5; i++) b.mat('food', '#6b3a1e').sphere(0.015, { x: 0.12 + Math.cos(i * 1.3) * 0.045, y: 0.683, z: z + 0.02 + Math.sin(i * 1.3) * 0.045, segments: 8, squash: 0.8 });
  b.mat('steel').lathe([[0.1, 0], [0.13, 0.28]], { x: 0.5, z: z, segments: 16 }).mat('wood-light');
  for (let i = 0; i < 5; i++) b.at({ x: 0.46 + i * 0.022, y: 0.06, z: z - 0.05 + (i % 3) * 0.04, rz: 0.08 * (i - 2) }, (c) => c.cylinder(0.02, 0.38, { segments: 7 }));
  b.collideBox(0.6, 0.9, 0.5, { z }).collideCylinder(0.08, h, { z: z + 0.1 });
}
