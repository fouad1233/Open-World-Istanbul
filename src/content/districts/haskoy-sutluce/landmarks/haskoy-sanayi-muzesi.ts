import type { LandmarkBuilder } from '@contracts';
import { wing } from './parts/wing.ts';

/**
 * Rahmi Koç Museum, the Lengerhane: the stone anchor foundry under rows of small lead domes, with its brick chimney and an anchor at the door.
 * Origin in the middle of the footprint (w988346544, 53 x 66 m), -Z looks south-west to the water.
 */
export default {
  build(b, { lod }) {
    for (const x of [-13.2, 13.2]) {
      b.at({ x, z: 0, ry: Math.PI / 2 }, () => wing(b, { len: 62, depth: 25, h: 8.5, wall: 'limestone', trim: 'brick-old', roof: 'lead', rise: 0.6, rows: [2.2], bay: 5, win: [1.8, 3.4] }, lod));
      for (let i = 0; i < 5; i += 1) {
        const z = -24 + i * 12;
        if (lod < 2) b.mat('brick-old').cylinder(4.2, 1.2, { x, y: 9.2, z, segments: 10 });
        b.mat('lead').dome(4.4, { x, y: lod < 2 ? 10.4 : 9.2, z, rise: 2.6 });
      }
    }
    b.at(22, 0, 27, () => {
      b.mat('brick').cylinder(1.7, 18, { top: 1.2, segments: 10 });
      b.mat('limestone').cylinder(1.45, 0.9, { y: 18, segments: 10 });
    });
    b.mat('limestone-pale').box(9, 9.6, 1.4, { z: -31.4 });
    b.mat('wood-dark').box(3.4, 4.6, 0.3, { z: -32.15 });
    if (b.detail) {
      b.sign('SANAYİ MÜZESİ', 7, 0.9, { y: 6.4, z: -32.15 });
      // Anchors cast here, on show beside the door.
      for (const x of [-9, 9]) {
        b.at(x, 0, -35, () => {
          b.mat('iron-black').box(2.2, 0.3, 1);
          b.box(0.28, 3, 0.28, { y: 0.3 });
          b.box(1.8, 0.2, 0.2, { y: 2.7 });
          b.box(2.4, 0.34, 0.34, { y: 0.5 });
          for (const s of [-1.1, 1.1]) b.box(0.34, 0.9, 0.34, { x: s, y: 0.5 });
        });
      }
    }
    b.light([0, 4, -36], { color: '#ffd9a0', intensity: 140, range: 18, when: 'night' });
    b.anchor('door.main', [0, 0, -33], 0).anchor('photo.1', [0, 0, -52], Math.PI);
  },
} satisfies LandmarkBuilder;
