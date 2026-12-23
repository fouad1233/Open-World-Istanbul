import type { LandmarkBuilder } from '@contracts';
import { bayCentres } from './parts/outline.ts';
import { flowerBed } from './parts/flowers.ts';

/** The round fountain in the middle of Gezi Park with its rose beds and pergolas (Henri Prost, 1943). Origin: middle of the basin, which lies on the map. -Z = towards the square. */
export default {
  build(b) {
    b.mat('marble', '#d9d4c8').lathe([[6.1, 0], [6.1, 0.42], [7.1, 0.42], [7.1, 0], [7.4, 0]].reverse() as [number, number][], { segments: 40 });
    b.mat('glass-dark', '#4d8590').cylinder(6.15, 0.26, { segments: 40 });
    b.mat('marble', '#d9d4c8').lathe([[0.9, 0], [0.6, 0.5], [0.45, 1.1], [1.9, 1.5], [2, 1.65], [0.3, 1.55], [0, 1.6]], { segments: 24 });
    b.collideCylinder(7.1, 0.42).collideCylinder(1.2, 1.6);
    b.mat('glass', '#e6f4f8').lathe([[0.16, 1.5], [0.1, 3.4], [0.02, 4.3]], { segments: 8 });
    if (b.lod < 2) {
      b.ring(12, 4.4, (c) => c.tube([[0, 0.2, 0], [0, 1.7, 0.7], [0, 1.9, 1.5], [0, 1.3, 2.4]], 0.05, { segments: 5 }));
      b.ring(8, 11.4, (c) => flowerBed(c, 6, 1.8, ['#c2273d', '#e9a7b5', '#f3ede2']), { start: Math.PI / 8 });
      for (const s of [-1, 1]) b.at({ x: s * 17, ry: s * -Math.PI / 2 }, (c) => {
        // Pergola with a bench.
        c.mat('wood-painted', '#e8e4d8');
        for (const x of [-5, -1.7, 1.7, 5]) for (const z of [-1.2, 1.2]) c.box(0.2, 2.7, 0.2, { x, z });
        for (const z of [-1.2, 1.2]) c.box(11.2, 0.2, 0.14, { y: 2.7, z });
        if (c.detail) for (const x of bayCentres(11, 24)) c.box(0.08, 0.16, 3.4, { x, y: 2.9 });
        c.mat('hedge', '#5d7f3f').box(10.6, 0.34, 2.9, { y: 3.02 });
        c.mat('wood-dark').box(9, 0.08, 0.5, { y: 0.42, z: 0.8 }).box(9, 0.45, 0.06, { y: 0.6, z: 1.08 }).mat('iron-black');
        for (const x of [-4, 0, 4]) c.box(0.08, 0.42, 0.5, { x, z: 0.8 });
        for (let i = 0; i < 4; i++) c.anchor(`sit.${(s > 0 ? 4 : 0) + i + 1}`, [-3.6 + i * 2.4, 0.5, 0.75], 0);
      });
    }
    for (const [x, z] of [[-4, -4], [4, 4]] as const) b.light([x, 0.8, z], { color: '#a8dcff', intensity: 110, range: 10, when: 'night' });
    b.anchor('photo.1', [0, 0, -13], Math.PI);
  },
} satisfies LandmarkBuilder;
