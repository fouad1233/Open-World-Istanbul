import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/**
 * Maçka–Taşkışla cable car over Maçka Park. Origin on the valley floor half way, the line runs along X
 * (−X Taşkışla station, +X Maçka station). Ground of the map: 56 m and 52 m at the ends, 34 m in the middle.
 */
const HALF = 172, A = 22, B = 18, DECK = 4;
/** Height of the ropes at x. */
const rope = (x: number): number => DECK + 4.4 + A + ((B - A) * (x + HALF)) / (2 * HALF);

function station(b: ModelBuilderApi, ground: number, inward: number): void {
  const deck = ground + DECK;
  b.mat('concrete', '#c9c4b8').box(12, deck + 3, 9, { y: -3 }).collideBox(12, deck + 3, 9, { y: -3 });
  for (const x of [-5.5, 5.5]) for (const z of [-4, 4]) b.mat('metal-painted', '#5d646c').box(0.35, 5.4, 0.35, { x, y: deck, z });
  b.mat('paint', '#b3231f').box(13.5, 0.5, 10.5, { y: deck + 5.4 });
  // Bull wheel housing that holds the ropes.
  b.mat('iron-black').box(0.6, 1.2, 5, { y: deck + 4.3 });
  b.mat('window').box(0.15, 2.6, 7, { x: -inward * 5.6, y: deck + 0.8 });
  b.sign(inward > 0 ? 'TAŞKIŞLA İSTASYONU' : 'MAÇKA İSTASYONU', 7, 0.9, { y: deck + 4.3, z: -4.7, background: '#1d3a5f', color: '#ffffff' });
  b.light([0, deck + 4.6, -5], { color: '#fff0cf', intensity: 90, range: 14, when: 'night' });
}

function cabin(b: ModelBuilderApi, color: string): void {
  b.mat('iron-black').box(0.12, 1.6, 0.12, { y: -1.6 });
  b.mat('paint', color).box(2.3, 0.85, 1.7, { y: -3.9 }).box(2.45, 0.22, 1.85, { y: -1.82 });
  b.mat('window').box(2.2, 1.2, 1.6, { y: -3.05 });
  if (b.detail) for (const x of [-1.08, 0, 1.08]) for (const z of [-0.8, 0.8]) b.mat('paint', color).box(0.08, 1.2, 0.08, { x, y: -3.05, z });
}

export default {
  build(b) {
    // The Taşkışla end stands clear of the tunnel road below it.
    b.at({ x: -HALF - 3.6 }, () => station(b, A, 1));
    b.at({ x: HALF }, () => station(b, B, -1));
    for (const z of [-2.2, 2.2]) b.mat('iron-black').cable([-HALF, rope(-HALF), z], [HALF, rope(HALF), z], 3.2, b.lod === 0 ? 0.05 : 0.09, 24);
    // Two pylons stand on the slopes.
    for (const x of [-95, 95]) {
      const h = rope(x) - 3.2 * (1 - (x / HALF) ** 2) - 0.35, foot = x < 0 ? 3 : 2;
      b.mat('metal-painted', '#d8d4cc').cylinder(0.75, h - foot + 8, { top: 0.4, segments: 10, x, y: foot - 8 });
      b.mat('metal-painted', '#d8d4cc').box(0.5, 0.4, 5.6, { x, y: h });
      b.collideCylinder(0.75, h, { x });
    }
    const hang = (x: number): number => rope(x) - 3.2 * (1 - (x / HALF) ** 2);
    const colors = ['#d63a2f', '#f2b81f', '#2f7fc4', '#2f9a5a'];
    [-130, -48, 30, 118].forEach((x, i) => b.at(x, hang(x), i % 2 === 0 ? -2.2 : 2.2, () => cabin(b, colors[i]!)));
  },
} satisfies LandmarkBuilder;
