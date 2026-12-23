import type { ModelBuilderApi } from '@contracts';

type B = ModelBuilderApi;
const PI = Math.PI;
/** Loud colours of packets; every packet is a plain shape with a band and a blob, no writing. */
const LOUD = ['#c8322b', '#e8b02a', '#2b6cb0', '#3f8f4a', '#d9682a', '#7a3f8f', '#e6e2d6', '#1f8a8a', '#c9447a'];

export type Goods = 'crisps' | 'boxes' | 'bottles' | 'jars' | 'tins' | 'biscuits' | 'packets' | 'detergent';

/** Fills one shelf board with goods. Board at y = 0, back at z = 0, `w` wide, `room` = clear height, `d` deep. */
export function stock(b: B, goods: Goods, w: number, room: number, d: number, shade: number): void {
  const pick = (i: number): string => LOUD[(i + shade) % LOUD.length]!;
  switch (goods) {
    case 'crisps':
      for (let i = 0; i < w / 0.17 - 0.3; i++) b.at({ x: -w / 2 + 0.09 + i * 0.17, z: -d * 0.6, rx: -0.1 }, (c) => c.mat('plastic', pick(Math.floor(i / 2))).box(0.15, Math.min(0.24, room - 0.03), 0.07, { taper: [1, 0.12], skip: 'k' }).mat('plastic', '#f6ecd0').box(0.09, 0.05, 0.012, { y: 0.1, z: -0.03 }).mat('food', '#e2ab3c').box(0.06, 0.035, 0.014, { y: 0.045, z: -0.034, skip: 'k' }));
      break;
    case 'biscuits':
      for (let i = 0; i < w / 0.075 - 0.4; i++) for (let k = 0; k < Math.floor(room / 0.06); k++) b.mat('plastic', pick(Math.floor(i / 3) + (k > 1 ? 4 : 0))).box(0.068, 0.052, 0.2, { x: -w / 2 + 0.045 + i * 0.075, y: k * 0.054, z: -d + 0.12, skip: 'bk' }).mat('plastic', '#f6ecd0').box(0.05, 0.02, 0.002, { x: -w / 2 + 0.045 + i * 0.075, y: k * 0.054 + 0.016, z: -d + 0.0195 });
      break;
    case 'boxes':
      for (let x = -w / 2 + 0.01, i = 0; x < w / 2 - 0.1; i++) {
        const bw = 0.075 + ((i * 7 + shade) % 4) * 0.02, bh = Math.min(room - 0.03, 0.17 + ((i * 5) % 3) * 0.035), n = 1 + (i % 2);
        for (let k = 0; k < n && x < w / 2 - bw; k++, x += bw + 0.004) b.mat('paper', pick(i)).box(bw, bh, d * 0.75, { x: x + bw / 2, z: -d * 0.5, skip: 'bk' }).mat('paper', '#f6f0de').box(bw * 0.8, bh * 0.26, 0.002, { x: x + bw / 2, y: bh * 0.56, z: -d * 0.875 - 0.001 }).mat('food', LOUD[(i * 3 + 2) % 9]).box(bw * 0.5, bh * 0.3, 0.002, { x: x + bw / 2, y: bh * 0.14, z: -d * 0.875 - 0.001 });
      }
      break;
    case 'bottles':
      for (let i = 0; i < w / 0.085 - 0.4; i++) {
        const tone = ['#b5562a', '#d9b23a', '#7fae4a', '#a8c9d6', '#8f2f2a'][Math.floor(i / 3 + shade) % 5]!, x = -w / 2 + 0.05 + i * 0.085, k = Math.min(1, (room - 0.02) / 0.3), z = -d * 0.75;
        b.mat('plastic', tone).lathe([[0.034, 0], [0.036, 0.16 * k], [0.013, 0.24 * k], [0.013, 0.27 * k]], { x, z, segments: 7 }).mat('plastic', pick(i)).cylinder(0.016, 0.02, { x, y: 0.27 * k, z, segments: 7 }).mat('paper', '#f6f0de').cylinder(0.0368, 0.05 * k, { x, y: 0.06 * k, z, segments: 7, caps: false });
      }
      break;
    case 'jars':
      for (let i = 0; i < w / 0.1 - 0.4; i++) {
        const x = -w / 2 + 0.055 + i * 0.1, k = Math.min(1, (room - 0.02) / 0.17), food = ['#5d6b2c', '#8c2f22', '#c98f2c', '#3b2530', '#d9b25a', '#6f8f3a'][(Math.floor(i / 2) + shade) % 6]!, z = -d * 0.74;
        b.mat('food', food).cylinder(0.042, 0.12 * k, { x, z, segments: 7, caps: false }).mat('plastic', pick(i + 3)).cylinder(0.041, 0.022, { x, y: 0.13 * k, z, segments: 7 }).mat('paper', '#f6f0de').box(0.045, 0.05 * k, 0.004, { x, y: 0.035 * k, z: z - 0.041 });
      }
      break;
    case 'tins':
      for (let i = 0; i < w / 0.082 - 0.3; i++) for (let k = 0; k < Math.floor(room / 0.115); k++) {
        const x = -w / 2 + 0.045 + i * 0.082, z = -d * 0.72;
        b.mat('steel').cylinder(0.037, 0.108, { x, y: k * 0.11, z, segments: 7 }).mat('paper', pick(Math.floor(i / 3) + k)).cylinder(0.0378, 0.085, { x, y: k * 0.11 + 0.011, z, segments: 7, caps: false }).mat('paper', '#f6f0de').box(0.036, 0.022, 0.003, { x, y: k * 0.11 + 0.05, z: z - 0.0365 });
      }
      break;
    case 'packets':
      for (let i = 0; i < w / 0.13 - 0.4; i++) {
        const z = -d * 0.72, x = -w / 2 + 0.07 + i * 0.13, food = ['#ead9ae', '#c9753a', '#efe9da', '#b9a26a', '#d9b25a'][(i + shade) % 5]!;
        b.mat('food', food).box(0.115, Math.min(room - 0.03, 0.19), 0.075, { x, z, taper: [0.92, 0.5], skip: 'k' }).mat('paper', pick(i)).box(0.09, 0.055, 0.003, { x, y: 0.055, z: z - 0.0365 });
      }
      break;
    case 'detergent':
      for (let i = 0; i < w / 0.19 - 0.4; i++) {
        const x = -w / 2 + 0.1 + i * 0.19;
        b.mat('plastic', pick(i * 2)).box(0.15, Math.min(room - 0.09, 0.25), 0.1, { x, z: -d * 0.6, bevel: 0.02 }).mat('plastic', pick(i * 2 + 4)).cylinder(0.025, 0.045, { x: x - 0.035, y: Math.min(room - 0.09, 0.25), z: -d * 0.6, segments: 8 }).mat('paper', '#f6f0de').box(0.1, 0.09, 0.003, { x, y: 0.07, z: -d * 0.6 - 0.05 });
      }
  }
}

