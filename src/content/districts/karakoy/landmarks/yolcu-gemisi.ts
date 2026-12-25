import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';

/** A cruise ship of an invented line lying at the Galataport quay. y = 0 is the waterline, −Z the bow, origin amidships. */
const L = 156;
const BEAM = 24;
const DECK = 9;

/** Outline of a deck in plan: sharp bow, straight sides, rounded stern. */
function plan(length: number, beam: number, bow: number): Vec2[] {
  const h = length / 2, r = beam / 2;
  return [[0, -h], [r * 0.7, -h + bow * 0.5], [r, -h + bow], [r, h - 6], [r * 0.75, h - 1], [0, h], [-r * 0.75, h - 1], [-r, h - 6], [-r, -h + bow], [-r * 0.7, -h + bow * 0.5]];
}

function decks(b: ModelBuilderApi): void {
  for (let i = 0; i < 6; i++) {
    const length = L - 26 - i * 9, beam = BEAM - 0.6 - (i > 3 ? 3 : 0), y = DECK + i * 2.9, z = 5 + i * 1.5;
    b.mat('glass-dark').extrude(plan(length - 1.6, beam - 1.6, 16), 2.1, { y, z });
    b.mat('metal-painted', '#f4f4f1').extrude(plan(length, beam, 17), 0.8, { y: y + 2.1, z });
    if (!b.detail) continue;
    // Partitions of the balconies.
    for (let x = -length / 2 + 18; x < length / 2 - 7; x += 3.2) for (const s of [-1, 1]) b.box(0.15, 2.1, 1, { x: s * (beam / 2 - 0.5), y, z: z + x });
  }
}

export default {
  build(b) {
    b.mat('metal-painted', '#1f3552').extrude(plan(L - 4, BEAM - 1.5, 26), 3.4, { y: -0.6 });
    b.mat('metal-painted', '#f4f4f1').extrude(plan(L, BEAM, 28), DECK - 2.8, { y: 2.8 });
    if (b.lod === 2) {
      b.extrude(plan(L - 30, BEAM - 1, 16), 17, { y: DECK, z: 6 });
      b.mat('metal-painted', '#c4472f').box(9, 8, 13, { y: DECK + 17, z: 30, taper: 0.7 });
      return;
    }
    for (const y of [4.4, 6.6]) for (let z = -L / 2 + 34; z < L / 2 - 8; z += 2.6) for (const s of [-1, 1]) b.mat('glass-dark').box(0.1, 0.8, 1.1, { x: s * (BEAM / 2 + 0.02), y, z });
    decks(b);
    const roof = DECK + 6 * 2.9;
    // Bridge with its wings near the bow, funnel aft, mast and lifeboats.
    b.mat('glass-dark').box(BEAM + 3, 1.8, 6, { y: DECK + 11.6, z: -L / 2 + 36 });
    b.mat('metal-painted', '#f4f4f1').box(BEAM + 3.4, 0.6, 6.6, { y: DECK + 13.4, z: -L / 2 + 36 });
    b.mat('metal-painted', '#c4472f').box(9, 8, 13, { y: roof, z: 30, taper: 0.7 });
    b.mat('metal-painted', '#f4f4f1').box(7, 1, 9.6, { y: roof + 5, z: 30.4 });
    b.mat('metal-painted', '#20262c').box(5.6, 0.8, 8, { y: roof + 8, z: 30 });
    b.mat('metal-painted', '#f4f4f1').cylinder(0.4, 7, { y: roof, z: -22, segments: 8 }).box(8, 0.3, 0.6, { y: roof + 4.5, z: -22 }).sphere(1.6, { y: roof - 0.2, z: -10 });
    for (let z = -38; z <= 50; z += 13) for (const s of [-1, 1]) b.mat('metal-painted', '#e8762d').box(2.6, 2.2, 8.5, { x: s * (BEAM / 2 + 0.6), y: DECK + 0.4, z, bevel: 0.8 });
    for (const s of [-1, 1]) b.mat('iron-black').at({ x: s * (BEAM / 2 + 0.05), z: -L / 2 + 40, ry: -s * Math.PI / 2 }, () => b.sign('MAVİ RÜZGÂR', 22, 2.2, { y: 4.6, z: -0.3 }));
    b.collideBox(BEAM, DECK, L - 36);
    for (let z = -50; z <= 50; z += 25) b.light([-BEAM / 2 - 1, DECK + 3, z], { color: '#ffe2b0', intensity: 80, range: 14, when: 'night' });
  },
} satisfies LandmarkBuilder;
