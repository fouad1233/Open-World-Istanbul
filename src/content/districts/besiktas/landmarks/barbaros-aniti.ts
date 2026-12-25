import type { LandmarkBuilder } from '@contracts';
import { figure } from './parts/figures.ts';

/** Barbaros monument (1944): three bronze figures on a high stone base shaped like a bow. Origin: middle of the base, the admiral looks to −Z. */
export default {
  build(b) {
    for (let i = 0; i < 3; i++) b.mat('limestone', '#cfc6b2').box(12 - i * 1.2, 0.35, 10 - i * 1.2, { y: i * 0.35 });
    b.collideBox(12, 0.35, 10).collideBox(10.8, 0.7, 8.8).collideBox(9.6, 1.05, 7.6);
    b.mat('granite', '#b7a998').box(4.6, 3.6, 3.4, { y: 1.05, bevel: 0.08 }).box(5, 0.4, 3.8, { y: 4.65, bevel: 0.05 }).box(3.6, 0.5, 2.8, { y: 5.05 });
    b.collideBox(4.6, 5.5, 3.4);
    // The bow of a galley in front of the base.
    b.extrude([[-1.6, -1.7], [1.6, -1.7], [0, -3.9]], 2.6, { y: 1.05 });
    b.mat('metal-painted', '#4d5547').box(0.3, 1.2, 0.3, { y: 3.65, z: -3.55, bevel: 0.05 });
    if (b.detail) b.text('BARBAROS', 0.42, { y: 4.72, z: -1.92 });
    for (const s of [-1, 1]) b.mat('metal-painted', '#4d5547').box(0.12, 1.6, 2.4, { x: s * 2.36, y: 2 });
    figure(b, { x: 0, y: 5.55, z: -0.2, scale: 1.9, turban: true });
    figure(b, { x: -1.35, y: 5.05, z: 0.55, scale: 1.45, staff: true });
    figure(b, { x: 1.35, y: 5.05, z: 0.55, scale: 1.45, turban: true });
    b.light([0, 0.5, -9], { color: '#ffe2b0', intensity: 320, range: 22, when: 'night', direction: [0, 0.6, 0.8], angle: 0.5 });
    b.anchor('photo.1', [0, 0, -12], Math.PI).anchor('sit.1', [-3, 0.95, -4], 0).anchor('sit.2', [3, 0.95, -4], 0);
  },
} satisfies LandmarkBuilder;
