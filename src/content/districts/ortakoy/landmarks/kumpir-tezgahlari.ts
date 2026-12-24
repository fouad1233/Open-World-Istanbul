import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { drawProp } from '@kit/props/index.ts';
import { awning } from '@kit/props/market/index.ts';

/**
 * The row of baked-potato and waffle stalls beside the mosque park. Origin: middle of the row on the pavement, -Z looks to the customers (west, into the lane).
 * Free composition after the real lane: narrow booths, a wall of coloured toppings, names in lights. All names are invented.
 */
const STEP = 3, DEPTH = 2.2;
const NAMES = ['MARTI KUMPİR', 'BALIM WAFFLE', 'TOMBUL PATATES', 'DALGA WAFFLE', 'KAŞIK KUMPİR', 'VİŞNELİ WAFFLE', 'SICACIK KUMPİR', 'ŞERBET WAFFLE', 'ÜÇ ÇATAL KUMPİR', 'PUDRALI WAFFLE'];
const SIGNS = [['#b3202a', '#fff4d8'], ['#6a2c1c', '#ffd98a'], ['#1c5f3a', '#fff4c4'], ['#c2185b', '#ffffff'], ['#b8660a', '#fff3cf'], ['#4a1f5c', '#ffe08a'], ['#0f4c81', '#ffffff'], ['#a83a12', '#fff0d0'], ['#23232b', '#ffc83a'], ['#8c1f3f', '#fff6ea']] as const;
/** Russian salad, sweetcorn, olives, red cabbage, sausage, peas, pickles, bulgur, mushrooms, ketchup-red peppers. */
const SAVOURY = ['#ece3c4', '#f2c62e', '#2f2a24', '#8a3f7a', '#c9543a', '#5f9a3a', '#7d8f34', '#c0793a', '#b9a58c', '#c5281f'];
/** Strawberry, banana, kiwi, chocolate, pistachio, coconut, cherry, white chocolate, caramel, blueberry. */
const SWEET = ['#cf2438', '#f0d56a', '#78a83c', '#3d2012', '#86a34a', '#f4efe4', '#7c1026', '#efe0c0', '#c47a2c', '#39407c'];

/** One booth; front line of the counter on z = -DEPTH / 2, sweet = waffles instead of potatoes. */
function booth(b: ModelBuilderApi, sweet: boolean): void {
  const w = STEP - 0.06, f = -DEPTH / 2, back = DEPTH / 2;
  b.mat('metal-painted', sweet ? '#f2e2d6' : '#efe6d2');
  if (b.lod === 2) return void b.box(w, 2.75, DEPTH, { skip: 'b' });
  b.box(w, 2.7, 0.08, { z: back - 0.04, skip: 'b' }).mirrorX((c) => c.box(0.07, 2.7, DEPTH, { x: w / 2 - 0.035, skip: 'b' })).box(w, 0.1, DEPTH, { y: 2.7 });
  // Counter with a sloping glass and two rows of toppings.
  b.mat(sweet ? 'wood-light' : 'tile-white', sweet ? '#b98452' : '#f3efe6').box(w - 0.14, 0.82, 0.75, { z: f + 0.4, skip: 'b' });
  b.mat('steel').box(w - 0.1, 0.05, 0.85, { y: 0.82, z: f + 0.4 });
  const tubs = sweet ? SWEET : SAVOURY, cols = 5, tw = (w - 0.4) / cols;
  for (let i = 0; i < 10; i++) {
    const x = (Math.floor(i / 2) - (cols - 1) / 2) * tw, row = i % 2, y = 0.87 + row * 0.1, z = f + 0.24 + row * 0.33;
    if (b.detail) b.mat('steel').box(tw - 0.05, 0.1, 0.3, { x, y, z, skip: 'bt' });
    b.mat('food', tubs[i]!);
    if (b.detail) b.at({ x, y: y + 0.07, z }, () => { b.box(tw - 0.07, 0.03, 0.28, { skip: 'b' }); for (let k = 0; k < 5; k++) b.sphere(0.075, { x: ((k % 3) - 1) * tw * 0.26, y: -0.01, z: k > 2 ? 0.06 : -0.06, squash: 0.7, segments: 6 }); });
    else b.box(tw - 0.06, 0.13, 0.28, { x, y, z, skip: 'b' });
  }
  if (!b.detail) return;
  b.mat('glass').at({ y: 0.88, z: f + 0.02, rx: 0.35 }, () => b.box(w - 0.16, 0.42, 0.015));
  // Back counter: oven with foil potatoes or a row of waffle irons, a shelf with jars, a lit menu.
  b.mat('steel').box(w - 0.3, 0.9, 0.55, { z: back - 0.36, skip: 'b' });
  if (sweet) for (const x of [-0.95, -0.35, 0.25]) {
    b.mat('iron-black').cylinder(0.17, 0.1, { x, y: 0.9, z: back - 0.4, segments: 12 }).at({ x, y: 1.0, z: back - 0.25, rx: 0.9 }, () => b.cylinder(0.17, 0.05, { segments: 12 }));
    b.mat('food', '#d59a4a').cylinder(0.15, 0.03, { x, y: 1, z: back - 0.4, segments: 12 });
  } else {
    b.mat('iron-black').box(1.5, 0.8, 0.5, { x: -0.5, y: 0.9, z: back - 0.36 });
    b.mat('glass-lit', '#ff9a4a').box(1.3, 0.5, 0.02, { x: -0.5, y: 1.05, z: back - 0.62 });
    b.mat('steel', '#dfe3e6');
    for (let i = 0; i < 10; i++) b.sphere(0.085, { x: -1.02 + (i % 5) * 0.26, y: 1.09 + Math.floor(i / 5) * 0.23, z: back - 0.68, squash: 0.75, segments: 7 });
  }
  b.mat('wood-light').box(w - 0.3, 0.04, 0.24, { y: 1.95, z: back - 0.2 });
  for (let i = 0; i < 9; i++) b.mat('food', tubs[(i * 3) % 10]!).cylinder(0.075, 0.2, { x: -1.15 + i * 0.29, y: 1.99, z: back - 0.2, segments: 7 });
  b.mat('lamp', '#fff1d6').box(w - 0.4, 0.05, 0.08, { y: 2.6, z: f + 0.5 });
  // Napkins, sauce bottles, and one plate to look at.
  for (const [i, c] of (sweet ? ['#3d2012', '#e8c89a', '#a01c30'] : ['#c4242c', '#f0e6c4', '#e0ab1c']).entries()) b.mat('plastic', c).cylinder(0.035, 0.17, { x: 1.05 + i * 0.09, y: 0.87, z: f + 0.7, segments: 7 });
}

