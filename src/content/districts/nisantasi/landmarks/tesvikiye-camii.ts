import type { LandmarkBuilder } from '@contracts';
import { baroqueMosque } from '@kit/ottoman/mosques/baroque.ts';

/**
 * Teşvikiye Mosque (1854): a small white mosque with a temple front of columns like a palace hall and two slim
 * minarets. Origin in the middle of the plot, −Z is the entrance (north-west). Footprint of the map: 25 x 24 m.
 */
export default {
  build(b) {
    b.at(0, 0, 1, () => baroqueMosque(b, {
      hall: { size: 14, wall: 11 }, dome: { r: 5, height: 19, windows: 12 }, facade: 'arch', turrets: { r: 0.75, h: 2.6 },
      lodge: { width: 22, depth: 8, h: 8.4 }, minarets: [{ side: 'both', height: 30, radius: 0.66, balconies: 1, floors: [0.68] }], platform: 0.8,
      stone: 'marble',
    }));
    // The portico everybody photographs: four tall columns and a pediment.
    const z = -16;
    b.mat('marble').box(12, 0.5, 3.4, { z: z + 0.5 }).collideBox(12, 0.5, 3.4, { z: z + 0.5 });
    for (const x of [-5, -1.9, 1.9, 5]) {
      b.mat('limestone', '#d8c8a6').cylinder(0.55, 6.2, { top: 0.45, segments: 14, x, y: 0.5, z: z - 0.4 }).box(1, 0.35, 1, { x, y: 6.7, z: z - 0.4 });
      b.collideCylinder(0.45, 6.2, { x, z: z - 0.4 });
    }
    b.mat('limestone', '#d8c8a6').box(11.4, 1.1, 3, { y: 7.05, z: z + 0.5 });
    b.at({ y: 8.15, z: z - 0.6, rx: Math.PI / 2 }, () => b.extrude([[-5.7, 0], [5.7, 0], [0, -2.1]], 0.7));
    b.sign('TEŞVİKİYE CAMİİ', 6.6, 0.65, { y: 7.25, z: z - 1.05, background: '#2f5b46', color: '#f1dc9a' });
    b.light([0, 5, z - 3], { color: '#ffd9a0', intensity: 110, range: 16, when: 'night' });
    b.anchor('door.main', [0, 0.5, z]).anchor('photo.1', [0, 0, z - 16], Math.PI).anchor('sit.1', [-7.5, 0.45, z], 0);
  },
} satisfies LandmarkBuilder;
