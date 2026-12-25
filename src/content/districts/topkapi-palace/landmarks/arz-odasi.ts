import type { LandmarkBuilder } from '@contracts';
import { iznikPanel, inscription, Parts, wallFountain } from '@kit/ottoman/index.ts';
import { tileKiosk } from '@kit/palace/index.ts';

/**
 * Audience Chamber: one room inside a marble colonnade under an enormous painted roof, right behind the Gate of Felicity (15th century, rebuilt
 * 1856). Origin = middle of the map outline, which is the edge of the eaves; -Z looks to the gate.
 */
export default {
  build(b) {
    const parts = new Parts();
    tileKiosk(b, { plan: 'rect', w: 24.6, d: 22.4, terrace: 0.9, dome: false, eaves: 3.2 }, parts);
    // The kit ends in a flat lead roof; the real one rises to a long ridge.
    b.mat('lead').at(0, 8.8, 0, () => b.roof('hip', 15, 13.6, 2.2, { overhang: 0 }));
    b.at(0, 0.9, -8.75, () => {
      if (b.lod === 2) return;
      inscription(b, 3, 0.9, { y: 4.4, z: -0.1 });
      for (const s of [1, -1]) iznikPanel(b, 2, 2.8, { x: s * 2.4, y: 0.5, z: -0.06 });
      if (b.detail) b.at(6.4, 0, 0.1, () => wallFountain(b, { tiles: true }));
    });
    b.anchor('photo.1', [-19, 0, 16], -Math.PI * 0.75);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
