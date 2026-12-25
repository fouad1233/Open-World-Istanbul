import type { LandmarkBuilder } from '@contracts';
import { neighbourhoodMosque } from '@kit/ottoman/index.ts';

/**
 * Sümbül Efendi Mosque, once a Byzantine church, and the dead "chain cypress" of its court, still standing in an iron cage.
 * -Z looks north-west; the origin is the middle of the mosque plot (w329087345, 26 x 22 m).
 */
export default {
  build(b) {
    neighbourhoodMosque(b, { width: 24, depth: 20, seed: 11, style: 'old' });
    b.at(8, 0, -13, () => {
      b.mat('marble').cylinder(1.8, 0.7, { segments: 8 });
      b.mat('wood-weathered').cylinder(0.75, 7.5, { y: 0.7, top: 0.3, segments: 7 });
      b.at({ x: 0.3, y: 5.2, rz: -0.6 }, () => b.box(0.18, 1.9, 0.18));
      b.at({ x: -0.25, y: 6.1, rz: 0.7 }, () => b.box(0.14, 1.5, 0.14));
      b.mat('iron-black');
      if (b.detail) {
        b.ring(16, 1.65, (c) => c.box(0.06, 1.5, 0.06, { y: 0.7 }));
        // The chain that was said to fall on liars.
        for (let i = 0; i < 9; i += 1) b.box(0.1, 0.22, 0.1, { x: 0.5, y: 4.9 - i * 0.22 });
      }
      b.collideCylinder(1.8, 2);
    });
    b.anchor('photo.1', [8, 0, -24], Math.PI);
  },
} satisfies LandmarkBuilder;
