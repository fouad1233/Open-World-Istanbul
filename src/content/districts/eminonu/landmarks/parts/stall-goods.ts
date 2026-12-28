/**
 * Goods of the stalls round the Spice Bazaar as one sees them from near: sets of 1.2 m on the two steps of `outerShop`.
 * Front at z = 0 looking to −Z. Every sack and pot encloses the coarse one of the shop.
 */
import type { ModelBuilderApi } from '@contracts';
import { ball, DRY, flakes, GLAZE, lump, pick, priceTag, sheet, TAU } from '@kit/props/market/shapes.ts';
import { GOODS, type Goods, sack, shade } from '@kit/props/market/produce.ts';
import { mosaicLamp } from '@kit/props/market/goods.ts';
import { COLUMN, COUNTER, COUNTER_ROWS, STEPS, type Trade } from './bazaar-shops.ts';

type Draw = (b: ModelBuilderApi) => void;
const STEP = 0.385, EAVE = 2.92;
const CLOTH = ['#c8283c', '#1f7a9a', '#e8a62c', '#e9e0cc', '#2f8a5a', '#8b2e63', '#24507a', '#d85a24'] as const;

/** Calls `fn` for the three places of both steps, front to the customer. */
function places(b: ModelBuilderApi, fn: (i: number) => void): void {
  STEPS.forEach(([y, z], r) => { for (let k = 0; k < 3; k++) b.at({ x: (k - 1) * STEP, y, z }, () => fn(r * 3 + k)); });
}

/** Sack with a rolled rim and a steep smooth cone of ground spice, the way they build it here. */
function cone(b: ModelBuilderApi, goods: Goods, tag: boolean): void {
  const r = 0.172, h = 0.24, { color } = GOODS[goods], top = 0.29;
  b.mat('fabric', '#cdb387').lathe([[r * 0.88, 0], [r * 1.02, h * 0.35], [r * 0.97, h * 0.8], [r * 1.07, h * 0.9], [r * 1.05, h], [r * 0.9, h]], { segments: 13, caps: false });
  b.mat(DRY, color).lathe([[r * 0.93, h - 0.01], [r * 0.6, h + top * 0.38], [r * 0.22, h + top * 0.8], [0, h + top]], { segments: 15, caps: false });
  for (const k of [0.74, 1.28]) {
    b.mat(DRY, shade(color, k));
    flakes(b, 22, 0.01, () => { const q = Math.sqrt(b.random(0.02, 1)), f = b.random(0, TAU); return [q * r * 0.92 * Math.cos(f), h + top * (1 - q) * 0.97 + 0.002, q * r * 0.92 * Math.sin(f), Math.cos(f), 0.6, Math.sin(f)]; }, { slim: 0.8, tilt: 0.2 });
  }
  if (tag) priceTag(b, `${GOODS[goods].tag} TL`, 0.02, h + 0.06, -r * 0.78, { w: 0.15 });
}

/** Three shelves at the back of the shop with a lit wall behind; hides the coarse boxes there. */
function shelves(b: ModelBuilderApi, fill: (i: number) => void, z = 1.16): void {
  b.mat('led-white', '#6a5540').box(1.3, 2.1, 0.02, { y: 0.93, z, skip: 'tbklr' });
  for (let r = 0; r < 3; r++) {
    b.mat('wood-light', '#8a623c').box(1.3, 0.035, 0.24, { y: 1.12 + r * 0.6, z: z - 0.12, skip: 'klr' });
    for (let k = 0; k < 5; k++) b.at({ x: (k - 2) * 0.245, y: 1.155 + r * 0.6, z: z - 0.12 }, () => fill(r * 5 + k));
  }
}
/** Jar with a cork lid and a paper label. */
function jar(b: ModelBuilderApi, i: number, color: string): void {
  const r = 0.075 + (i % 3) * 0.012, h = 0.24 + ((i * 2) % 3) * 0.05;
  b.mat(GLAZE, color).lathe([[r * 0.9, 0], [r, 0.02], [r, h * 0.82], [r * 0.7, h]], { segments: 8, caps: false });
  b.mat('wood-light', '#c9a066').cylinder(r * 0.76, 0.045, { y: h - 0.01, segments: 7 });
  b.mat('paper').box(r * 1.1, h * 0.34, 0.004, { y: h * 0.28, z: -r - 0.001, skip: 'kblrt' });
}
const JARS = ['#a83a1c', '#c98a1c', '#5a6a2c', '#6a2438', '#8a5a2c', '#d8c08a', '#2f2822'] as const;
const pile = (b: ModelBuilderApi, i: number): void => { for (let k = 0; k < 5; k++) b.mat('fabric', pick(CLOTH, i * 3 + k * 2)).box(0.21, 0.05, 0.2, { x: ((k * 5) % 3 - 1) * 0.006, y: k * 0.054, skip: 'bk' }); };

