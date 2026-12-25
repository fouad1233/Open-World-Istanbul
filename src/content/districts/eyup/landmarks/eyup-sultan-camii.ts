import type { LandmarkBuilder } from '@contracts';
import { baroqueMosque, courtyardWall, portico, tomb } from '@kit/ottoman/index.ts';

/**
 * Eyüp Sultan: the pale stone mosque of 1800 (hall of way w398595655, two minarets with two balconies), the court in front
 * with the great plane tree inside its railing, and across the court the tiled octagonal tomb. Origin = middle of the hall.
 */
const HALL = 26;

export default {
  build(b) {
    baroqueMosque(b, {
      hall: { size: HALL, wall: 13 }, dome: { r: 8.75, height: 24, windows: 24 }, facade: 'bays', platform: 0.6,
      turrets: { r: 1.2, h: 4 },
      minarets: [{ side: 'both', at: 'hall', height: 45, balconies: 2, style: 'baroque' }],
    });
    const front = -HALL / 2;
    if (b.lod < 2) b.at(0, 0, front - 5, () => portico(b, { bays: 5, bay: 4.8, depth: 4.6 }));
    for (const s of [-1, 1]) {
      // Side walls of the court, open in the middle so that people walk through.
      for (const z of [front - 9, front - 26]) b.at({ x: s * 15, z, ry: (-s * Math.PI) / 2 }, () => courtyardWall(b, { length: 8, h: 4.2 }));
    }
    // The plane tree and the railed bed under it.
    b.at(0, 0, front - 14, () => {
      b.mat('marble').cylinder(3.8, 0.8, { top: 3.6, segments: 8 }).collideCylinder(3.7, 0.8);
      if (b.lod === 0) for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12;
        b.mat('iron-black').box(0.06, 1, 0.06, { x: 3.4 * Math.sin(a), y: 0.8, z: 3.4 * Math.cos(a) });
      }
      b.mat('plaster', '#9b9684').cylinder(0.85, 7, { top: 0.55, segments: 9 });
      // The crown: overlapping rounded masses of leaves on top of the trunk.
      for (const [x, y, z, r] of [[0, 8.6, 0, 4.6], [-2.8, 7.4, 1.2, 3], [2.9, 7.8, -0.8, 3.1], [0.4, 11.2, -1, 3]] as const) {
        if (b.lod < 2 || r > 4) b.mat('paint', y > 9 ? '#6d8f3e' : '#55782f').sphere(r, { x, y: y - r * 0.8, z, squash: 0.75, segments: b.lod === 0 ? 14 : 8 });
      }
    });
    // The tomb of Ebu Eyyub el-Ensari, its grilled window towards the mosque.
    b.at({ z: front - 27, ry: Math.PI }, () => tomb(b, { r: 6, sides: 8 }));
    b.light([0, 4, front - 18], { color: '#ffd9a0', intensity: 120, range: 20, when: 'night' });
    b.anchor('photo.1', [-9, 0, front - 16], -Math.PI / 2).anchor('sit.1', [8, 0.45, front - 12], Math.PI / 2);
  },
} satisfies LandmarkBuilder;
