import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
export type Food = 'stew' | 'beans' | 'rice' | 'aubergine' | 'meatballs' | 'greens' | 'chicken' | 'soup' | 'bulgur' | 'pudding';

/** A steel tray 0.5 x 0.34 m sunk into the counter; the food stands just under y = 0. */
export function tray(b: B, food: Food): void {
  const w = 0.5, d = 0.34;
  b.mat('steel', '#c3c7ca');
  for (const s of [-1, 1]) b.box(w, 0.012, 0.02, { z: s * (d / 2 - 0.01) }).box(0.02, 0.012, d, { x: s * (w / 2 - 0.01) });
  const base: Record<Food, string> = { stew: '#a8471f', beans: '#b9552b', rice: '#f1ead6', aubergine: '#a33d1e', meatballs: '#9c4a24', greens: '#4d7034', chicken: '#c98a45', soup: '#d98234', bulgur: '#c8934c', pudding: '#efe2c4' };
  b.mat('food', base[food]).box(w - 0.04, 0.01, d - 0.04, { y: -0.03, skip: 'b' });
  const lump = (n: number, r: number, squash: number, tones: readonly string[], y = -0.024): void => {
    for (let i = 0; i < n; i++) b.mat('food', tones[i % tones.length]!).sphere(r * b.random(0.8, 1.15), { x: b.random(-0.21, 0.21), y, z: b.random(-0.13, 0.13), squash, segments: 6 });
  };
  switch (food) {
    case 'stew': return lump(46, 0.022, 0.75, ['#8c3f22', '#c9862f', '#7a331d', '#d9a441', '#5f7f34']);
    case 'beans': return lump(90, 0.0105, 0.7, ['#ecdcb8', '#e2cb9c', '#e8d5ab']);
    case 'rice': return lump(64, 0.02, 0.45, ['#f6f0e0', '#efe6cf', '#f3ecd9', '#d8b36b']);
    case 'bulgur': return lump(64, 0.02, 0.45, ['#cf9b54', '#c18a42', '#d6a765', '#b5502e']);
    case 'greens': return lump(44, 0.024, 0.45, ['#456a2d', '#587d38', '#3c5c29', '#d98a35']);
    case 'meatballs':
      for (let i = 0; i < 18; i++) b.mat('food', i % 2 ? '#6b3820' : '#7a4226').at({ x: -0.19 + (i % 6) * 0.076, y: -0.022, z: -0.1 + Math.floor(i / 6) * 0.1, ry: b.random(-0.3, 0.3) }, (c) => c.box(0.034, 0.026, 0.075, { bevel: 0.01 }));
      return lump(12, 0.014, 0.6, ['#5f7f34', '#c43c22']);
    case 'aubergine':
      for (let i = 0; i < 10; i++) b.at({ x: -0.18 + (i % 5) * 0.09, y: -0.028, z: i < 5 ? -0.075 : 0.075, ry: b.random(-0.1, 0.1) }, (c) => c.mat('food', '#33202c').box(0.058, 0.042, 0.13, { bevel: 0.018 }).mat('food', '#8c4b2a').box(0.03, 0.01, 0.095, { y: 0.038, bevel: 0.004 }).mat('food', '#c23620').cylinder(0.016, 0.005, { y: 0.048, z: 0.01, segments: 9 }).mat('food', '#5f8a35').box(0.008, 0.006, 0.045, { y: 0.047, z: -0.025, ry: 0.4 }));
      return;
    case 'chicken':
      for (let i = 0; i < 9; i++) b.at({ x: -0.18 + (i % 5) * 0.09, y: -0.03, z: i < 5 ? -0.07 : 0.07, ry: 0.5 + b.random(-0.3, 0.3) }, (c) => c.mat('food', '#b9702c').sphere(0.038, { squash: 0.75, segments: 9 }).at({ y: 0.02, z: 0.03, rx: 1.4 }, (k) => k.cone(0.026, 0.075, { segments: 7 }).mat('white', '#efe6d2').sphere(0.01, { y: 0.07, segments: 6 })));
      return lump(16, 0.018, 0.7, ['#e2b04a', '#d99a35']);
    case 'soup': b.mat('food', '#c8502a'); for (let i = 0; i < 12; i++) b.cylinder(b.random(0.006, 0.02), 0.002, { x: b.random(-0.18, 0.18), y: -0.02, z: b.random(-0.1, 0.1), segments: 8 }); return;
    case 'pudding':
      for (let i = 0; i < 12; i++) b.at(-0.18 + (i % 4) * 0.12, -0.03, -0.1 + Math.floor(i / 4) * 0.1, (c) => c.mat('brick', '#a5583a').lathe([[0.03, 0], [0.046, 0.05], [0.042, 0.05], [0, 0.042]], { segments: 12 }).mat('food', '#f0dfb8').cylinder(0.041, 0.003, { y: 0.047, segments: 12 }).mat('food', '#8a4a1c').sphere(0.026, { x: 0.006, y: 0.0485, squash: 0.08, segments: 9 }));
  }
}

