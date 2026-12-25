import type { LandmarkBuilder } from '@contracts';
import { onSite, type WindowOptions } from '@kit/houses/index.ts';
import { attic, palazzo } from './parts/palazzo.ts';

/**
 * Tokatlıyan Hanı, the grand hotel of 1897 (Alexandre Vallaury), today a tired office block that belongs to the Armenian church behind it.
 * Origin: middle of the map footprint; -Z looks to İstiklal, +X to the lane beside Çiçek Pasajı.
 */
export default {
  build(b) {
    const [color, stone] = ['#b7ab98', '#c9bfad'];
    const win: WindowOptions = { w: 1.3, h: 2.5, bars: 'cross', trim: 'pediment', trimColor: stone, frame: '#5d5349' };
    onSite(b, (s) => void palazzo(s, {
      plan: [[15.8, -22.55], [-15.92, -20.83], [-16.27, 21.58], [15.96, 21.58]], fronts: [0], backs: [1, 2, 3], axes: 9, seed: 1897, color, stone, mat: 'plaster-worn',
      storeys: [
        { h: 5.6, shops: ['ESKİCİ PASAJI', '', 'BALIKÇI DÜKKÂNI', 'KAHVE 1897', ''], span: 2, rustic: true },
        { h: 4.1, window: win, sill: 0.45, balcony: 'each' },
        { h: 3.9, window: { ...win, trim: 'keystone', shape: 'segmental' }, sill: 0.55, balcony: [0, 4, 8] },
        { h: 3.6, window: { ...win, h: 2.1, trim: 'hood' }, sill: 0.7 },
      ],
      order: { from: 1, to: 4 }, cornice: { h: 1, out: 0.85 },
      crown: () => { for (const x of [0, 12.4, -12.4]) b.at(x, 0.4, 0, () => attic(b, { w: 4.6, h: 2.8, color, stone })); },
    }));
  },
} satisfies LandmarkBuilder;
