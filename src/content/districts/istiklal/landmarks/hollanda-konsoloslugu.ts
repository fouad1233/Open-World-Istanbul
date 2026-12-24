import type { LandmarkBuilder } from '@contracts';
import { onSite, type WindowOptions } from '@kit/houses/index.ts';
import { attic, palazzo } from './parts/palazzo.ts';

/**
 * Consulate General of the Netherlands, the "Palais de Hollande" of 1859 by Giovanni Battista Barborini, in a garden behind the houses of İstiklal.
 * Origin: middle of the map footprint; -Z looks west to the avenue.
 */
export default {
  build(b) {
    const [color, stone] = ['#d9b59a', '#efe7d6'];
    const win: WindowOptions = { w: 1.35, h: 2.7, bars: 'cross', trim: 'hood', trimColor: stone, frame: '#f4efe2', shutters: 'louver', shutterColor: '#3f5a4a' };
    onSite(b, (s) => void palazzo(s, {
      plan: [[10.87, -10], [-16.03, -10.06], [-15.98, 9.79], [17.86, 9.78], [17.83, -4.53], [10.87, -4.53]], fronts: [0, 1], backs: [2, 3, 4], axes: 7, seed: 1859, cellar: 5, color, stone,
      storeys: [{ h: 4.7, window: { ...win, shape: 'round', trim: 'keystone', shutters: 'none', h: 2.5 }, sill: 1, rustic: true }, { h: 4.9, window: win, sill: 0.8, balcony: [0, 6] }, { h: 3.9, window: { ...win, h: 1.9 }, sill: 0.9 }],
      cornice: { h: 0.8, out: 0.8 }, tiles: 2.4,
      crown: () => attic(b, { w: 5.4, h: 3.2, color, stone }),
    }));
    b.at(-2.6, 0, -10, () => {
      b.mat('marble').box(8, 0.5, 3.6, { z: -1.8, bevel: 0.03 }).box(8, 0.5, 3.4, { y: 4.5, z: -1.7 }).collideBox(8, 0.5, 3.6, { z: -1.8 });
      for (const x of [-3.4, -1.3, 1.3, 3.4]) b.cylinder(0.27, 4, { x, y: 0.5, z: -3, top: 0.23, segments: 12 });
      if (b.lod < 2) b.balustrade([[3.9, 5, -0.1], [3.9, 5, -3.3], [-3.9, 5, -3.3], [-3.9, 5, -0.1]], { style: 'turned' });
      b.mat('steel').cylinder(0.05, 6, { x: 0, y: 5, z: -2.9, segments: 6 });
      if (b.lod < 2) for (const [i, c] of ['#22408c', '#f4f4f0', '#ae1c28'].entries()) b.mat('fabric', c).box(1.8, 0.4, 0.03, { x: 0.95, y: 9.6 + i * 0.4, z: -2.9 });
    });
  },
} satisfies LandmarkBuilder;