/** Steam counter: warm trays behind sloping glass under a hood with lamps. Front to -Z (guests), centred. */
export function steamCounter(b: B, foods: readonly (readonly [Food, Food])[]): void {
  const each = 0.56, w = foods.length * each + 0.1, h = 0.92;
  b.mat('steel', '#c9cdd0').box(w, h - 0.12, 0.86, { y: 0.1, z: 0 }).mat('iron-black').box(w - 0.06, 0.1, 0.74, { z: 0.02 });
  b.mat('tile-white', '#f1eee4').box(w, h - 0.24, 0.02, { y: 0.12, z: -0.44 }).mat('tile-white', '#a63427').box(w, 0.07, 0.022, { y: 0.62, z: -0.441 });
  b.mat('steel').box(w + 0.02, 0.03, 0.14, { y: h - 0.03, z: -0.37 }).box(w + 0.02, 0.03, 0.1, { y: h - 0.03, z: 0.4 }).box(w, 0.03, 0.03, { y: h - 0.03, z: 0 });
  // Rail along which the trays of the guests slide.
  for (const z of [-0.54, -0.62, -0.7]) b.at({ x: -w / 2, y: 0.86, z, rz: -PI / 2 }, (c) => c.cylinder(0.011, w, { segments: 7 }));
  for (const s of [-1, 0, 1]) b.box(0.03, 0.03, 0.3, { x: s * (w / 2 - 0.06), y: 0.82, z: -0.58 });
  foods.forEach((pair, i) => {
    const x = -w / 2 + 0.05 + each * (i + 0.5);
    b.mat('steel').box(0.03, 0.03, 0.72, { x: x - each / 2, y: h - 0.03 });
    b.at(x, h, -0.17, (c) => tray(c, pair[0])).at(x, h, 0.18, (c) => tray(c, pair[1]));
    // Ladle.
    b.mat('steel').tube([[x + 0.12, h - 0.02, 0.2], [x + 0.17, h + 0.06, 0.3], [x + 0.2, h + 0.13, 0.42]], 0.006, { segments: 5 });
  });
  // Glass front, shelf with plates, hood with warm lamps.
  for (const s of [-1, 1]) b.mat('steel').box(0.03, 0.72, 0.03, { x: s * (w / 2 - 0.015), y: h, z: -0.1 }).mat('glass', '#dfe8ea').quad([s * (w / 2 - 0.005), h, 0.3], [s * (w / 2 - 0.005), h, -0.36], [s * (w / 2 - 0.005), h + 0.44, -0.2], [s * (w / 2 - 0.005), h + 0.44, 0.3]);
  b.mat('glass', '#dfe8ea').quad([w / 2, h, -0.36], [-w / 2, h, -0.36], [-w / 2, h + 0.44, -0.2], [w / 2, h + 0.44, -0.2]);
  b.box(w, 0.012, 0.34, { y: h + 0.44, z: -0.04 });
  for (let i = 0; i < w / 0.4; i++) if (i % 3 < 2) for (let k = 0; k < 6 + (i % 2) * 5; k++) b.mat('white').lathe([[0.05, 0.002], [0.115, 0.014], [0.113, 0.018], [0, 0.006]], { x: -w / 2 + 0.24 + i * 0.4, y: h + 0.452 + k * 0.011, z: -0.03, segments: 14 });
  b.mat('steel', '#b9bec2').box(w + 0.1, 0.1, 0.6, { y: h + 0.8, z: -0.02, taper: [0.98, 0.8] }).mat('led-white', '#ffc27a').box(w - 0.2, 0.012, 0.05, { y: h + 0.79, z: -0.02 });
  for (const s of [-1, 1]) b.mat('steel').box(0.03, 0.5, 0.03, { x: s * (w / 2 - 0.015), y: h + 0.4, z: 0.2 });
  for (const s of w > 2 ? [-0.3, 0.3] : [0]) b.light([s * w, h + 0.68, -0.05], { color: '#ffb870', intensity: 3.2, range: 4, when: 'always' });
  b.collideBox(w, 1.5, 0.9).collideBox(w, 0.9, 0.3, { z: -0.58 });
}
const PI = Math.PI;

