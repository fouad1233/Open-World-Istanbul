import type { LandmarkBuilder } from '@contracts';
import { band, shell } from './parts/shell.ts';

/**
 * Arap Mosque: the Dominican church of St. Paul (about 1325) with its square bell tower, which serves as the minaret.
 * Origin in the middle of the hall, −Z looks to the north-west entrance, the tower stands at the south-east end.
 */
const W = 21;
const D = 40;
const WALL = 9.5;
const STONE = '#c2ab8c';
const TOWER = { x: 5.5, z: 23.4, w: 6.2, h: 24 };

export default {
  build(b) {
    shell(b, { w: W, d: D, h: WALL, mat: 'limestone', tint: STONE, bay: 5, rows: [{ y: 1.1, w: 1.4, h: 2.6 }, { y: 5.4, w: 1.3, h: 2.8, shape: 'pointed' }] });
    for (const y of [3.9, 4.7, 8.6]) if (b.lod < 2) band(b, W, D, y, 0.22, 0.08, 'brick');
    band(b, W, D, WALL, 0.35, 0.45, 'limestone', '#d8cbb2');
    b.at(0, WALL + 0.35, 0, () => b.mat('roof-tile-old').roof('hip', W, D, 4.2, { overhang: 0.8 }));
    // Porch with its own tiled roof before the north-west door.
    b.mat('wood-dark').box(2.6, 3.6, 0.3, { z: -D / 2 - 0.1 });
    if (b.lod < 2) {
      for (const x of [-4.5, -1.8, 1.8, 4.5]) b.mat('marble').cylinder(0.18, 3.6, { x, z: -D / 2 - 2.6, segments: 8 });
      b.at(0, 3.6, -D / 2 - 1.5, () => b.mat('roof-tile-old').roof('shed', 10, 3, 0.9, { overhang: 0.4 }));
    }
    // The square tower: banded stone, paired arched windows under a pointed lead cap.
    const { x, z, w, h } = TOWER;
    b.at(x, 0, z, () => {
      shell(b, { w, d: w, h: 17, mat: 'limestone', tint: '#b8a184', bay: 6, rows: [{ y: 11, w: 1, h: 1.9, shape: 'pointed' }] });
      if (b.lod < 2) for (const y of [5, 9.8, 14]) band(b, w, w, y, 0.3, 0.12, 'brick');
      band(b, w, w, 17, 0.4, 0.4, 'marble');
      b.at(0, 17.4, 0, () => shell(b, { w: w - 0.5, d: w - 0.5, h: h - 17.4, mat: 'limestone', tint: '#c9b598', bay: 2.6, rows: [{ y: 1.2, w: 1.1, h: 3.6, shape: 'round' }] }));
      band(b, w - 0.5, w - 0.5, h, 0.5, 0.5, 'marble');
      b.at(0, h + 0.5, 0, () => b.mat('lead').roof('pyramid', w, w, 6.5, { overhang: 0.2 }));
      b.mat('metal-painted', '#c8a23c').cylinder(0.09, 1.6, { y: h + 6.8, segments: 6 }).sphere(0.28, { y: h + 7.5 });
      b.collideBox(w, h, w);
    });
    b.collideBox(W, WALL, D);
    b.light([x, h - 3, z - 4.5], { color: '#ffd9a0', intensity: 120, range: 16, when: 'night' });
    b.anchor('photo.1', [-8, 0, -D / 2 - 9], Math.PI);
  },
} satisfies LandmarkBuilder;
