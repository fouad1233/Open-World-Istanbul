import type { LandmarkBuilder } from '@contracts';
import { wing, type WingOptions } from './parts/wing.ts';

/**
 * Rami Barracks (18th century, restored as a library): a square of two-storey wings round a garden court, gate on Rami Kışla Caddesi.
 * Origin in the middle of the court, -Z is the gate side (south-west). Size 182 x 200 m from the map parts (w13413053xx).
 */
const W = 182, D = 200, T = 17;
const BASE = { depth: T, h: 9, wall: 'limestone-pale', trim: 'limestone', roof: 'roof-tile', rise: 3.2, rows: [1.3, 5.4] } satisfies Omit<WingOptions, 'len'>;

export default {
  build(b, { lod }) {
    const front = (W - 16) / 2;
    for (const s of [-1, 1]) b.at({ x: s * (8 + front / 2), z: -(D - T) / 2 }, () => wing(b, { ...BASE, len: front }, lod));
    b.at({ z: (D - T) / 2 }, () => wing(b, { ...BASE, len: W }, lod));
    for (const s of [-1, 1]) b.at({ x: s * (W - T) / 2, ry: Math.PI / 2 }, () => wing(b, { ...BASE, len: D - 2 * T }, lod));
    // Corner pavilions, a storey higher.
    for (const x of [-1, 1]) {
      for (const z of [-1, 1]) {
        b.at({ x: x * (W - T - 2) / 2, z: z * (D - T - 2) / 2 }, () => wing(b, { ...BASE, len: 19.5, depth: 19.5, h: 11, rows: [1.3, 5.4] }, lod));
      }
    }
    // Gate: two towers and the arch between them; the passage stays open.
    b.at({ z: -(D - T) / 2 }, () => {
      for (const x of [-6, 6]) {
        b.mat('limestone').box(4, 11.5, T + 2.4, { x });
        b.mat('roof-tile').roof('pyramid', 4.8, T + 3, 2.6, { x, y: 11.5 });
        b.collideBox(4, 11.5, T + 2.4, { x });
      }
      b.mat('limestone-pale').box(8, 4, T + 2, { y: 6.6 });
      b.mat('marble').box(9, 0.5, T + 3, { y: 10.6 });
      b.mat('roof-tile').roof('hip', 9, T + 3, 3, { y: 11.1 });
      for (const z of [-(T / 2 + 1.05), T / 2 + 1.05]) {
        b.mat('marble').box(8, 0.45, 0.2, { y: 6.4, z });
        if (b.detail) b.sign('RAMİ KÜTÜPHANESİ', 6.4, 0.9, { y: 8.2, z: z + Math.sign(z) * 0.06, ry: z < 0 ? 0 : Math.PI });
      }
    });
    b.light([0, 5, -(D / 2) - 4], { color: '#ffd9a0', intensity: 220, range: 24, when: 'night' });
    b.light([0, 5, -(D / 2) + T + 4], { color: '#ffd9a0', intensity: 180, range: 22, when: 'night' });
    b.anchor('door.main', [0, 0, -(D / 2) - 2], 0).anchor('photo.1', [0, 0, -(D / 2) - 30], Math.PI);
    for (let i = 0; i < 4; i += 1) b.anchor(`sit.${i + 1}`, [-30 + i * 20, 0.45, D / 2 - T - 5], 0);
  },
} satisfies LandmarkBuilder;
