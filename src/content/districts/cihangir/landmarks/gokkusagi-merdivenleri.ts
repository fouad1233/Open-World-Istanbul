import type { LandmarkBuilder } from '@contracts';

/**
 * The painted steps of Cihangir with a little viewing landing at the top. Origin: middle of the flight; the bottom step looks to −Z.
 * The colours repeat every seven steps, as the neighbours painted them in 2013.
 */
const COLORS = ['#d8403c', '#ee8a2e', '#f2cc33', '#53a548', '#2f8fce', '#4a55a8', '#8d4fa3'];
const N = 28, RISE = 0.17, TREAD = 0.42, W = 5, LEN = N * TREAD, TOP = N * RISE, DECK = 3;

export default {
  build(b) {
    const z0 = -(LEN + DECK) / 2;
    for (let i = 0; i < N; i++) {
      const h = (i + 1) * RISE, z = z0 + i * TREAD + TREAD / 2;
      b.mat('concrete').box(W, h - 0.05, TREAD, { z });
      b.mat('plaster', COLORS[i % COLORS.length]!).box(W, 0.05, TREAD + 0.02, { y: h - 0.05, z });
      b.mat('plaster', COLORS[i % COLORS.length]!).box(W, RISE, 0.02, { y: h - RISE, z: z - TREAD / 2 - 0.01 });
    }
    const deckZ = z0 + LEN + DECK / 2;
    b.mat('concrete').box(W + 0.6, TOP, DECK, { z: deckZ });
    b.solid((s) => { s.mat('concrete').stairs(W, RISE, TREAD, N, { z: z0 }); });
    b.collideBox(W + 0.6, TOP, DECK, { z: deckZ });
    for (const s of [-1, 1]) {
      const x = s * (W / 2 + 0.2);
      b.mat('plaster', s < 0 ? '#e7d2b0' : '#c97b63').extrude([[z0, 0], [z0 + LEN, 0], [z0 + LEN, TOP + 0.35], [z0, 0.45]], 0.35, { x, ry: -Math.PI / 2 });
      b.collideBox(0.35, TOP * 0.6, LEN * 0.6, { x, z: z0 + LEN * 0.7 });
      if (b.lod < 2) {
        b.mat('iron-black').cable([x, 1.35, z0], [x, TOP + 1.25, z0 + LEN], 0, 0.04);
        for (let i = 0; i <= 4; i++) b.box(0.07, 0.95, 0.07, { x, y: 0.4 + (TOP * i) / 4, z: z0 + (LEN * i) / 4 });
      }
    }
    b.mat('iron-black').box(W + 0.6, 0.08, 0.08, { y: TOP + 1, z: deckZ + DECK / 2 });
    if (b.detail) {
      for (let x = -2.6; x <= 2.6; x += 0.52) b.box(0.05, 1, 0.05, { x, y: TOP, z: deckZ + DECK / 2 });
      for (let i = 0; i < 6; i++) {
        const x = (i % 2 ? 1 : -1) * (W / 2 - 0.3), z = z0 + 1 + i * 1.7, y = Math.ceil((z - z0) / TREAD) * RISE;
        b.mat('plaster', '#b5603a').cylinder(0.17, 0.3, { x, y, z, top: 0.23, segments: 8 });
        b.mat('plaster', '#4f7a3c').sphere(0.27, { x, y: y + 0.18, z });
      }
    }
    b.anchor('sit.1', [1.2, RISE * 9, z0 + TREAD * 8.5], 0).anchor('sit.2', [-1.4, RISE * 15, z0 + TREAD * 14.5], 0).anchor('photo.1', [0, 0, z0 - 6], Math.PI);
  },
} satisfies LandmarkBuilder;