/** String of dried things from y = 0 down. */
function garland(b: ModelBuilderApi, i: number, long: number): void {
  const kind = i % 3, n = Math.round(long / (kind === 2 ? 0.075 : 0.06));
  b.mat('iron-black').cylinder(0.003, long, { y: -long, segments: 3, caps: false });
  for (let k = 0; k < n; k++) {
    const f = k * 2.4, y = -0.06 - (k / n) * (long - 0.08);
    b.at({ x: Math.cos(f) * 0.028, y, z: Math.sin(f) * 0.028, ry: -f, rz: 0.55 }, () => {
      if (kind === 2) { b.mat(DRY, '#efe6d4'); ball(b, 0.034, { seg: 7, rings: 4 }); }
      else b.mat(kind ? 'leather' : GLAZE, kind ? pick(['#4a2438', '#5a2c40'], k) : pick(['#a3180f', '#b8261a', '#8a120c'], k)).lathe([[0, -0.1], [kind ? 0.026 : 0.017, -0.045], [kind ? 0.03 : 0.022, 0]], { segments: 6, caps: false });
    });
  }
}
const garlands = (b: ModelBuilderApi, from: number): void => { for (let i = 0; i < 4; i++) b.at({ x: (i - 1.5) * 0.3, y: EAVE, z: 0.12 }, () => garland(b, from + i, 0.62 + ((i * 3 + from) % 3) * 0.12)); };

const spices: Draw = (b) => {
  places(b, (i) => cone(b, pick<Goods>(['red-pepper-flakes', 'turmeric', 'mint', 'sumac', 'cumin', 'black-pepper'], i), i % 2 === 0));
  shelves(b, (i) => jar(b, i, pick(JARS, i * 3)));
  garlands(b, 0);
};

const nuts: Draw = (b) => {
  places(b, (i) => {
    const goods = pick<Goods>(['hazelnuts', 'lentils', 'apricots', 'tea', 'dates', 'turmeric'], i);
    if (GOODS[goods].draw.length === 0) cone(b, goods, i % 3 === 1);
    else sack(b, goods, { r: 0.168, h: 0.3, fine: false, price: false });
  });
  shelves(b, (i) => jar(b, i + 1, pick(JARS, i * 2 + 1)));
  garlands(b, 1);
};