/** Table for four with a marble top on cast iron, laid for lunch. Long side along x. */
export function lunchTable(b: B, laid: number): void {
  const w = 1.1, d = 0.68, h = 0.75;
  b.mat('marble', '#ece8df').box(w, 0.025, d, { y: h - 0.025, bevel: 0.006 }).mat('iron-black');
  for (const s of [-1, 1]) b.box(0.05, 0.03, d - 0.14, { x: s * (w / 2 - 0.16) }).box(0.045, h - 0.05, 0.07, { x: s * (w / 2 - 0.16), y: 0.02 }).box(0.05, 0.025, d - 0.2, { x: s * (w / 2 - 0.16), y: h - 0.05 }).tube([[s * (w / 2 - 0.16), 0.03, -0.24], [s * (w / 2 - 0.16), 0.3, -0.05], [s * (w / 2 - 0.16), 0.6, -0.2]], 0.009, { segments: 5 }).tube([[s * (w / 2 - 0.16), 0.03, 0.24], [s * (w / 2 - 0.16), 0.3, 0.05], [s * (w / 2 - 0.16), 0.6, 0.2]], 0.009, { segments: 5 });
  b.box(w - 0.32, 0.03, 0.03, { y: 0.28 });
  b.at(0, h, 0, (c) => {
    // Bread, water, salt, pepper flakes, napkins, toothpicks.
    c.mat('canvas-awning', '#b98d52').lathe([[0.075, 0], [0.105, 0.055], [0.1, 0.055], [0.07, 0.008], [0, 0.008]], { x: -0.1, segments: 14 });
    for (let i = 0; i < 6; i++) c.at({ x: -0.1 + Math.cos(i) * 0.045, y: 0.02 + (i % 2) * 0.022, z: Math.sin(i) * 0.045, ry: i, rz: 0.3 }, (k) => k.mat('food', '#f0dfb6').box(0.075, 0.02, 0.06, { bevel: 0.006 }).mat('food', '#b9742f').box(0.077, 0.021, 0.008, { z: 0.029 }));
    c.mat('glass', '#dfe8ea').lathe([[0.045, 0], [0.05, 0.02], [0.05, 0.15], [0.03, 0.19], [0.036, 0.22]], { x: 0.14, segments: 12 }).mat('glass', '#c6dbe2').cylinder(0.046, 0.12, { x: 0.14, y: 0.005, segments: 12 });
    for (const [x, tone] of [[0.03, '#f4f4f0'], [0.075, '#a8321c']] as const) c.mat('plastic', tone).cylinder(0.018, 0.05, { x, z: -0.07, segments: 9 }).mat('steel').cylinder(0.019, 0.016, { x, y: 0.05, z: -0.07, segments: 9, top: 0.013 });
    c.mat('steel').box(0.11, 0.08, 0.06, { x: 0.05, z: 0.07, bevel: 0.006 }).mat('white').box(0.09, 0.05, 0.05, { x: 0.05, y: 0.05, z: 0.068 });
    for (let i = 0; i < 4; i++) {
      const x = i % 2 ? 0.34 : -0.34, z = i < 2 ? -0.19 : 0.19;
      c.mat('glass', '#dfe8ea').lathe([[0.024, 0], [0.028, 0.09]], { x: x + 0.13, z: z * 0.45, segments: 9 });
      if (i < laid) c.at({ x, z, ry: z > 0 ? 0 : PI }, (k) => {
        k.mat('white').lathe([[0.06, 0.002], [0.115, 0.016], [0.112, 0.02], [0.06, 0.006], [0, 0.006]], { segments: 18 }).mat('food', i % 2 ? '#f1ead6' : '#c8934c').sphere(0.05, { x: 0.035, y: 0.004, squash: 0.5, segments: 9 }).mat('food', i % 2 ? '#b9552b' : '#7a4226').sphere(0.05, { x: -0.035, y: 0.004, squash: 0.35, segments: 9 });
        k.mat('steel').box(0.012, 0.003, 0.17, { x: 0.15, bevel: 0.001 }).box(0.014, 0.003, 0.17, { x: -0.15, bevel: 0.001 });
      });
    }
  });
  b.collideBox(w, h, d);
}

