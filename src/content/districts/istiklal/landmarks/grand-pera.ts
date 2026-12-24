import type { LandmarkBuilder } from '@contracts';
import { onSite, type WindowOptions } from '@kit/houses/index.ts';
import { attic, palazzo } from './parts/palazzo.ts';

const COLOR = '#ddd6c6', STONE = '#ece6d8';

/**
 * Cercle d'Orient of 1884 (Alexandre Vallaury), since 2016 the front of the Grand Pera shopping centre with the rebuilt Emek cinema.
 * Origin: middle of the map footprint, 45 m along İstiklal; -Z looks to the street.
 */
export default {
  build(b) {
    const win: WindowOptions = { w: 1.35, h: 2.8, shape: 'round', bars: 'cross', trim: 'keystone', trimColor: STONE, frame: '#4a3a2c' };
    onSite(b, (s) => {
      palazzo(s, {
        plan: [[22.92, -9.3], [-22.39, -8.16], [-24.44, 8.62], [22.9, 8.62]], fronts: [0, 1], backs: [2], axes: 13, seed: 1884, color: COLOR, stone: STONE,
        storeys: [
          { h: 5.4, shops: ['KUMAŞÇI SELİN', 'LEYLEK KİTAP', '', 'PERA ÇİKOLATA', 'SAATÇİ KEVORK', 'ATÖLYE 34'], span: 2, rustic: true },
          { h: 4.7, window: win, sill: 0.7, balcony: 'each', rail: 'balusters' },
          { h: 4.5, window: { ...win, h: 2.7, shape: 'rect', trim: 'pediment' }, sill: 0.7, balcony: [1, 6, 11], garlands: true },
          { h: 3.5, window: { ...win, w: 1.2, h: 1.9, shape: 'segmental', trim: 'hood' }, sill: 0.7 },
        ],
        order: { from: 1, to: 3, fluted: true, w: 0.55 }, cornice: { h: 1.1, out: 0.95 }, mansard: 2.4,
        crown: () => {
          attic(b, { w: 7.4, h: 4.2, color: COLOR, stone: STONE, text: "CERCLE D'ORIENT", size: 0.42 });
          for (const q of [1, -1]) b.at(q * 17.4, 0, 0, () => attic(b, { w: 5.6, h: 3.6, color: COLOR, stone: STONE }));
        },
      });
      b.at({ z: -8.73, ry: 0.0252 }, () => b.sign('EMEK SİNEMASI', 4.2, 0.6, { x: -3.4, y: 4.55, z: -0.35, background: '#7c1c22', color: '#ffe7b0', font: 'display', glow: 1 }));
    });
    b.light([4, 6.5, -13], { color: '#ffe0b0', intensity: 150, range: 18, when: 'night' }).anchor('photo.1', [0, 0, -22], Math.PI);
  },
} satisfies LandmarkBuilder;
