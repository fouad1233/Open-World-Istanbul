import type { LandmarkBuilder } from '@contracts';
import { BLACK, WHITE_METAL } from './parts/skins.ts';

/**
 * Railway underpass that joins the two halves of the campus: concrete head beams with a long white board on both sides. Origin: middle of the bridge;
 * -Z looks north; y = 0 is the rail head. Face after a photograph of the university; the emblem at the end of the board is left out.
 */
export default {
  build(b) {
    for (const [z, r] of [[-11.4, 0], [14.6, Math.PI]] as const) b.at({ z, ry: r }, () => {
      b.mat('concrete', '#bdbab2').box(25, 2.1, 0.5, { y: -1.35 });
      b.mat(...WHITE_METAL).box(14.5, 1.75, 0.12, { y: -1.2, z: -0.3 });
      b.mat('metal-painted', '#2c6b5a').box(25, 0.05, 0.05, { y: 1.85 });
      if (b.lod === 2) return void b.box(0.06, 1.15, 0.06, { y: 0.75 });
      for (let x = -12.4; x <= 12.4; x += b.detail ? 2.48 : 12.4) b.box(0.06, 1.15, 0.06, { x, y: 0.75 });
      if (!b.detail) return;
      b.lattice(24.8, 1.05, { pattern: 'grid', step: [0.1, 0.4], bar: 0.012, depth: 0.012, y: 0.78 });
      b.mat('metal-painted', '#1f2c55').text('GEBZE TEKNİK ÜNİVERSİTESİ', 0.82, { y: -0.72, z: -0.37, depth: 0.05 });
      for (let i = 0; i < 24; i++) b.mat(...(i % 2 ? BLACK : (['metal-painted', '#e3c341'] as const))).box(0.604, 0.2, 0.05, { x: -6.95 + i * 0.604, y: -1.2, z: -0.38 });
    });
  },
} satisfies LandmarkBuilder;
