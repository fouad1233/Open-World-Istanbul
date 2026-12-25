import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { dice, glassArcadeRoof, onSite, pilaster, shopfront, stringCourse, wallsOn, type Opening, type WindowOptions } from '@kit/houses/index.ts';
import { attic, palazzo } from './parts/palazzo.ts';

const CREAM = '#e3d3ae', STONE = '#f0e6cf', GREEN = '#2c4a3e';
/** Arcade: from the back of the front house to the street gate at the far end, half its width, height of the walls. */
const Z0 = 6, Z1 = 44.6, HALF = 1.5, WALL = 7.4, BAYS = 10;
const NAMES = ['GRAVÜR', 'LÜLETAŞI', 'ÇİNİ EVİ', 'BAKIR', 'ESKİ KARTPOSTAL', 'NARGİLE', 'KEHRİBAR', 'FES & ŞAL', 'SEDEF', 'HATIRA', 'TESPİHÇİ', 'KAHVE FİNCANI', 'MÜZİK KUTUSU', 'CAM BONCUK', 'LOKUM', 'KUKLA', 'HARİTACI', 'GÜMÜŞ', 'SABUNCU', 'KİLİM'];

/**
 * Avrupa Pasajı, the "mirror passage" of 1874 (architect Pulgher): a straight arcade between the fish market and Meşrutiyet Caddesi, 22 small shops, statues
 * between the upper windows and mirrors that doubled the gas light. Origin: middle of the arcade at the fish market end; -Z looks to the fish market.
 * Width and length from the gap between the map buildings (the arcade itself is not on the map), so it is narrower than the real one; heights estimated.
 */
export default {
  build(b) {
    onSite(b, (s) => {
      const window: WindowOptions = { w: 1.15, h: 2.3, shape: 'round', bars: 'cross', trim: 'keystone', trimColor: STONE, frame: '#5a3c2a' };
      palazzo(s, {
        plan: [[6, 1.6], [-3.6, 1.6], [-3.6, Z0], [6, Z0]], fronts: [0], axes: 4, seed: 1874, color: CREAM, stone: STONE,
        storeys: [
          { h: 5.7, shops: ['BALIKÇI NURİ', '', 'TURŞU 1874'], span: 1, rustic: true },
          { h: 4, window, sill: 0.6, balcony: [2], garlands: true },
          { h: 3.5, window: { ...window, h: 2, shape: 'segmental', trim: 'hood' }, sill: 0.7 },
        ],
        order: { from: 1, to: 3, fluted: true }, gate: { axis: 2, w: 2.5, h: 4.9 }, cornice: { h: 0.8, out: 0.65 },
        crown: () => attic(b, { w: 3.6, h: 2.6, color: CREAM, stone: STONE, text: '1874', size: 0.5 }),
      });
      b.sign('AVRUPA PASAJI', 2.9, 0.5, { y: 5.12, z: 1.2, background: GREEN, color: '#f1d58a', font: 'serif', glow: 1 });
      const length = Z1 - Z0, pitch = length / BAYS, upper: WindowOptions = { w: 1, h: 1.8, shape: 'round', bars: 'cross', trim: 'board', trimColor: STONE, frame: '#f4efe2' };
      const x = (i: number): number => length / 2 - (i + 0.5) * pitch;
      for (const q of [1, -1]) b.at({ x: q * HALF, z: (Z0 + Z1) / 2, ry: (q * Math.PI) / 2 }, () => {
        wallsOn(s, [[length / 2, 0], [-length / 2, 0]], { h: WALL, mat: 'plaster', color: CREAM }, dice(b, 7 + q), () => Array.from({ length: BAYS }, (_, i): Opening[] => [
          { x: x(i), y: 0.02, hole: { w: 2.5, h: 3.1 } }, { x: x(i), y: 4.5, window: upper },
        ]).flat(), false);
        // Blank outer side, seen only from the roofs around.
        b.mat('plaster', '#c9bda4').box(length, WALL, 0.2, { z: 1.05, skip: 'b' }).collideBox(length, WALL, 0.7, { z: 0.4 });
        if (b.lod === 2) return;
        for (let i = 0; i < BAYS; i++) b.at(x(i), 0, 0, () => shopfront(b, { w: 2.5, h: 3.1, sign: NAMES[i * 2 + (q > 0 ? 0 : 1)]!, style: 'timber', color: ['#4b2f22', GREEN, '#5b2420'][(i + (q > 0 ? 0 : 1)) % 3]!, seed: 300 + i * 2 + q }));
        for (const [y, h] of [[3.75, 0.3], [WALL - 0.4, 0.4]] as const) b.at(0, y, 0, () => stringCourse(b, { w: length, h, out: 0.16, color: STONE }));
        const piers = Array.from({ length: BAYS + 1 }, (_, i) => Math.max(-length / 2 + 0.4, Math.min(length / 2 - 0.4, length / 2 - i * pitch)));
        for (const p of piers) b.at(p, 0, 0, () => { pilaster(b, { h: 3.75, w: 0.8, out: 0.06, color: STONE }); });
        if (!b.detail) return;
        b.instances(piers.map((p) => ({ x: p, z: 0 })), mirrorAndLamp);
        b.instances(piers.map((p, i) => ({ x: p, y: 4.05, z: -0.2, ry: i % 2 ? 0.35 : -0.35 })), statue);
      });
      b.at(0, WALL, (Z0 + Z1) / 2, () => glassArcadeRoof(b, { w: HALF * 2, length, color: '#2f4038' }));
      // Gate to Meşrutiyet Caddesi.
      b.at({ z: Z1, ry: Math.PI }, () => {
        wallsOn(s, [[1.7, 0], [-1.7, 0]], { h: 9, mat: 'plaster', color: CREAM }, dice(b, 5), () => [{ x: 0, y: 0, hole: { w: 2.5, h: 4.7, shape: 'round' } }], false);
        b.mat('plaster', CREAM).box(3.4, 4, 0.3, { y: 5, z: 0.2 });
        b.sign('AVRUPA PASAJI', 2.6, 0.46, { y: 5.3, z: -0.05, background: GREEN, color: '#f1d58a', font: 'serif', glow: 1 });
        b.at(0, 8.5, 0, () => stringCourse(b, { w: 3.4, h: 0.45, out: 0.3, color: STONE }));
        if (b.detail) b.at(0, 6.2, -0.25, () => statue(b));
      });
      if (b.lod === 2) return;
      b.mat('marble', '#d8d2c4').box(HALF * 2, 0.04, length, { z: (Z0 + Z1) / 2, skip: 'b' });
      if (b.detail) b.mat('marble', '#4a4642').repeat(Math.floor(length / 1.2), [0, 0, 1.2], () => b.box(0.55, 0.015, 0.55, { y: 0.04, z: Z0 + 0.7, ry: Math.PI / 4, skip: 'b' }));
      if (b.detail) b.mat('marble-red').repeat(2, [HALF * 2 - 0.24, 0, 0], () => b.box(0.12, 0.012, length, { x: -HALF + 0.12, y: 0.04, z: (Z0 + Z1) / 2, skip: 'b' }));
    });
    for (let z = Z0 + 3; z < Z1; z += 7.4) b.light([0, 5, z], { color: '#ffd08a', intensity: 90, range: 11 });
    b.anchor('photo.1', [0, 0, Z0 + 1], Math.PI).anchor('door.main', [0, 0, 0.6], 0);
  },
} satisfies LandmarkBuilder;

