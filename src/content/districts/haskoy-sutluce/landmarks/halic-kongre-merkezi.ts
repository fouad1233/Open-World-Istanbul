import type { LandmarkBuilder } from '@contracts';
import { wing } from './parts/wing.ts';

/**
 * Haliç Congress Centre, the Sütlüce slaughterhouse of 1923 rebuilt: a long front range on the water, gabled brick halls behind it and the water tower.
 * Origin in the middle of the plot, -Z looks south-west over the Golden Horn. 149 x 84 m from the map (w506605290, r2017923).
 */
export default {
  build(b, { lod }) {
    const brick = { wall: 'brick', trim: 'limestone-pale', roof: 'roof-tile-marseille' };
    // Two pieces and a floor over the lane between them; the east end stops where İmrahor Caddesi turns in.
    for (const [x, len] of [[-46, 54], [19.5, 65]] as const) b.at({ x, z: -33 }, () => wing(b, { ...brick, len, depth: 15, h: 10, rise: 3.6, rows: [1.2, 5.8], bay: 4.6, win: [2, 3] }, lod));
    b.at({ x: -16, y: 4.8, z: -33 }, () => wing(b, { ...brick, len: 6, depth: 15, h: 5.2, rise: 3.6, rows: [1], bay: 4.6, win: [2, 3] }, lod));
    for (let i = 0; i < 5; i += 1) {
      b.at({ x: [-60, -31, 0, 29, 58][i]!, z: -3, ry: Math.PI / 2 }, () => wing(b, { ...brick, len: 44, depth: 22, h: 9, rise: 5, kind: 'gable', rows: [2], bay: 5.5, win: [2.4, 4.2] }, lod));
    }
    // Middle pavilion with the entrance.
    b.at({ z: -34 }, () => wing(b, { ...brick, len: 24, depth: 19, h: 13, rise: 4.5, rows: [6.6, 9.8], bay: 3.8, win: [1.6, 2.2] }, lod));
    b.mat('glass-lit').box(7, 4.6, 0.3, { y: 0.2, z: -43.7 });
    if (b.detail) b.sign('HALİÇ KONGRE MERKEZİ', 15, 1.2, { y: 5.4, z: -43.75 });
    // Water tower.
    b.at(62, 0, 36, () => {
      b.mat('brick-old').cylinder(3.2, 20, { segments: 12 });
      b.mat('limestone-pale').cylinder(4.4, 4.4, { y: 20, segments: 12 });
      b.mat('lead').dome(4.6, { y: 24.4, rise: 2.6 });
      b.collideCylinder(3.2, 24);
    });
    b.light([-40, 4, -46], { color: '#ffc37a', intensity: 260, range: 30, when: 'night' });
    b.light([40, 4, -46], { color: '#ffc37a', intensity: 260, range: 30, when: 'night' });
    b.anchor('door.main', [0, 0, -45], 0).anchor('photo.1', [0, 0, -75], Math.PI);
  },
} satisfies LandmarkBuilder;
