import type { LandmarkBuilder } from '@contracts';
import { archWindow, byzantineApse, cross, windowSet, type ArchWindow } from '@kit/church/index.ts';
import { bays, pediment, SURF, use } from '@kit/church/shapes.ts';
import { antuanFront, BRICK, FRONT, PALE } from './parts/antuan-front.ts';

/** Bottom of the crypt walls: behind the church the hill falls eight metres to the next street. */
const CELLAR = 8.5;
const D = 46, CROSS_Z = 5.4;

/**
 * St Anthony of Padua, 1906-1912, by Giulio Mongeri and Edoardo De Nari: dark red brick, Italian Gothic, on a Latin cross, nave 20 x 47 m, transept 28.6 m.
 * Origin: middle of the map footprint; -Z looks through the court to İstiklal. y = 0 is the court. Front drawn after photographs.
 */
export default {
  build(b) {
    const { eaves, rise, low, high, nave, half } = FRONT, aisle = half - nave, h = 17;
    use(b, BRICK).box(half * 2, CELLAR, D, { y: -CELLAR, skip: 't' }).box(28.6, CELLAR + 0.2, 10.4, { y: -CELLAR, z: CROSS_Z, skip: 't' });
    use(b, BRICK).box(nave * 2, eaves - 0.3, D, { z: 0, skip: 'bf' }).collideBox(half * 2, eaves, D);
    use(b, SURF.lead).roof('gable', nave * 2, D, rise, { y: eaves - 0.35, overhang: 0.02 });
    b.at({ z: -D / 2 }, () => antuanFront(b));
    b.at({ z: D / 2, ry: Math.PI }, (c) => {
      pediment(use(c, BRICK), nave * 2, rise, 0, eaves - 0.35, -0.06);
      byzantineApse(c, { r: 3.6, h: 12.5, faces: 5, rows: 1 });
    });
    const lancet: ArchWindow = { w: 1.25, h: 4.6, head: 'pointed', glass: 'stained-glass', trim: PALE, bars: [2, 3] };
    for (const s of [-1, 1]) {
      const x = s * (nave + aisle / 2);
      use(b, BRICK).box(aisle, low, D - 0.1, { x, z: 0.05, skip: 'bt' });
      // Lean-to roof of the aisle and its end wall at the back.
      use(b, SURF.lead).at({ x, y: (low + high) / 2, rz: -s * Math.atan2(high - low, aisle) }, () => b.box(Math.hypot(aisle, high - low) + 0.2, 0.16, D - 0.5, { y: -0.16 }));
      b.at({ z: D / 2, ry: Math.PI }, (c) => {
        const [i, o] = [-s * nave, -s * half];
        use(c, BRICK).polygon(s > 0 ? [[o, low, 0], [i, high, 0], [i, low, 0]] : [[i, low, 0], [i, high, 0], [o, low, 0]]);
      });
      b.at({ x: s * half, ry: (-s * Math.PI) / 2 }, (c) => {
        windowSet(c, lancet, bays(D, 8).map((v) => ({ x: v, y: 3.2 })));
        if (c.lod === 2) return;
        use(c, BRICK);
        for (let i = 1; i < 8; i++) c.box(0.75, low - 0.6, 0.6, { x: -D / 2 + (D * i) / 8, z: -0.3, skip: 'bk' });
        use(c, PALE).box(D, 0.35, 0.4, { y: low - 0.35, z: -0.1, skip: 'k' });
        if (c.detail) for (let i = 1; i < 8; i++) c.box(0.9, 0.2, 0.75, { x: -D / 2 + (D * i) / 8, y: low - 0.6, z: -0.32, skip: 'k' });
      });
      b.at({ x: s * nave, ry: (-s * Math.PI) / 2 }, (c) => {
        windowSet(c, { ...lancet, w: 1, h: 2.9, bars: [1, 2] }, bays(D, 8).map((v) => ({ x: v, y: 14 })));
        if (c.lod < 2) use(c, PALE).box(D, 0.35, 0.4, { y: eaves - 0.75, z: -0.1, skip: 'k' });
      });
    }
    // Transept with its own gables and a tall window on each side.
    use(b, BRICK).box(28.6, h - 0.6, 9.8, { z: CROSS_Z, skip: 'b' }).collideBox(28.6, h, 9.8, { z: CROSS_Z });
    b.at({ z: CROSS_Z, ry: Math.PI / 2 }, () => b.mat('lead').roof('gable', 9.8, 28.6, 2.9, { y: h - 0.6, overhang: 0.1 }));
    for (const q of [1, -1]) b.at({ x: q * 14.3, z: CROSS_Z, ry: (-q * Math.PI) / 2 }, (c) => {
      pediment(use(c, BRICK), 9.8, 2.9, 0, h - 0.6, -0.02);
      archWindow(c, { w: 2.6, h: 8.6, head: 'pointed', glass: 'stained-glass', trim: PALE, bars: [3, 4] }, 0, 4.4, -0.02);
      if (c.lod === 2) return;
      use(c, PALE).box(10, 0.35, 0.3, { y: h - 0.8, z: -0.1 }).box(10, 0.3, 0.25, { y: 3.4, z: -0.08 });
      c.at(0, h + 2.2, 0.1, (k) => cross(k, 1.4));
      for (const x of [-4.9, 4.9]) use(c, BRICK).box(0.9, h + 0.6, 0.9, { x, z: 0.1 }), use(c, PALE).cone(0.65, 1.6, { x, y: h + 0.6, z: 0.1, segments: 4 });
    });
    if (b.lod < 2) {
      b.mat('marble').box(12, 0.18, 3.4, { z: -D / 2 - 1.7, bevel: 0.02 }).box(10.6, 0.18, 2.6, { y: 0.18, z: -D / 2 - 1.3, bevel: 0.02 });
      b.collideBox(12, 0.18, 3.4, { z: -D / 2 - 1.7 });
    }
    b.light([0, 5, -D / 2 - 5], { color: '#ffd9a0', intensity: 220, range: 22, when: 'night' });
    b.anchor('photo.1', [0, 0, -D / 2 - 14], Math.PI).anchor('sit.1', [4, 0.36, -D / 2 - 2.2], 0).anchor('sit.2', [-4.6, 0.36, -D / 2 - 2.2], 0);
  },
} satisfies LandmarkBuilder;
