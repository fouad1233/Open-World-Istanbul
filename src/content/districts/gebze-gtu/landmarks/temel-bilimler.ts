import type { LandmarkBuilder } from '@contracts';
import { body, rect } from './parts/body.ts';
import { bays, fields, glaze, over, plain, punched, type Dress } from './parts/dress.ts';
import { columns, doorway, hedge } from './parts/entrance.ts';
import type { Skin } from './parts/front.ts';
import { hut, plant, solar } from './parts/roof.ts';
import { BRICK, SLAB, WHITE_METAL } from './parts/skins.ts';

/**
 * Faculty of Basic Sciences: orange-brown brick with large glass in white lines, a deep porch in the middle of the long fronts, a courtyard.
 * Origin: middle of the footprint; -Z looks east. Plan: OpenStreetMap; faces after the drone survey of Sefercik et al. (2021).
 */
const LINE: Skin = ['stucco-white', '#dddcd6'];
const brick = plain(BRICK);
const glass: Dress = bays({ wall: BRICK, every: 4.7, pier: 0.32, piers: LINE, margin: 0.9, from: 1.2, to: 10.6, slab: 0.32, slabs: LINE, deep: 0.45, border: [0.22, LINE], glazing: { grid: [3, 3], tint: '#2b363c' } });
/** Corner pier with one narrow window in a white line. */
const pier: Dress = over(brick, (f) => {
  for (const [y0, y1] of [[1.4, 4.4], [5, 7.6], [8.2, 10.4]] as const) {
    if (f.b.lod < 2) f.skin(LINE).frame(f.w / 2 - 0.45, y0, f.w / 2 + 0.45, y1, 0.16, 0.05);
    glaze(f, f.w / 2 - 0.45, y0, f.w / 2 + 0.45, y1, -0.05, { grid: [1, 2] });
  }
});
const porch = (main: boolean): Dress => over(
  bays({ wall: BRICK, every: 6.8, pier: 0, margin: 1.4, from: 0.45, to: 7.4, deep: 3, slab: 0.3, slabs: ['metal-painted', '#2a2f33'], glazing: { grid: [5, 3] } }),
  (f) => {
    const [a, c] = [f.w / 2 - 6.4, f.w / 2 + 6.4];
    f.skin(LINE).frame(a, 8.4, c, 11, 0.4, 0.3);
    glaze(f, a, 8.4, c, 11, -0.08, { grid: [9, 2], frame: ['metal-painted', '#22272b'] });
    if (f.b.lod < 2) for (const k of [-2.1, 2.1]) f.skin(LINE).block(f.w / 2 + k - 0.2, 8.4, f.w / 2 + k + 0.2, 11, 0.25, 0.05, false);
    columns(f, [f.w / 2 - 3.4, f.w / 2 + 3.4], 7.4, { d: -0.6, size: 0.7, skin: LINE });
    doorway(f, { w: 6, h: 2.9, d: -2.85, steps: 3, name: main ? 'TEMEL BİLİMLER FAKÜLTESİ' : undefined, letters: [0.42, 7.55, 0.05], ink: WHITE_METAL, main });
  },
);

export default {
  build(b) {
    const long = (main: boolean): Dress => fields([5.2, pier], [0, glass], [23, porch(main)], [0, glass], [5.2, pier]), end: Dress = fields([5.2, pier], [0, glass], [5.2, pier]);
    const roof = body(b, {
      plan: rect(0, 0, 81, 58), courts: [rect(0.4, 0.5, 20.5, 29)], raised: 0.45, storeys: [3.7, 3.6, 3.6], parapet: 1.1, wall: brick, coping: ['concrete', '#cfcdc6'],
      sides: { front: long(true), back: long(false), left: end, right: end },
      court: punched({ wall: SLAB, size: [2.2, 1.8], sill: 0.9, every: 3.6, glazing: { grid: [2, 1] } }),
    });
    // The two entrance blocks stand out of the long fronts and a little over the roof.
    for (const s of [-1, 1]) b.mat(...BRICK).box(23, 0.9, 5, { y: roof + 0.4, z: s * 26.6, skip: 'b' });
    for (const [x, z, w, d] of [[-27, -17, 20, 14], [27, -17, 20, 14], [-27, 17, 20, 14], [27, 17, 20, 14], [-27, 0, 12, 12], [27, 0, 12, 12]] as const) solar(b, w, d, { x, y: roof, z });
    hut(b, 8, 2.2, 5, { x: 0, z: -19.5, y: roof });
    hut(b, 6, 2.6, 5, { x: 0, z: 20, y: roof });
    plant(b, { x: 15, z: -8, y: roof }, 8, 1);
    plant(b, { x: -17, z: 6, y: roof }, 8, 1);
    for (const [x, w] of [[-22, 26], [22, 26]] as const) hedge(b, w, 1.1, { x, z: -36 });
  },
} satisfies LandmarkBuilder;
