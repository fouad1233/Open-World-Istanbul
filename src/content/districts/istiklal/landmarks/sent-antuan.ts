import type { LandmarkBuilder } from '@contracts';
import { archWindow, cross, gothicChurch } from '@kit/church/index.ts';
import { pediment, SURF } from '@kit/church/shapes.ts';

/** Bottom of the crypt walls: behind the church the hill falls eight metres to the next street. */
const CELLAR = 8.5;

/**
 * St Anthony of Padua, 1906-1912, by Giulio Mongeri and Edoardo De Nari: red-brick Venetian Gothic on a Latin cross, nave 20 x 47 m, transept 28.6 m.
 * Origin: middle of the map footprint; -Z looks through the court to İstiklal. y = 0 is the court.
 */
export default {
  build(b) {
    const [W, D, h] = [20, 46, 17];
    gothicChurch(b, { width: W, depth: D, h });
    b.mat('brick', '#a8523c').box(W + 0.6, CELLAR, D, { y: -CELLAR, skip: 't' });
    b.box(28.6, CELLAR + 0.2, 10.4, { y: -CELLAR, z: 5.4, skip: 't' });
    // Transept with its own gables and a tall window on each side.
    b.mat('brick', '#a8523c').box(28.6, h - 0.6, 9.8, { z: 5.4, skip: 'b' }).collideBox(28.6, h, 9.8, { z: 5.4 });
    b.at({ z: 5.4, ry: Math.PI / 2 }, () => b.mat('lead').roof('gable', 9.8, 28.6, 4.6, { y: h - 0.6, overhang: 0.2 }));
    for (const q of [1, -1]) b.at({ x: q * 14.3, z: 5.4, ry: (-q * Math.PI) / 2 }, (c) => {
      c.mat('brick', '#a8523c');
      pediment(c, 9.8, 4.6, 0, h - 0.6, -0.02);
      archWindow(c, { w: 2.6, h: 8.6, head: 'pointed', glass: 'stained-glass', trim: SURF.pale, bars: [3, 4] }, 0, 4.4, -0.02);
      if (c.lod === 2) return;
      c.mat('limestone-pale').box(10, 0.35, 0.3, { y: h - 0.8, z: -0.1 }).box(10, 0.3, 0.25, { y: 3.4, z: -0.08 });
      c.at(0, h + 4, 0.1, (k) => cross(k, 1.4));
      c.mat('brick', '#96452f');
      for (const x of [-4.9, 4.9]) c.box(0.9, h + 1.2, 0.9, { x, z: 0.1 }).cone(0.65, 1.6, { x, y: h + 1.2, z: 0.1, segments: 4 });
    });
    if (b.lod < 2) {
      // Mosaics in the gables of the three doors, and the steps.
      b.mat('mosaic', '#c9a14a').box(2.4, 1.3, 0.06, { y: 5.1, z: -D / 2 - 0.35 });
      b.mat('marble').box(12, 0.18, 2.6, { z: -D / 2 - 1.3, bevel: 0.02 }).box(10.6, 0.18, 1.8, { y: 0.18, z: -D / 2 - 0.9, bevel: 0.02 });
      b.collideBox(12, 0.18, 2.6, { z: -D / 2 - 1.3 });
      // Bands of pale stone on the brick of the front.
      b.mat('limestone-pale');
      for (let y = 2.4; y < h; y += 2.4) if (Math.abs(y - 9.6) > 0.1) for (const x of [-4.9, 4.9]) b.box(1.35, 0.22, 0.2, { x, y, z: -D / 2 - 0.55 });
    }
    b.light([0, 5, -D / 2 - 5], { color: '#ffd9a0', intensity: 220, range: 22, when: 'night' });
    b.anchor('photo.1', [0, 0, -D / 2 - 14], Math.PI).anchor('sit.1', [4, 0.36, -D / 2 - 1.2], 0).anchor('sit.2', [-4.6, 0.36, -D / 2 - 1.2], 0);
  },
} satisfies LandmarkBuilder;
