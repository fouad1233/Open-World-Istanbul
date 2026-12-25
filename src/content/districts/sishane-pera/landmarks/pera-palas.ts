import type { LandmarkBuilder } from '@contracts';
import { block } from './parts/block.ts';

/** Pera Palas (Alexandre Vallaury, 1892): six storeys of pale stone, balconies, the little domes over the lift hall. Front to Meşrutiyet Caddesi (-Z). */
export default {
  build(b) {
    const top = block(b, { w: 42, d: 24, floors: 6, ground: 5.4, floor: 4, color: '#e7d8bb', trim: '#f3ebd8', arched: [1, 5], balconies: [2, 4] });
    for (let i = 0; i < 3; i++) for (const z of [-4, 4]) {
      b.mat('plaster', '#e7d8bb').cylinder(2.3, 1.4, { x: (i - 1) * 6, y: top - 1, z, segments: 12 });
      b.mat('lead').dome(2.2, { x: (i - 1) * 6, y: top + 0.4, z, segments: 12 });
    }
    // Entrance canopy of iron and glass, and the name in gold.
    b.mat('iron-black').box(9, 0.2, 3, { y: 4.2, z: -13.4 });
    b.mat('glass', '#b9c9c4').box(8.6, 0.06, 2.8, { y: 4.42, z: -13.4 });
    if (b.lod < 2) b.at({ y: 4.9, z: -14.95, ry: Math.PI }, () => b.sign('PERA PALAS', 7, 1.1, { color: '#f0d183', background: '#3a1f1c', glow: 0.6 }));
    if (b.lod === 0) for (const x of [-3.6, 3.6]) b.light([x, 3.6, -13.2], { color: '#ffcf8a', intensity: 60, range: 12, when: 'night' });
    b.anchor('door.main', [0, 0, -14], 0).anchor('photo.1', [-8, 0, -20], Math.PI);
  },
} satisfies LandmarkBuilder;
