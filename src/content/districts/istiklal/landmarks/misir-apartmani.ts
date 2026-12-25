import type { LandmarkBuilder } from '@contracts';
import { onSite, type WindowOptions } from '@kit/houses/index.ts';
import { attic, palazzo } from './parts/palazzo.ts';

/**
 * Mısır Apartmanı of 1910 (Hovsep Aznavur), built for the Khedive Abbas Hilmi: one of the first concrete houses of the city, Art Nouveau in grey
 * and cream; the poet Mehmet Âkif lived and died here in 1936. Origin: middle of the map footprint, 20.7 x 44 m; -Z looks to İstiklal, +X to the side lane.
 */
export default {
  build(b) {
    const [color, stone] = ['#d6d1c3', '#e8e3d6'];
    const win: WindowOptions = { w: 1.3, h: 2.35, shape: 'segmental', bars: 'cross', trim: 'keystone', trimColor: stone, frame: '#3f4a45' };
    onSite(b, (s) => {
      const upper = { h: 3.7, window: win, sill: 0.6, rail: 'belly' } as const;
      const y = palazzo(s, {
        plan: [[10.34, -22.06], [-10.35, -22.12], [-10.36, 22.07], [10.36, 22.12]], fronts: [0, 3], backs: [1, 2], axes: 5, seed: 1910, cellar: 4, color, stone,
        storeys: [
          { h: 5.3, shops: ['GALERİ NEHİR', '', 'LOKUMCU ŞAZİYE', 'PERA SAHAF'], rustic: true },
          { ...upper, balcony: 'each', garlands: true }, { ...upper, balcony: [0, 2, 4], garlands: true }, { ...upper, balcony: [0, 2, 4] }, { ...upper, balcony: [2], garlands: true },
          { h: 3.4, window: { ...win, w: 1.1, h: 2, shape: 'round' }, sill: 0.65, balcony: 'long', rail: 'scroll' },
        ],
        bays: { axes: [1, 3], from: 1, floors: 4, shape: 'round', w: 3.3, depth: 1.1, window: { w: 0.9, h: 2.2, shape: 'segmental', bars: 'cross', trim: 'board', trimColor: stone, frame: '#3f4a45' } },
        order: { from: 1, to: 6 }, cornice: { h: 0.9, out: 0.9 },
        crown: () => { attic(b, { w: 4.8, h: 3, color, stone, text: '1910', size: 0.55 }); for (const x of [8.2, -8.2]) b.at(x, 0, 0, () => attic(b, { w: 3.2, h: 2.3, color, stone })); },
      });
      // The glazed restaurant on the roof with its long view.
      b.at(0, y, 3, () => {
        b.mat('window', '#ffd9a0').box(14, 2.9, 22).mat('metal-painted', '#3b3f42').box(15, 0.25, 23, { y: 2.9 });
        if (b.lod < 2) for (let x = -7; x <= 7; x += 2) b.box(0.1, 2.9, 22.1, { x });
      });
    });
  },
} satisfies LandmarkBuilder;