/** Clay pot with a bushy plant; `bloom` = colour of the flowers. */
function pot(b: ModelBuilderApi, i: number, bloom: string | undefined): void {
  b.mat('food', pick(['#b5694a', '#a85f42', '#c07a56'], i)).lathe([[0.115, 0], [0.15, 0.17], [0.168, 0.175], [0.17, 0.215], [0.145, 0.215], [0.14, 0.18]], { segments: 13, caps: false }).mat('dirt', '#3a2a1c').cylinder(0.142, 0.01, { y: 0.18, segments: 10 });
  b.mat('hedge', '#3a5a28').at({ y: 0.2 }, () => lump(b, 0.23, 0.17, 0.23, { rough: 0.12, seg: 8, rings: 3 }));
  // Leaves stand off the dark middle in three greens.
  for (const c of pick([['#3f7a2c', '#5a9a3c', '#86b454'], ['#35703a', '#4f8f4c', '#7aae6a'], ['#4a7a24', '#6d9c34', '#9cc04e']], i)) { b.mat(DRY, c); flakes(b, 46, 0.066, (k) => { const f = k * 2.4 + b.random(), a = b.random(0.05, 1.5), q = b.random(0.13, 0.175); return [q * Math.sin(a) * Math.cos(f), 0.22 + Math.cos(a) * q * 1.2, q * Math.sin(a) * Math.sin(f), Math.sin(a) * Math.cos(f), 0.8, Math.sin(a) * Math.sin(f)]; }, { slim: 0.5, tilt: 0.6 }); }
  if (!bloom) return;
  for (let k = 0; k < 15; k++) {
    const f = k * 2.4 + i, a = 1.3 * Math.sqrt((k + 0.5) / 15), q = 0.19;
    b.at({ x: q * Math.sin(a) * Math.cos(f), y: 0.23 + Math.cos(a) * 0.22, z: q * Math.sin(a) * Math.sin(f), ry: -f }, () => void b.at({ rz: -a * 0.8 }, () => {
      for (let p = 0; p < 5; p++) b.at({ ry: p * TAU / 5 }, () => { b.mat(DRY, shade(bloom, 0.86 + ((p + k) % 3) * 0.12)); b.quad([0, 0, 0], [-0.014, 0.008, 0.022], [0, 0.012, 0.037], [0.014, 0.008, 0.022]); });
      b.mat(DRY, '#f2d25a').cone(0.008, 0.012, { y: 0.004, segments: 5 });
    }));
  }
}
const BLOOMS = ['#d81f4c', '#f3b61c', '#f4eef2', '#8a4ab8', '#ea7aa8', '#e8581c'] as const;
/** Seed bags and jars of honey. */
const seeds = (b: ModelBuilderApi): void => shelves(b, (i) => {
  if (i % 3 === 0) return jar(b, i, '#c98a1c');
  b.mat('paper', pick(['#f3e6c8', '#cfe0b0', '#f2c9d4', '#d8e4ea'], i)).box(0.17, 0.27, 0.05).mat(DRY, pick(BLOOMS, i));
  ball(b, 0.045, { y: 0.16, z: -0.03, seg: 7, rings: 3 });
});
const flowers: Draw = (b) => { places(b, (i) => pot(b, i, pick(BLOOMS, i))); seeds(b); };
const herbs: Draw = (b) => {
  places(b, (i) => pot(b, i + 1, i % 3 === 1 ? pick(BLOOMS, i + 3) : undefined));
  seeds(b);
  // Paper bags with seeds and bulbs hang on a wire.
  b.mat('steel').box(1.14, 0.01, 0.01, { y: 2.6, z: 0.2 });
  for (let i = 0; i < 7; i++) { b.mat('paper', pick(['#f3e6c8', '#cfe0b0', '#f2c9d4'], i)).box(0.12, 0.18, 0.012, { x: (i - 3) * 0.16, y: 2.41, z: 0.2 }); b.mat(DRY, pick(BLOOMS, i)); ball(b, 0.028, { x: (i - 3) * 0.16, y: 2.5, z: 0.192, seg: 7, rings: 3 }); }
};