export default {
  build(b) {
    const n = NAMES.length, x = (i: number): number => ((n - 1) / 2 - i) * STEP, f = -DEPTH / 2;
    b.mat('concrete', '#a9a49a').box(n * STEP + 0.3, 0.5, DEPTH + 0.4, { y: -0.45, skip: 'b' });
    for (const sweet of [false, true]) b.instances(NAMES.flatMap((_, i) => ((i % 2 === 1) === sweet ? [{ x: x(i), y: 0.05, z: 0 }] : [])), (c) => booth(c, sweet));
    b.collideBox(n * STEP, 2.8, DEPTH);
    // The two ends of the row say what is sold here.
    for (const side of [-1, 1]) b.sign('KUMPİR · WAFFLE', DEPTH - 0.2, 0.55, { x: side * (n * STEP / 2 + 0.02), y: 2.1, ry: side * -Math.PI / 2, background: '#b3202a', color: '#fff4d8', glow: 0.3 });
    NAMES.forEach((name, i) => b.at(x(i), 0.05, f, () => {
      const [ground, letters] = SIGNS[i]!;
      if (b.lod === 2) return void b.mat('metal-painted', ground).box(STEP - 0.14, 0.62, 0.12, { y: 2.78, z: 0.06 }).box(STEP - 0.2, 0.3, 1.1, { y: 2.3, z: -0.5 });
      // The backs look into the park: a band in the stall's colour and its name once more.
      b.mat('metal-painted', ground).box(STEP - 0.14, 0.62, 0.05, { y: 1.95, z: DEPTH + 0.02 });
      if (b.detail) b.sign(name, STEP - 0.5, 0.42, { y: 2.05, z: DEPTH + 0.06, ry: Math.PI, background: ground, color: letters, glow: 0.4 });
      b.at(0, 0, 0.05, () => awning(b, { kind: i % 3 ? 'straight' : 'striped', w: STEP - 0.2, d: 1.15, y: 2.2, top: 2.62, color: ground }));
      b.mat('metal-painted', ground).box(STEP - 0.14, 0.62, 0.12, { y: 2.78, z: 0.06 });
      b.sign(name, STEP - 0.3, 0.5, { y: 2.84, z: -0.01, background: ground, color: letters, glow: 0.35 });
      if (!b.detail) return;
      drawProp(b, 'kumpir', { x: -1.2, y: 0.9, z: 0.72, s: 1.2 });
      if (i % 2 === 0) b.light([0, 2.35, -0.5], { color: i % 4 ? '#ffd9a8' : '#fff0d8', intensity: 28, range: 6, when: 'night' });
    }));
    NAMES.forEach((_, i) => { if (i % 2 === 0) b.anchor(`queue.${i / 2 + 1}`, [x(i), 0, f - 1], Math.PI); });
  },
} satisfies LandmarkBuilder;
