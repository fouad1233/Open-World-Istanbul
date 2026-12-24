import type { LandmarkBuilder } from '@contracts';
import { pediment } from '@kit/church/shapes.ts';
import { onSite, type WindowOptions } from '@kit/houses/index.ts';
import { palazzo } from './parts/palazzo.ts';

/**
 * Main building of Galatasaray High School, rebuilt after the fire of 1907: a long yellow house with two wings that embrace the forecourt.
 * Origin: middle of the map footprint (100 x 91 m, its small inner court is roofed over here); -Z looks down the avenue to the gate on İstiklal.
 */
export default {
  build(b) {
    const [color, stone] = ['#e2c98f', '#f0e8d4'];
    const win: WindowOptions = { w: 1.4, h: 2.4, shape: 'segmental', bars: 'cross', trim: 'board', trimColor: stone, frame: '#f4efe2' };
    onSite(b, (s) => void palazzo(s, {
      plan: [[14.2, -24.66], [-17.24, -24.06], [-18.12, -50.41], [-39.48, -49.92], [-39.14, 39.7], [55.2, 40.1], [55.08, 29.81], [38.25, 29.93], [37.34, -50.41], [13.66, -49.95]],
      fronts: [0, 2, 8, 1, 9], backs: [3, 7], axes: 7, seed: 1481, cellar: 9, color, stone,
      storeys: [
        { h: 4.6, window: { ...win, shape: 'round' }, sill: 1.1, rustic: true },
        { h: 4.6, window: { ...win, h: 2.7, trim: 'pediment', shape: 'rect' }, sill: 0.9 },
        { h: 3.8, window: { ...win, h: 2 }, sill: 0.9 },
      ],
      cornice: { h: 0.8, out: 0.7, style: 'dentil' }, tiles: 2.6,
      crown: () => {
        b.mat('plaster', color).box(13, 1.6, 0.5, { z: 0.2 });
        b.mat('limestone-pale', stone), pediment(b, 13.6, 2.8, 0, 1.6, -0.15);
        b.mat('lead').at({ z: 1.2, y: 1.6 }, () => b.roof('gable', 13.6, 2.6, 2.8));
        if (b.lod < 2) b.mat('gold').text('1481', 0.8, { y: 2.2, z: -0.2, depth: 0.08 });
      },
    }));
    // Porch with four columns.
    b.at(-1.5, 0, -24.4, () => {
      b.mat('marble').box(10, 0.45, 4, { z: -2, bevel: 0.03 }).box(10.4, 0.8, 4.2, { y: 4.3, z: -2 });
      for (const x of [-4.2, -1.6, 1.6, 4.2]) b.cylinder(0.32, 3.85, { x, y: 0.45, z: -3.5, top: 0.27, segments: 14 });
      b.collideBox(10, 0.45, 4, { z: -2 });
    });
  },
} satisfies LandmarkBuilder;
