import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { band, shell } from './parts/shell.ts';

/**
 * Imperial Ottoman Bank on Bankalar Caddesi (Alexandre Vallaury, 1892): neoclassical to the street, wide Ottoman eaves to the Golden Horn.
 * Origin in the middle of the plan at the lower, southern ground; −Z looks to Bankalar Caddesi, which lies `STREET` metres higher.
 */
const W = 28;
const D = 27.6;
const STREET = 3.6;
const LIME = '#d9d0bc';

function front(b: ModelBuilderApi): void {
  const z = -D / 2;
  // Giant pilasters over the two main floors.
  for (let x = -W / 2 + 0.5; x <= W / 2; x += (W - 1) / 7) {
    b.mat('limestone', '#e4ddcb').box(0.7, 9.4, 0.35, { x, y: STREET + 5.3, z: z - 0.17, bevel: 0.04 });
    b.mat('marble', '#efe9da').box(1, 0.45, 0.55, { x, y: STREET + 14.7, z: z - 0.22, bevel: 0.05 });
  }
  if (!b.detail) return;
  // Hoods over the tall windows of the first floor.
  for (let i = 0; i < 7; i++) {
    const x = -W / 2 + (i + 0.5) * (W / 7);
    b.mat('marble', '#e8e1d1').box(2.3, 0.22, 0.45, { x, y: STREET + 9.55, z: z - 0.2, bevel: 0.05 });
    b.mat('iron-black').box(1.7, 0.9, 0.08, { x, y: STREET + 5.9, z: z - 0.03 });
  }
  // The great door: stone frame, double leaf, steps and two lamps.
  b.mat('limestone', '#c4baa5').box(4.8, 5.2, 0.5, { y: STREET, z: z - 0.2, bevel: 0.08 });
  b.mat('wood-dark').box(3, 4.1, 0.2, { y: STREET + 0.3, z: z - 0.5 });
  b.mat('iron-black').box(0.12, 4.1, 0.08, { y: STREET + 0.3, z: z - 0.62 });
  b.mat('marble', '#efe9da').box(5.4, 0.4, 0.9, { y: STREET + 5.2, z: z - 0.4, bevel: 0.08 });
  b.mat('limestone', '#b9ae99').box(5.6, 0.3, 1.4, { y: STREET, z: z - 0.6 });
  for (const s of [-1, 1]) {
    b.mat('iron-black').box(0.3, 0.55, 0.3, { x: s * 2.9, y: STREET + 3, z: z - 0.12 });
    b.light([s * 2.9, STREET + 3.2, z - 0.9], { color: '#ffd9a0', intensity: 40, range: 9, when: 'night' });
  }
  b.mat('marble', '#efe9da').box(9, 0.9, 0.15, { y: STREET + 14.9, z: z - 0.5 });
  b.mat('iron-black').sign('BANK-I OSMANÎ-İ ŞAHANE', 8.4, 0.55, { y: STREET + 15.35, z: z - 0.62 });
}

export default {
  build(b) {
    // Rusticated base: a wall toward the Golden Horn, hidden by the ground at the street.
    b.mat('limestone', '#a89e8a').box(W + 0.4, STREET, D + 0.4);
    b.at(0, STREET, 0, () => shell(b, {
      w: W, d: D, h: 15.2, mat: 'limestone', tint: LIME, bay: 4,
      rows: [
        { y: 0.9, w: 1.8, h: 3.2, shape: 'round' },
        { y: 6, w: 1.6, h: 3.3 },
        { y: 11, w: 1.4, h: 2.6, shape: 'round' },
      ],
    }));
    band(b, W, D, STREET + 4.9, 0.4, 0.35, 'marble', '#e8e1d1');
    band(b, W, D, STREET + 10.2, 0.25, 0.2, 'marble', '#e8e1d1');
    band(b, W, D, STREET + 15.2, 0.6, 0.8, 'marble', '#e8e1d1');
    b.mat('concrete', '#b8b2a4').box(W, 0.62, D, { y: STREET + 15.18 });
    // Attic storey behind a balustrade.
    b.at(0, STREET + 15.8, 0.8, () => shell(b, { w: W - 3, d: D - 4, h: 3, mat: 'plaster', tint: '#cfc3ab', bay: 3.5, rows: [{ y: 0.8, w: 1.2, h: 1.5 }] }));
    b.at(0, STREET + 18.8, 0.8, () => b.mat('roof-tile-marseille').roof('hip', W - 3, D - 4, 2.4, { overhang: 0.9 }));
    front(b);
    if (b.lod < 2) {
      for (let x = -W / 2; x <= W / 2; x += 1.4) b.mat('marble', '#e8e1d1').box(0.3, 0.9, 0.3, { x, y: STREET + 15.8, z: -D / 2 - 0.3 });
      b.mat('marble', '#e8e1d1').box(W + 0.6, 0.2, 0.5, { y: STREET + 16.7, z: -D / 2 - 0.3 });
      // South face: deep timber eaves on brackets, as on an Ottoman mansion.
      b.mat('wood-dark').box(W + 2, 0.25, 2, { y: STREET + 15.4, z: D / 2 + 1 });
      for (let x = -W / 2 + 1; x < W / 2; x += 2) b.box(0.18, 1, 1.4, { x, y: STREET + 14.4, z: D / 2 + 0.7, taper: [1, 0.3] });
    }
    b.collideBox(W + 0.4, STREET + 15.8, D + 0.4);
    b.anchor('photo.1', [6, STREET, -D / 2 - 12], Math.PI);
  },
} satisfies LandmarkBuilder;
