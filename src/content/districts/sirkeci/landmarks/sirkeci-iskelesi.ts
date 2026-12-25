import type { LandmarkBuilder } from '@contracts';

/** Car ferry landing for Harem: ticket house, barrier and the steel ramp to the sea. Origin on the quay (map w321201987), -Z looks to the water. */
export default {
  build(b) {
    b.at({ x: -5, z: 3 }, () => {
      b.mat('plaster', '#e8e3d6').box(5.4, 3, 4.4);
      b.mat('glass-dark').box(4.4, 1.3, 0.1, { y: 1.1, z: -2.24 });
      b.mat('roof-tile', '#a9543b').roof('hip', 6.4, 5.4, 1.3, { y: 3 });
      b.collideBox(5.4, 3, 4.4);
    });
    // Gantry over the lane with the name, lit at night.
    for (const x of [-1.6, 6.6]) { b.mat('steel', '#3f5d73').box(0.35, 5.6, 0.35, { x, z: -2 }); b.collideBox(0.35, 5.6, 0.35, { x, z: -2 }); }
    b.mat('steel', '#3f5d73').box(8.6, 0.3, 0.4, { x: 2.5, y: 5.6, z: -2 });
    b.sign('SİRKECİ – HAREM ARABALI VAPUR', 8, 0.9, { x: 2.5, y: 4.6, z: -2.1, background: '#123a63', color: '#ffffff', glow: 0.6 });
    // Ramp: plates with side rails, falling to the water.
    for (let i = 0; i < 6; i++) b.mat('iron-black', '#55585c').box(6.4, 0.14, 1.5, { x: 2.5, y: -i * 0.16, z: -5 - i * 1.45 });
    for (const x of [-0.8, 5.8]) {
      b.mat('steel', '#e0b52c').box(0.18, 0.5, 8.6, { x, y: -0.4, z: -8.6 });
      b.mat('iron-black').cylinder(0.25, 0.6, { x, z: -4, segments: 10 });
    }
    b.mat('steel', '#d8d8d8').box(0.2, 1.1, 0.2, { x: -0.8, z: 0.5 });
    b.mat('plaster', '#c8322b').box(6.2, 0.14, 0.14, { x: 2.3, y: 1, z: 0.5 });
    b.light([2.5, 4.4, -3], { color: '#ffe3b0', intensity: 80, range: 14, when: 'night' });
    b.anchor('queue.1', [2.5, 0, 4], 0).anchor('photo.1', [2, 0, 14], 0);
  },
} satisfies LandmarkBuilder;
