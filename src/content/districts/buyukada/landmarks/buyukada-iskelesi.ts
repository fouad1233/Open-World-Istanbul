import type { LandmarkBuilder } from '@contracts';
import { ottomanPier } from '@kit/waterfront/index.ts';

/** The 1914 ferry building of Büyükada, Ottoman revival with tile panels and a domed waiting hall. Sea at -Z. */
export default {
  build(b) {
    ottomanPier(b, { name: 'BÜYÜKADA', w: 30, d: 14, h: 6.2, core: { w: 10, h: 9.5, shape: 'octagon', roof: 'lead' }, turrets: true, color: '#efe6d0', sea: 3 });
    // Posts under the hanging lanterns of the kit.
    for (const x of [-3.84, 3.84]) for (const z of [-8.5, 8.5]) b.mat('iron-black').cylinder(0.04, 4.3, { x, z, segments: 4 });
    b.mat('iron-black').cylinder(0.1, 15, { x: 12, z: 4, segments: 5 });
    b.mat('wood-painted', '#c8102e').box(1.8, 1.2, 0.05, { x: 12.95, y: 13.6, z: 4 });
  },
} satisfies LandmarkBuilder;