/** Shelves up to the ceiling. Back at z = 0. `rows` from the bottom to the top; deeper boards below the waist. */
export function shelves(b: B, w: number, h: number, rows: readonly Goods[]): void {
  const step = (h - 0.12) / rows.length, bays = Math.max(1, Math.round(w / 1.05));
  b.mat('wood-painted', '#d9e2d0').box(w, h, 0.015, { z: -0.0075 });
  for (let i = 0; i <= bays; i++) b.box(0.028, h, 0.27, { x: -w / 2 + 0.014 + (i * (w - 0.028)) / bays, z: -0.135 });
  rows.forEach((goods, r) => {
    const y = 0.1 + r * step, d = r < 2 ? 0.38 : 0.27;
    b.mat('wood-painted', '#eef0e4').box(w, 0.022, d, { y: y - 0.022, z: -d / 2 }).mat('plastic', '#f3d95a').box(w, 0.032, 0.004, { y: y - 0.03, z: -d - 0.002 });
    for (let i = 0; i < Math.round(w / 0.3); i++) b.mat('paper', '#ffffff').box(0.05, 0.024, 0.002, { x: -w / 2 + 0.15 + i * 0.3, y: y - 0.026, z: -d - 0.0045 });
    for (let i = 0; i < bays; i++) b.at(-w / 2 + ((i + 0.5) * w) / bays, y, 0, (c) => stock(c, i % 2 ? rows[(r + 3) % rows.length]! : goods, w / bays - 0.05, step - 0.024, d, r * 3 + i * 2));
  });
  b.collideBox(w, h, 0.38, { z: -0.19 });
}

