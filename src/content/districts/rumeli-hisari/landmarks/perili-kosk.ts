import type { LandmarkBuilder } from '@contracts';
import { MASONRY, palaceBlock } from '@kit/palace/index.ts';

/**
 * Perili Köşk (Yusuf Ziya Paşa Köşkü, begun 1911): the tall red brick mansion with a corner tower under the second bridge.
 * Origin: middle of the footprint w884165212; −Z is the front towards the Bosphorus.
 */
const BRICK = { ...MASONRY.beylerbeyi, wall: { mat: 'brick' as const, tint: '#b4553b' } };

export default {
  build(b) {
    const storey = { h: 3.6, window: { kind: 'arched' as const, w: 1.3, h: 2.3 }, sill: 0.8, course: 0.35 };
    palaceBlock(b, {
      w: 16.5, d: 15, stone: BRICK, crown: 'balustrade',
      storeys: [{ h: 3, window: { kind: 'grille', w: 1.2, h: 1.3 }, sill: 0.9, course: 0.5, rustic: true }, storey, storey, storey, storey],
      front: { bays: 5 }, right: { bays: 4 }, left: { bays: 4 }, back: { bays: 4 },
    });
    // The steep tiled roof behind the parapet and the tower on the seaward corner.
    b.at({ y: 17.4 }, () => b.mat('roof-tile', '#8e3f2c').roof('hip', 13, 11.5, 3.6, { overhang: 0.2 }));
    b.at({ x: 5.6, z: -5.2 }, () => {
      b.mat('brick', '#b4553b').box(5.4, 22, 5.4);
      b.mat('limestone-pale').box(6, 0.5, 6, { y: 17.4 }).box(6.2, 0.6, 6.2, { y: 22 });
      if (b.lod < 2) for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) b.at({ ry }, () => {
        b.mat('glass-dark').box(1.3, 2.4, 0.1, { y: 18.7, z: -2.72 });
        b.mat('limestone-pale').box(1.7, 0.25, 0.25, { y: 21.1, z: -2.75 });
      });
      // Arched windows up the two free faces of the tower.
      if (b.lod < 2) for (const ry of [0, -Math.PI / 2]) b.at({ ry }, () => {
        for (let level = 0; level < 4; level++) {
          b.mat('glass-dark').box(1.2, 2.2, 0.1, { y: 4 + level * 3.6, z: -2.72 });
          b.mat('limestone-pale').box(1.6, 0.25, 0.25, { y: 6.2 + level * 3.6, z: -2.75 });
        }
      });
      b.mat('lead').cone(3.9, 4.6, { y: 22.6, segments: 8 });
    });
    b.collideBox(16.5, 17, 15);
  },
} satisfies LandmarkBuilder;
