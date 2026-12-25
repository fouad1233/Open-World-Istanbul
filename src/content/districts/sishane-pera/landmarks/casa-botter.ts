import type { LandmarkBuilder } from '@contracts';
import { block } from './parts/block.ts';

/** Casa Botter (Raimondo D'Aronco, 1901): a narrow art nouveau front of carved stone, rose garlands, curling iron and a great round arch on top. */
export default {
  build(b) {
    const top = block(b, { w: 13, d: 30, floors: 6, ground: 5, floor: 3.9, color: '#d8d0bc', trim: '#e9e3d3', faces: ['front', 'back'], arched: [4], balconies: [1, 3], bay: 2.9 });
    const z = -15.2;
    // The arch that crowns the front.
    b.mat('limestone', '#e9e3d3');
    b.at({ y: top - 1.2, z: z + 0.3, rx: Math.PI / 2 }, () => b.cylinder(4, 0.5, { y: -0.25, segments: 28 }));
    b.at({ y: top - 1.2, z: z - 0.02, rx: Math.PI / 2 }, () => b.mat('glass-dark').cylinder(2.9, 0.1, { y: -0.05, segments: 28 }));
    if (b.lod === 2) return;
    b.mat('limestone', '#cdbf9f');
    for (const x of [-5.9, -2.1, 2.1, 5.9]) {
      // Stems running up the front, with a knot of roses at every storey.
      b.box(0.28, top - 7, 0.22, { x, y: 4.6, z });
      if (b.detail) for (let f = 1; f < 6; f++) for (const [dx, dy, r] of [[0, 0, 0.3], [-0.3, -0.25, 0.18], [0.3, -0.25, 0.18]] as const) b.sphere(r, { x: x + dx, y: 4.9 + f * 3.9 + dy - 1.2, z: z - 0.1, segments: 6 });
    }
    if (b.detail) {
      b.mat('iron-black');
      for (const y of [5.5, 13.3]) for (let x = -5.4; x <= 5.4; x += 1.2) b.at({ x, y, z: z - 0.68, rx: Math.PI / 2 }, () => b.torus(0.42, 0.035, { segments: 12 }));
    }
    b.at({ y: 4.1, z: z - 0.12, ry: Math.PI }, () => b.sign('CASA BOTTER', 5.4, 0.7, { color: '#f1d892', background: '#24302b', glow: 0.4 }));
    b.anchor('door.main', [0, 0, -16], 0);
  },
} satisfies LandmarkBuilder;
