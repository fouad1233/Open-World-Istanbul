import type { LandmarkBuilder } from '@contracts';
import { block } from './parts/block.ts';

/** The Sixth Municipality (1883), today the town hall of Beyoğlu: a low neoclassical palace with a pediment, a clock and the flag. */
export default {
  build(b) {
    const top = block(b, { w: 32, d: 15.6, floors: 3, ground: 5, floor: 4.4, color: '#e6d3ab', trim: '#f4eee0', arched: [1], bay: 2.9 });
    const z = -8.1;
    b.mat('limestone', '#f4eee0');
    for (const x of [-5, -1.7, 1.7, 5]) b.cylinder(0.32, 9, { x, y: 5, z: z - 0.35, segments: 10 });
    b.box(11.4, 0.6, 1, { y: top - 1.2, z: z - 0.2 });
    b.extrude([[-5.7, 0], [5.7, 0], [0, -2.6]], 0.6, { y: 0, x: 0 });
    b.at({ y: top - 0.6, z: z - 0.1, rx: -Math.PI / 2 }, () => b.extrude([[-5.7, 0], [5.7, 0], [0, 2.6]], 0.5));
    b.at({ y: top + 0.35, z: z - 0.62, rx: Math.PI / 2 }, () => b.mat('marble', '#fbfaf5').cylinder(0.7, 0.1, { y: -0.05, segments: 20 }));
    b.mat('iron-black').cylinder(0.08, 5.6, { y: top - 1.1, z: z + 1, segments: 6 });
    b.mat('fabric', '#c8102e').box(2.4, 1.5, 0.05, { x: 1.25, y: top + 2.9, z: z + 1 });
    if (b.lod === 2) return;
    b.mat('iron-black').box(0.07, 0.5, 0.05, { y: top + 0.35, z: z - 0.7 }).box(0.36, 0.07, 0.05, { x: 0.15, y: top + 0.35, z: z - 0.7 });
    b.at({ y: 4.1, z: z - 0.3, ry: Math.PI }, () => b.sign('BEYOĞLU BELEDİYESİ', 8, 0.6, { color: '#2b2a27', background: '#efe7d3' }));
    b.anchor('door.main', [0, 0, -9.5], 0);
  },
} satisfies LandmarkBuilder;
