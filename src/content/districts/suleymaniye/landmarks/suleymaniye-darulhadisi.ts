import type { LandmarkBuilder } from '@contracts';
import { leadDome, moulding, Parts, rectOutline } from '@kit/ottoman/index.ts';
import { cellRow } from './parts/cells.ts';

/** Heights of the five groups of cells from south to north; the lane outside falls by the same amount. */
const LEVELS = [2.9, 1.5, 0, -1.4, -2.7] as const;

/**
 * School of the traditions of the Prophet: one single row of cells along the eastern edge, open to the burial ground.
 * Origin: middle of the row, y = 0 on its middle floor; −Z looks to the tombs (west). Turned by 45 degrees against the mosque.
 */
export default {
  build(b) {
    const parts = new Parts();
    LEVELS.forEach((y, i) => parts.at(b, { x: (i - 2) * 17.2, y, z: 0 }, () => cellRow(b, parts, { count: 4, pitch: 4.3, depth: 7.6, foot: 4.2, h: 4.8, basement: i > 1 })));
    // Short wing across the northern end, parallel to the mosque; it closes the outer court.
    parts.at(b, { x: 44.5, y: -0.6, z: -13.4, ry: -Math.PI / 4 }, () => cellRow(b, parts, { count: 7, pitch: 4.3, depth: 7.6, foot: 4.5, basement: true }));
    // Lecture room above the northern end, once open on all sides: the best view of the school.
    b.at(38.5, LEVELS[4] + 4.8, 0, () => {
      b.mat('limestone-pale').box(8.4, 4.4, 7.8, { skip: 'b' });
      if (b.lod < 2) moulding(b, rectOutline(8.4, 7.8), 4, 0.6);
      b.mat('lead').box(8.2, 0.15, 7.6, { y: 4.4, skip: 'b' });
      b.at(0, 4.5, 0, () => leadDome(b, { r: 3.5, rise: 2.8, segments: 28 }));
      if (b.lod < 2) for (let k = 0; k < 4; k++) b.at({ ry: (k * Math.PI) / 2 }, () => {
        const face = k % 2 ? 4.2 : 3.9;
        for (const x of [-2.1, 0, 2.1]) b.mat('window', '#4d5a60').box(1.3, 2.4, 0.1, { x, y: 1, z: -face - 0.02 });
      });
    });
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