/** Pile of folded towels with a stripe at the fold. */
function towels(b: ModelBuilderApi, i: number): void {
  for (let k = 0; k < 5; k++) {
    const c = pick(CLOTH, i * 3 + k * 2);
    b.mat('fabric', c).box(0.32, 0.055, 0.29, { x: ((k * 5) % 3 - 1) * 0.006, y: k * 0.059, bevel: 0.014 });
    b.mat('fabric', pick(CLOTH, i + k + 1)).box(0.3, 0.014, 0.004, { y: k * 0.059 + 0.02, z: -0.147, skip: 'kblrt' });
  }
}
/** Round wicker basket with a handle. */
function basket(b: ModelBuilderApi, i: number): void {
  const c = pick(['#b98a4c', '#a5763c', '#c9a066'], i);
  for (let k = 0; k < 5; k++) b.mat('fabric', shade(c, k % 2 ? 0.82 : 1.05)).lathe([[0.13 + k * 0.009, k * 0.052], [0.142 + k * 0.009, k * 0.052 + 0.026], [0.139 + k * 0.009, k * 0.052 + 0.054]], { segments: 12, caps: false });
  b.mat('fabric', '#5a3c20').cylinder(0.165, 0.004, { y: 0.24, segments: 12 });
  b.mat('fabric', shade(c, 0.9)).tube([[-0.17, 0.25, 0], [-0.12, 0.4, 0], [0, 0.46, 0], [0.12, 0.4, 0], [0.17, 0.25, 0]], 0.011, { segments: 5 });
}
function towelsHung(b: ModelBuilderApi, from: number): void {
  b.mat('brass').box(1.16, 0.014, 0.014, { y: EAVE - 0.05, z: 0.14 });
  for (let i = 0; i < 4; i++) b.at({ x: (i - 1.5) * 0.285, y: EAVE - 0.04, z: 0.13 }, () => {
    const wave = (u: number): number => 0.016 * Math.sin(u * 13 + i), h = 0.78 + ((i + from) % 2) * 0.14;
    b.mat('fabric', pick(CLOTH, i * 2 + from)); sheet(b, 6, 2, (u, v) => [(u - 0.5) * 0.25, -v * h, wave(u)]);
    for (const [y, t] of [[0.6, 0.02], [0.65, 0.06], [0.74, 0.02]] as const) { b.mat('fabric', pick(CLOTH, i * 2 + from + 3)); sheet(b, 6, 1, (u, v) => [(u - 0.5) * 0.25, -y - v * t, wave(u) - 0.004]); }
  });
}
const linen: Draw = (b) => { places(b, (i) => towels(b, i)); shelves(b, (i) => pile(b, i)); towelsHung(b, 0); };
const wicker: Draw = (b) => { places(b, (i) => (i % 2 ? towels(b, i + 2) : basket(b, i))); shelves(b, (i) => pile(b, i + 4)); towelsHung(b, 5); };

/* ---------------------------------------------------------------- inner shops */

/** Eight places on the sloping counter of an inner shop; what stands there stands upright. */
function counter(b: ModelBuilderApi, fn: (i: number) => void): void {
  b.at(COUNTER, () => COUNTER_ROWS.forEach((z, r) => { for (let k = 0; k < 4; k++) b.at({ x: (k - 1.5) * COLUMN, z, rx: -COUNTER.rx * 0.75 }, () => fn(r * 4 + k)); }));
}

/** Tray with a small pyramid of lokum. */
function lokum(b: ModelBuilderApi, i: number): void {
  const c = pick(['#d98a9a', '#f0e4cc', '#a9c078', '#cf7a34', '#b83a4c', '#ecd08a', '#8c5a34'], i * 3), a = 0.066;
  b.mat('steel').box(0.32, 0.02, 0.36, { y: -0.02 });
  for (let l = 0; l < 3; l++) for (let x = 0; x < 4 - l; x++) for (let z = 0; z < 5 - l; z++) {
    b.mat(DRY, shade(c, 0.92 + ((x * 3 + z * 5 + l) % 4) * 0.05)).box(a, a * 0.8, a * 0.94, { x: (x - (3 - l) / 2) * (a + 0.006), y: l * a * 0.8, z: (z - (4 - l) / 2) * (a + 0.004), ry: ((x + z * 2) % 3 - 1) * 0.06, skip: 'b' });
  }
  if (i % 3 === 1) priceTag(b, pick(['240 TL', '320 TL', '280 TL'], i), 0, 0.01, -0.19, { w: 0.13 });
}

/** Gift box with a ribbon. */
function giftBox(b: ModelBuilderApi, i: number): void {
  const h = 0.12 + (i % 2) * 0.05;
  for (let k = 0; k < 2; k++) {
    b.mat('paper', pick(['#7a1a30', '#1f4a44', '#e6d3a4', '#8a5a1c', '#24406a'], i + k * 2)).box(0.2, h, 0.15, { y: k * (h + 0.004), skip: 'bk' });
    b.mat(GLAZE, '#d9a83a').box(0.025, h, 0.002, { y: k * (h + 0.004), z: -0.0765, skip: 'tbklr' });
  }
}

