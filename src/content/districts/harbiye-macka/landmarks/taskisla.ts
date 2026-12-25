import type { LandmarkBuilder } from '@contracts';
import { MASONRY, palaceBlock, type PalaceStorey } from '@kit/palace/index.ts';

/**
 * Taşkışla, the 1850s barracks that is now the ITU school of architecture: cream stone round a garden court
 * with a taller pavilion on each corner. Origin in the middle, −Z is the entrance front on Taşkışla Caddesi.
 * Size from the footprints of the map: 133 x 98 m.
 */
const WING: readonly PalaceStorey[] = [
  { h: 5.2, sill: 1.2, window: { kind: 'arched', w: 1.5, h: 2.8 }, rustic: true, course: 0.4 },
  { h: 5.4, sill: 0.9, window: { kind: 'arched', w: 1.5, h: 3.2 }, course: 0.35 },
  { h: 4.4, sill: 0.8, window: { kind: 'plain', w: 1.4, h: 2.3 }, course: 0.7 },
];
const TOWER: readonly PalaceStorey[] = [...WING, { h: 4.6, sill: 0.8, window: { kind: 'arched', w: 1.2, h: 2.6 }, course: 0.7 }];
const stone = { ...MASONRY.dolmabahce, wall: { mat: 'plaster', tint: '#d9c392' }, joinery: '#4d4034' };

export default {
  build(b) {
    const W = 130, D = 96, T = 28, DEEP = 18;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      b.at((sx * (W - T)) / 2, 0, (sz * (D - T)) / 2, () => {
        palaceBlock(b, { w: T, d: T, storeys: TOWER, stone, front: { bays: 4, plain: sz > 0 }, back: { bays: 4, plain: sz < 0 }, left: { bays: 4, plain: sx < 0 }, right: { bays: 4, plain: sx > 0 }, crown: 'balustrade' });
        b.at(0, 19.6, 0, () => b.mat('lead').roof('hip', T - 3, T - 3, 3.6, { overhang: 0 }));
      });
    }
    // Wings between the pavilions, set back from their faces; towards the court the windows are plain.
    const wing = (x: number, z: number, ry: number, length: number, bays: number): void => {
      b.at({ x, z, ry }, () => {
        palaceBlock(b, { w: length, d: DEEP, storeys: WING, stone, front: { bays }, back: false, left: false, right: false, crown: 'plain' });
        // The court side is a quiet wall with plain windows.
        b.mat('plaster', '#d9c392').box(length, 15, 0.4, { z: DEEP / 2 - 0.2 });
        if (b.lod < 2) b.at({ z: DEEP / 2, ry: Math.PI }, () => {
          for (let f = 0; f < 3; f++) for (let i = 0; i < bays; i++) b.window(1.4, 2.4, { x: -length / 2 + ((i + 0.5) * length) / bays, y: 1.2 + f * 5, z: -0.02 });
        });
        b.at(0, 15, 0, () => b.mat('roof-tile-marseille').roof('hip', length + 4, DEEP - 0.6, 3.4, { overhang: 0.3 }));
      });
    };
    wing(0, -(D - DEEP) / 2 + 2.5, 0, W - 2 * T, 15);
    wing(0, (D - DEEP) / 2 - 2.5, Math.PI, W - 2 * T, 15);
    wing(-(W - DEEP) / 2 + 2.5, 0, Math.PI / 2, D - 2 * T, 8);
    wing((W - DEEP) / 2 - 2.5, 0, -Math.PI / 2, D - 2 * T, 8);
    // Entrance: a porch of four columns with the school's name.
    const front = -D / 2 + 2.5;
    for (const x of [-4.5, -1.6, 1.6, 4.5]) b.mat('marble').cylinder(0.4, 5, { top: 0.34, segments: 10, x, z: front - 2.4 });
    b.mat('limestone-pale').box(11, 0.9, 3.2, { y: 5, z: front - 1.5 });
    b.sign('TAŞKIŞLA', 6, 0.7, { y: 5.1, z: front - 3.15, background: '#d9c9a8', color: '#4a3424' });
    b.mat('wood-painted', '#4a3020').box(3, 4.2, 0.2, { z: front - 0.1 });
    for (const x of [-8, 8]) b.light([x, 4, front - 4], { color: '#ffd9a0', intensity: 110, range: 16, when: 'night' });
    b.anchor('door.main', [0, 0, front - 3.5]).anchor('photo.1', [0, 0, -D / 2 - 22], Math.PI);
  },
} satisfies LandmarkBuilder;
