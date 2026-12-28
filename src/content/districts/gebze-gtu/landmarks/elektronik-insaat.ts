import type { LandmarkBuilder } from '@contracts';
import { body, rect } from './parts/body.ts';
import { bays, fields, glaze, over, plain, punched, type Dress } from './parts/dress.ts';
import { columns, doorway } from './parts/entrance.ts';
import { hut, plant, solar } from './parts/roof.ts';
import { WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Electronics and Civil Engineering with the Institute of Transport: a white box with a row of square windows over three floors of dark glass that
 * stand back behind slender white fins; two courtyards. Origin: middle of the footprint; -Z looks east. Plan: OpenStreetMap; faces after the
 * official campus map and the background of the drone survey (no close photograph found).
 */
const HIGH = 10.5;
const white = plain(WHITE);
const glass: Dress = over(
  bays({ wall: WHITE, every: 2.33, pier: 0.28, piers: WHITE, from: 0.5, to: HIGH, deep: 1.3, slab: 0.5, slabs: ['metal-painted', '#3a4147'], glazing: { grid: [2, 2], tint: '#27323a' } }),
  (f) => {
    const n = Math.round(f.w / 3.5), step = f.w / n;
    if (f.b.lod === 2) return glaze(f, 0.6, HIGH + 1.5, f.w - 0.6, HIGH + 2.5, 0);
    for (let i = 0; i < n; i++) {
      const u = step * (i + 0.5);
      f.skin(WHITE_METAL).frame(u - 0.75, HIGH + 1, u + 0.75, HIGH + 2.5, 0.1, 0.05);
      glaze(f, u - 0.75, HIGH + 1, u + 0.75, HIGH + 2.5, -0.04, { grid: [2, 1] });
    }
  },
);
const pier: Dress = over(white, (f) => glaze(f, f.w / 2 - 0.5, 1.2, f.w / 2 + 0.5, HIGH - 0.6, -0.05, { grid: [1, 8] }));
const entry: Dress = over(
  bays({ wall: WHITE, every: 4, pier: 0, from: 0.15, to: HIGH, deep: 3.2, slab: 0.4, slabs: ['metal-painted', '#3a4147'], glazing: { grid: [3, 3] } }),
  (f) => {
    columns(f, [0.5, f.w / 2 - 2.6, f.w / 2 + 2.6, f.w - 0.5], HIGH, { d: -0.4, size: 0.6, skin: WHITE });
    doorway(f, { w: 5, h: 2.9, d: -3.05, name: 'ELEKTRONİK MÜHENDİSLİĞİ   İNŞAAT MÜHENDİSLİĞİ', letters: [0.5, HIGH + 1.4, 0.04], main: true });
  },
);

export default {
  build(b) {
    const plan = rect(0, 0, 84.4, 50.4), back: Dress = punched({ wall: WHITE, size: [2.4, 1.7], sill: 1, every: 4.2, margin: 3, glazing: { grid: [2, 1] } });
    const roof = body(b, {
      plan, courts: [rect(-18, 0, 17, 20), rect(18, 0, 17, 20)], storeys: [3.6, 3.45, 3.45, 3.4], parapet: 1, wall: white, coping: WHITE,
      sides: { front: fields([5, pier], [0, glass], [13, entry], [0, glass], [5, pier]), left: fields([5, pier], [0, glass], [5, pier]), right: fields([5, pier], [0, glass], [5, pier]), back },
      court: punched({ wall: WHITE, size: [1.5, 1.8], sill: 0.9, every: 2.4, glazing: { grid: [1, 1] } }),
    });
    for (const x of [-34, 0, 34]) for (const z of [-13, 5]) solar(b, x ? 11 : 15, 16, { x, y: roof, z });
    for (const z of [-18, 18]) for (const x of [-18, 18]) solar(b, 17, 9, { x, y: roof, z });
    hut(b, 6, 2.6, 5, { x: 0, z: 19, y: roof });
    plant(b, { x: 30, z: 19, y: roof }, 8, 1);
    plant(b, { x: -34, z: 19, y: roof }, 8, 1);
  },
} satisfies LandmarkBuilder;