/** Painted bowl of the ceramics shops. */
function bowl(b: ModelBuilderApi, i: number, r = 0.15): void {
  const segments = r > 0.13 ? 14 : 9;
  b.mat(GLAZE, pick(['#1f5fae', '#1f8a8a', '#a8241c', '#e0a02c', '#2a3f7a'], i)).lathe([[r * 0.4, 0], [r * 0.75, r * 0.25], [r, r * 0.8]], { segments, caps: false });
  b.mat(GLAZE, '#f5f1e6').lathe([[r, r * 0.8], [r * 0.93, r * 0.8], [r * 0.5, r * 0.25], [0, r * 0.2]], { segments, caps: false });
  if (r > 0.13) b.mat(GLAZE, pick(['#c8281c', '#1f4fa8', '#1f8a8a'], i)).ring(7, r * 0.86, () => b.box(0.018, 0.03, 0.004, { y: r * 0.42, skip: 'k' }));
}

const inSpice: Draw = (b) => counter(b, (i) => cone(b, pick<Goods>(['turmeric', 'red-pepper-flakes', 'mint', 'cumin', 'sumac', 'black-pepper', 'lentils', 'tea'], i * 3), i % 3 === 0));
const inHerbs: Draw = (b) => counter(b, (i) => cone(b, pick<Goods>(['mint', 'tea', 'bulgur', 'sumac', 'white-beans', 'mint', 'cumin', 'red-pepper-flakes'], i * 3), i % 3 === 1));
const inSweets: Draw = (b) => counter(b, (i) => lokum(b, i));
const inCloth: Draw = (b) => counter(b, (i) => towels(b, i));
const inLamps: Draw = (b) => {
  counter(b, (i) => bowl(b, i));
  for (let i = 0; i < 4; i++) b.at({ x: (i - 1.5) * COLUMN, y: 3.35, z: 0.3 - (i % 2) * 0.45 }, () => mosaicLamp(b, { r: 0.1 + (i % 3) * 0.018, drop: 0.12 + ((i * 3) % 4) * 0.17, i: i * 3 }));
};
/** Walls: the plane of the lit back is z = 0 here. */
const wallJars: Draw = (b) => shelves(b, (i) => jar(b, i, pick(JARS, i * 3)), 0);
const wallBoxes: Draw = (b) => shelves(b, (i) => (i % 4 === 3 ? jar(b, i, pick(['#d98a9a', '#ecd08a', '#a9c078'], i)) : giftBox(b, i)), 0);
const wallCloth: Draw = (b) => shelves(b, (i) => pile(b, i), 0);
const wallBowls: Draw = (b) => shelves(b, (i) => (i % 2 ? bowl(b, i, 0.1) : b.at({ y: 0.12, rx: -1.35 }, () => bowl(b, i, 0.115))), 0);

/** What an inner shop of each trade gets near the player. */
export const INNER: Readonly<Record<Trade, { counter: string; wall: string }>> = {
  spice: { counter: 'inSpice', wall: 'wallJars' }, herbs: { counter: 'inHerbs', wall: 'wallJars' }, sweets: { counter: 'inSweets', wall: 'wallBoxes' },
  lamps: { counter: 'inLamps', wall: 'wallBowls' }, cloth: { counter: 'inCloth', wall: 'wallCloth' },
};

/** The two sets of every kind of outer shop: spices, plants, cloth. */
export const SETS = [['spices', 'nuts'], ['flowers', 'herbs'], ['linen', 'wicker']] as const;
export const STALL_GOODS: Readonly<Record<string, Draw>> = { spices, nuts, flowers, herbs, linen, wicker, inSpice, inHerbs, inSweets, inCloth, inLamps, wallJars, wallBoxes, wallCloth, wallBowls };