/** Tall mirror in a gilded frame on the pier, a gas lamp on a brass arm before it. */
function mirrorAndLamp(b: ModelBuilderApi): void {
  b.mat('gold').box(0.62, 2.3, 0.05, { y: 0.95, z: -0.08, bevel: 0.02 }).mat('window', '#aebfc4').box(0.5, 2.16, 0.02, { y: 1.02, z: -0.11, skip: 'k' });
  b.mat('gold').tube([[0, 3.45, -0.08], [0, 3.3, -0.25], [0, 3.42, -0.42]], 0.02).cylinder(0.07, 0.05, { y: 3.42, z: -0.42, segments: 8 });
  b.mat('lamp').sphere(0.13, { y: 3.6, z: -0.42, segments: 10 });
}

/** Robed marble figure, 1.7 m, on a console. */
function statue(b: ModelBuilderApi): void {
  b.mat('limestone-pale', STONE).box(0.6, 0.18, 0.5, { bevel: 0.02 }).box(0.4, 0.3, 0.34, { y: -0.3, z: 0.05 });
  b.mat('marble', '#f4f0e6').at({ y: 0.18, s: [1, 1, 0.8] }, () => b.lathe([[0.24, 0], [0.2, 0.3], [0.17, 0.75], [0.19, 0.92], [0.13, 1.05], [0.17, 1.22], [0.18, 1.32], [0.07, 1.42], [0.06, 1.5]], { segments: 12 }));
  b.sphere(0.1, { y: 1.77, segments: 10, squash: 1.2 }).sphere(0.07, { y: 1.83, z: 0.09, segments: 6 });
  b.tube([[0.17, 1.46, 0], [0.27, 1.2, -0.03], [0.16, 1.08, -0.2]], 0.045).tube([[-0.17, 1.46, 0], [-0.26, 1.24, -0.06], [-0.2, 1.62, -0.22]], 0.045);
  b.tube([[0.17, 1.5, -0.06], [0.02, 1.2, -0.17], [-0.15, 0.85, -0.12]], 0.05);
}
