import type { LandmarkBuilder } from '@contracts';
import { pediment } from '@kit/church/shapes.ts';
import { onSite, type WindowOptions } from '@kit/houses/index.ts';
import { palazzo } from './parts/palazzo.ts';

/**
 * Russian Consulate General, the embassy palace of 1838-1845 by Gaspare Fossati, who later restored Hagia Sophia: neoclassical, pale yellow and white.
 * Origin: middle of the map footprint; -Z looks west over the round flower bed of the forecourt to İstiklal. The recessed middle lies at x = 8.
 */
export default {
  build(b) {
    const [color, stone] = ['#e4cd96', '#f1ead9'];
    const win: WindowOptions = { w: 1.25, h: 2.6, bars: 'cross', trim: 'pediment', trimColor: stone, frame: '#f4efe2' };
    onSite(b, (s) => void palazzo(s, {
      plan: [[14.61, -10.2], [2, -10.45], [2.07, -14.44], [-12.53, -14.81], [-12.79, -3.43], [-25.76, -3.75], [-26.2, 17.29], [-9.09, 17.67], [-8.88, 7.77], [25.15, 8.54], [28.79, -14.5], [14.7, -14.8]],
      fronts: [0, 2, 10, 4], backs: [3, 5, 6, 8, 9], axes: 5, seed: 1845, cellar: 9, color, stone,
      storeys: [{ h: 4.5, window: { ...win, shape: 'round', trim: 'none', h: 2.3 }, sill: 1, rustic: true }, { h: 5, window: win, sill: 0.9 }, { h: 3.7, window: { ...win, h: 1.8, trim: 'hood' }, sill: 0.9 }],
      order: { from: 1, to: 3, fluted: true }, cornice: { h: 0.9, out: 0.8, style: 'dentil' },
      crown: () => {
        b.mat('plaster', color).box(12.6, 1.2, 0.5, { z: 0.2 }).mat('limestone-pale', stone), pediment(b, 13, 2.6, 0, 1.2, -0.1);
        b.mat('lead').at({ z: 1.4, y: 1.2 }, () => b.roof('gable', 13, 2.8, 2.6));
        b.mat('steel').cylinder(0.06, 5, { y: 3.6, z: 1.5, segments: 6 });
        if (b.lod < 2) for (const [i, c] of ['#d8372f', '#2c4aa0', '#f4f4f0'].entries()) b.mat('fabric', c).box(2.1, 0.45, 0.03, { x: 1.1, y: 7.1 + i * 0.45, z: 1.5 });
      },
    }));
    b.at(8.3, 0, -10.4, () => {
      b.mat('marble').box(9, 0.5, 4.6, { z: -2.3, bevel: 0.03 }).box(9.2, 0.7, 4.4, { y: 4.4, z: -2.2 }).collideBox(9, 0.5, 4.6, { z: -2.3 });
      for (const x of [-3.8, -1.4, 1.4, 3.8]) b.cylinder(0.33, 3.9, { x, y: 0.5, z: -4, top: 0.28, segments: 14 });
    });
  },
} satisfies LandmarkBuilder;
