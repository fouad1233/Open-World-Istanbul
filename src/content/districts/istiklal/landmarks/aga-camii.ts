import type { LandmarkBuilder } from '@contracts';
import { ablutionFountain, neighbourhoodMosque } from '@kit/ottoman/index.ts';

/**
 * Hüseyin Ağa Camii, founded 1597 by the head of the Galatasaray pages, the only mosque on İstiklal: small, of cut stone, one minaret, a walled court.
 * Origin: middle of the map footprint; -Z is the entrance side (north-west), +Z looks to Mecca and to the avenue.
 */
export default {
  build(b) {
    neighbourhoodMosque(b, { width: 14, depth: 17, seed: 1597, style: 'old' });
    if (b.lod === 2) return;
    // Court wall with grilled windows towards the avenue.
    b.at({ z: 11.2, ry: Math.PI }, () => {
      b.mat('limestone').box(18, 3.1, 0.5, { skip: 'b' }).mat('marble').box(18.2, 0.2, 0.75, { y: 3.1 }).collideBox(18, 3.3, 0.5);
      for (let i = 0; i < 5; i++) {
        const x = -7.2 + i * 3.6;
        b.mat('black').box(1.3, 1.5, 0.02, { x, y: 1.05, z: -0.26 }).mat('marble').box(1.6, 0.15, 0.2, { x, y: 0.9, z: -0.3 }).box(1.6, 0.15, 0.2, { x, y: 2.55, z: -0.3 });
        if (b.detail) b.mat('iron-black').at(x, 1.05, -0.3, () => b.lattice(1.3, 1.5, { pattern: 'grid', step: 0.22 }));
      }
      b.sign('HÜSEYİN AĞA CAMİİ 1597', 2.8, 0.4, { y: 2.68, z: -0.42, background: '#1d4a3a', color: '#f2e2b0', font: 'serif' });
    });
    if (b.detail) b.at(10.5, 0, -3, () => ablutionFountain(b, { r: 1.5 }));
  },
} satisfies LandmarkBuilder;
