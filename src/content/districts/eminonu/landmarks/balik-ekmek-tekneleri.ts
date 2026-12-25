import type { LandmarkBuilder } from '@contracts';
import { fishSandwichBoat, fishStools } from '@kit/waterfront/index.ts';

/** Height of the quay above the water, the three boats: place along the quay, colours, name. */
const QUAY = 1.1;
const BOATS = [
  { x: -14.5, hull: '#5d1518', roof: '#8d1f22', cloth: '#8b1a1f', name: 'DERYA BALIK EKMEK' },
  { x: 0, hull: '#1d3a5c', roof: '#1f5c4a', cloth: '#24507a', name: 'TARİHÎ HALİÇ BALIKÇISI' },
  { x: 14.5, hull: '#3f2a5c', roof: '#a5641c', cloth: '#6e1f3f', name: 'MARTI BALIK EKMEK' },
] as const;

/**
 * The three gilded boats that grill mackerel and hand it over the railing in half a loaf, and the low stools on the quay.
 * Origin: edge of the quay, y = 0 on its top; −Z = Golden Horn. The boats roll: that is half of the fun.
 */
export default {
  build(b) {
    BOATS.forEach(({ x, ...look }, i) => b.node(`boat.${i + 1}`, [x, -QUAY, -2.7], () => {
      fishSandwichBoat(b, { length: 12, beam: 3.8, ...look });
      // Post that carries the hood over the grill.
      if (b.detail) b.mat('steel').box(0.05, 0.9, 0.05, { y: 3, z: 0.91 });
      if (b.lod === 2) b.mat('wood-painted', look.roof).cone(0.7, 1.6, { y: 4.6, segments: 5 });
    }));
    b.at(0, 0, 6.4, () => fishStools(b, { w: 30, d: 5.4, step: 2.6 }));
  },
  live(_ctx, site) {
    const boats = BOATS.map((_, i) => site.node(`boat.${i + 1}`));
    let t = 0;
    return {
      update(dt) {
        t += dt;
        boats.forEach((boat, i) => {
          if (!boat) return;
          boat.rotation.x = 0.045 * Math.sin(t * 1.15 + i * 2.1) + 0.02 * Math.sin(t * 2.3 + i);
          boat.position.y = -QUAY + 0.09 * Math.sin(t * 0.9 + i * 1.7);
        });
      },
      dispose() {},
    };
  },
} satisfies LandmarkBuilder;