/** Glass-door refrigerator with ayran, water and bowls of pudding. Back at z = 0. */
export function coldCabinet(b: B): void {
  const w = 0.7, h = 1.95, d = 0.62;
  b.mat('metal-painted', '#eceeed').box(w, 0.28, d, { z: -d / 2, bevel: 0.01 }).box(w, 0.24, d, { y: h - 0.24, z: -d / 2, bevel: 0.01 }).box(w, h - 0.5, 0.04, { y: 0.26, z: -0.02 });
  for (const s of [-1, 1]) b.box(0.035, h - 0.5, d, { x: s * (w / 2 - 0.0175), y: 0.26, z: -d / 2 });
  b.sign('BUZ GİBİ', w - 0.06, 0.18, { y: h - 0.21, z: -d - 0.004, background: '#1f5f8c', color: '#ffffff', font: 'display', glow: 0.8 });
  b.mat('led-white', '#e8f2ff').box(0.03, h - 0.6, 0.02, { x: -w / 2 + 0.06, y: 0.3, z: -0.06 });
  for (let r = 0; r < 4; r++) {
    const y = 0.3 + r * 0.35;
    b.mat('steel').box(w - 0.08, 0.012, d - 0.12, { y, z: -d / 2 });
    for (let i = 0; i < 6; i++) for (const z of [-0.18, -0.34, -0.48]) {
      const x = -0.26 + i * 0.104;
      if (r === 3) b.mat('plastic', '#8fc3dc').lathe([[0.03, 0], [0.032, 0.14], [0.012, 0.18], [0.012, 0.2], [0, 0.2]], { x, y: y + 0.012, z, segments: 7 }).mat('plastic', '#2c5aa8').cylinder(0.014, 0.018, { x, y: y + 0.21, z, segments: 7 });
      else if (r === 0) b.mat('brick', '#a5583a').lathe([[0.03, 0], [0.045, 0.05], [0.04, 0.05], [0, 0.044]], { x, y: y + 0.012, z, segments: 8 }).mat('food', '#e8cf9a').cylinder(0.041, 0.003, { x, y: y + 0.057, z, segments: 8 });
      else b.mat('white').lathe([[0.03, 0], [0.036, 0.1], [0, 0.1]], { x, y: y + 0.012, z, segments: 8 }).mat('plastic', '#2f6fb0').lathe([[0.0322, 0.035], [0.0347, 0.075]], { x, y: y + 0.012, z, segments: 8, caps: false }).mat('steel').cylinder(0.037, 0.003, { x, y: y + 0.112, z, segments: 8 });
    }
  }
  b.mat('glass', '#dfe8ea').quad([w / 2 - 0.03, 0.28, -d], [-w / 2 + 0.03, 0.28, -d], [-w / 2 + 0.03, h - 0.25, -d], [w / 2 - 0.03, h - 0.25, -d]).mat('steel').box(0.025, 0.5, 0.03, { x: w / 2 - 0.07, y: 0.85, z: -d - 0.02, bevel: 0.006 });
  b.collideBox(w, h, d, { z: -d / 2 });
}
