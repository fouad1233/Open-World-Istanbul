import type { LandmarkBuilder } from '@contracts';
import { tunnelPortal } from '@kit/bridges/index.ts';

/**
 * Southern portal of the metro line over the Golden Horn: the trains leave the bridge 7 m above the lane and vanish in the hill below the mosque.
 * Origin: between the two tracks at the mouth, y = 0 one step below the rail bed; −Z looks along the bridge (north-east).
 */
export default {
  build(b) {
    // Without the wing walls of the kit: the bridge deck arrives here in mid-air.
    b.clip({ at: [0, 0, -0.1], normal: [0, 0, -1] }, () => tunnelPortal(b, { tubes: 1, w: 12, h: 6.4, style: 'concrete', depth: 15, cover: 1.8 }));
    // Abutment down to the lane and the concrete box as far as the hillside.
    b.mat('concrete', '#aaa69c').box(16.4, 7.6, 9.3, { y: -7.6, z: 10.25, skip: 'tb' }).collideBox(16.4, 7.6, 9.3, { y: -7.6, z: 10.25 });
    // The deck reaches over the lane, which passes under it in front of the abutment.
    b.box(16.4, 0.7, 5.6, { y: -0.7, z: 2.7 });
    for (const s of [1, -1]) b.box(2, 8.3, 14.4, { x: s * 7.2, z: 7.9, skip: 'b' }).collideBox(2, 8.3, 14.4, { x: s * 7.2, z: 7.9 });
    b.box(16.4, 1, 14.4, { y: 7.3, z: 7.9 }).box(16.4, 8.2, 0.4, { z: 15.2, skip: 'b' });
    b.mat('black').box(12.6, 6.9, 0.1, { y: 0.1, z: 14.4, skip: 'b' });
    b.mat('grass').box(15.6, 0.25, 13.4, { y: 8.3, z: 8.2, skip: 'b' });
    if (b.lod === 2) return;
    b.mat('steel').balustrade([[7.6, 8.3, 1], [-7.6, 8.3, 1]], { style: 'bars', h: 1.1 });
    if (b.detail) {
      b.mat('concrete', '#8e8a81');
      for (let i = 2; i < 5; i++) for (const s of [1, -1]) b.box(0.12, 6.6, 0.5, { x: s * 8.22, y: -7, z: 1.6 + i * 3 });
      b.sign('M2', 1.1, 0.7, { x: 6.9, y: 5.4, z: -0.12, background: '#0b8a4a', color: '#ffffff', glow: 0.5 });
    }
    b.light([0, 5.4, 3], { color: '#dfe8ff', intensity: 160, range: 18, when: 'night' });
  },
} satisfies LandmarkBuilder;
