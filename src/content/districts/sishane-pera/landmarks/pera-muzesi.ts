import type { LandmarkBuilder } from '@contracts';
import { block } from './parts/block.ts';

/** Pera Museum in the old Bristol Hotel (1893): a white neoclassical front hung with the banners of the exhibitions. */
export default {
  build(b) {
    block(b, { w: 19.6, d: 21.6, floors: 5, ground: 5, floor: 4, color: '#ece3cf', trim: '#f6f1e4', faces: ['front', 'left', 'right'], arched: [3], balconies: [2], bay: 2.8 });
    if (b.lod === 2) return;
    for (const [x, text, color] of [[-6.4, 'PERA', '#9c2f2a'], [6.4, 'MÜZESİ', '#1f3d57']] as const) {
      b.mat('fabric', color).box(2.2, 9, 0.08, { x, y: 7, z: -11.2 });
      b.at({ x, y: 13.6, z: -11.26, ry: Math.PI }, () => b.sign(text, 2, 0.8, { color: '#f4efe2', background: color, glow: 0.3 }));
    }
    b.at({ y: 4.1, z: -11.2, ry: Math.PI }, () => b.sign('PERA MÜZESİ', 6, 0.7, { color: '#efe6d2', background: '#2a2a2c', glow: 0.4 }));
    b.anchor('door.main', [0, 0, -12], 0);
  },
} satisfies LandmarkBuilder;