/** The grocer's fortress: counter with sweets behind glass, scales, till, credit book, evil eye. Front to -Z. */
export function bakkalCounter(b: B, w: number): void {
  const d = 0.55, h = 1.05;
  b.mat('wood-dark', '#8a5a36').box(w, h - 0.04, d - 0.04).mat('plastic', '#cfc7b2').box(w + 0.04, 0.035, d + 0.03, { y: h - 0.035, bevel: 0.008 });
  // Sweets for small customers at small height.
  for (let r = 0; r < 3; r++) {
    b.mat('steel').box(w - 0.06, 0.012, 0.14, { y: 0.28 + r * 0.24, z: -d / 2 - 0.05 }).box(w - 0.06, 0.05, 0.006, { y: 0.28 + r * 0.24, z: -d / 2 - 0.12 });
    b.at({ y: 0.292 + r * 0.24, z: -d / 2 + 0.05 }, (c) => stock(c, r === 1 ? 'biscuits' : 'boxes', w - 0.1, 0.14, 0.17, r * 4));
  }
  b.at(-w * 0.3, h, 0.02, (c) => {
    c.mat('metal-painted', '#e9e6dc').box(0.34, 0.09, 0.3, { bevel: 0.015 }).mat('steel').box(0.3, 0.012, 0.24, { y: 0.1, z: 0.01 }).mat('led-red', '#ff5a3c').box(0.13, 0.03, 0.004, { y: 0.03, z: -0.152 });
  });
  b.at({ x: w * 0.1, y: h, z: 0.06, ry: 0.08 }, (c) => c.mat('plastic', '#3b3f44').box(0.36, 0.1, 0.36, { round: 0.02 }).at({ y: 0.1, z: 0.05, rx: 0.5 }, (k) => k.box(0.3, 0.02, 0.18, { round: 0.008 }).mat('plastic', '#d8d9d4').box(0.22, 0.012, 0.12, { y: 0.018 })));
  // Credit book: the most valuable thing in the shop.
  b.at({ x: w * 0.33, y: h, z: 0.02, ry: -0.2 }, (c) => c.mat('leather', '#1f3d57').box(0.17, 0.03, 0.24, { bevel: 0.004 }).mat('paper').box(0.16, 0.024, 0.23, { x: 0.006, y: 0.003 }).mat('plastic', '#c8322b').at({ x: 0.03, y: 0.034, rz: PI / 2, ry: 0.4 }, (k) => k.cylinder(0.004, 0.14, { segments: 6 })));
  for (const [i, tone] of [[0, '#c8322b'], [1, '#e8b02a'], [2, '#3f8f4a']] as const) b.at(-w * 0.08 + i * 0.105 - 0.05, h, -0.18, (c) => {
    c.mat('glass', '#e4eeec').lathe([[0.04, 0], [0.047, 0.02], [0.047, 0.12], [0.035, 0.14]], { segments: 10 }).mat('steel').cylinder(0.038, 0.016, { y: 0.14, segments: 10 });
    for (let k = 0; k < 14; k++) c.mat('plastic', k % 3 ? tone : '#f6ecd0').sphere(0.012, { x: Math.cos(k * 2.4) * 0.026, y: 0.004 + k * 0.0075, z: Math.sin(k * 2.4) * 0.026, segments: 5 });
  });
  b.collideBox(w, h + 0.1, d + 0.12, { z: -0.05 });
}

/** Wire stand with papers and magazines, centred, front to -Z. */
export function paperStand(b: B): void {
  b.mat('iron-black');
  for (const x of [-0.42, 0.42]) b.tube([[x, 0, 0.2], [x, 1.35, 0.02], [x, 0, -0.24]], 0.01, { segments: 5 });
  for (let r = 0; r < 4; r++) b.at({ y: 0.2 + r * 0.28, z: 0.05 - r * 0.035, rx: 0.42 }, (c) => {
    c.mat('iron-black').box(0.86, 0.012, 0.05, { z: -0.04 });
    for (let i = 0; i < 3; i++) c.at(-0.28 + i * 0.28, 0.012, -0.02, (k) => {
      const paper = r < 2;
      for (let s = 0; s < 3; s++) k.mat('paper', paper ? '#ece6d6' : LOUD[(i + r * 3 + s) % 9]).box(0.25, 0.3, 0.008, { z: s * 0.009 });
      k.mat('paper', ['#a8231e', '#1f3d57', '#222222'][i]).box(0.21, 0.045, 0.001, { y: 0.235, z: -0.0045 }).mat('paper', paper ? '#9aa3a5' : '#f1c9a8').box(paper ? 0.13 : 0.12, paper ? 0.09 : 0.15, 0.001, { x: paper ? -0.03 : 0, y: paper ? 0.12 : 0.06, z: -0.0045 }).mat('paper', '#4a4a48');
      for (let s = 0; s < 4; s++) k.box(0.2, 0.004, 0.001, { y: 0.04 + s * 0.018, z: -0.0046 });
    });
  });
  b.collideBox(0.9, 1.2, 0.46);
}

/** Crates with tomatoes, lemons, onions, potatoes, tilted to the customer. Front to -Z, back at z = 0. */
export function produce(b: B): void {
  const kinds: ReadonlyArray<readonly [string, number, number]> = [['#c8321f', 0.036, 30], ['#e8c22f', 0.03, 34], ['#b9783a', 0.036, 30], ['#a98a5c', 0.04, 26]];
  kinds.forEach(([tone, r, n], i) => b.at({ x: -0.36 + (i % 2) * 0.72 * 0.75, y: 0.28 + (i > 1 ? 0.42 : 0), z: i > 1 ? -0.2 : -0.5, rx: -0.3 }, (c) => {
    c.mat('wood-light', '#c2a071');
    for (const s of [-1, 1]) for (const y of [0.02, 0.09]) c.box(0.5, 0.055, 0.012, { y, z: s * 0.17 }).box(0.012, 0.055, 0.34, { x: s * 0.25, y });
    c.box(0.5, 0.01, 0.34);
    for (let k = 0; k < n; k++) c.mat('food', tone).sphere(r, { x: -0.2 + (k % 6) * 0.08 + (Math.floor(k / 6) % 2) * 0.03, y: 0.06 + b.random(0, 0.02), z: -0.13 + (Math.floor(k / 6) % 5) * 0.065, segments: 7 });
  }));
  b.mat('wood-dark', '#6b4a30').box(1.1, 0.26, 0.6, { x: -0.09, z: -0.42 }).box(1.1, 0.68, 0.3, { x: -0.09, z: -0.17 }).collideBox(1.15, 0.8, 0.72, { x: -0.09, z: -0.36 });
}
