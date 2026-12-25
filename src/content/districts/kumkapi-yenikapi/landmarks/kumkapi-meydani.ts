import type { LandmarkBuilder, Vec3 } from '@contracts';
import { drawProp } from '@kit/props/index.ts';

/**
 * Kumkapı square in the evening: the round fountain, fish tavern tables with white cloths under umbrellas and strings of bulbs from a
 * ring of posts to the middle. Origin: the fountain.
 */
const R = 13, POSTS = 8;

export default {
  build(b) {
    b.mat('marble').cylinder(2.4, 0.55, { segments: 16 }).collideCylinder(2.4, 0.55);
    b.mat('plaster', '#4c8fa6').cylinder(2.05, 0.06, { y: 0.55, segments: 16 });
    b.mat('marble').cylinder(0.3, 1.7, { y: 0.4, segments: 10 }).cylinder(0.95, 0.18, { y: 1.9, top: 1.1, segments: 14 }).cylinder(0.12, 0.5, { y: 2.08, segments: 8 });
    b.mat('iron-black').cylinder(0.1, 3, { y: 2.3, segments: 8 }).sphere(0.22, { y: 5.4 });
    for (let i = 0; i < POSTS; i++) {
      const a = (i / POSTS) * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R, from: Vec3 = [x, 3.7, z], to: Vec3 = [0, 5.2, 0];
      b.mat('iron-black').cylinder(0.07, 3.8, { x, z, segments: 6 }).collideCylinder(0.1, 3.8, { x, z });
      if (b.lod === 2) continue;
      b.cable(from, to, 0.7, 0.015);
      for (let k = 1; k < 12; k++) {
        const t = k / 12, y = 3.7 + 1.5 * t - 0.7 * 4 * t * (1 - t);
        b.mat('lamp').sphere(0.07, { x: x * (1 - t), y: y - 0.09, z: z * (1 - t) });
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = ((i + 0.5) / 10) * Math.PI * 2, r = i % 2 ? 6 : 9.6, x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (b.lod < 2) drawProp(b, 'table-cloth', { x, z, ry: a }, i);
      if (b.lod === 0) for (const s of [-1, 1]) drawProp(b, 'tea-stool', { x: x + s * 0.85 * Math.cos(a), z: z - s * 0.85 * Math.sin(a) }, i);
      if (i % 2 === 0) {
        b.mat('iron-black').cylinder(0.03, 2.4, { x, z, segments: 6 });
        b.mat('plaster', i % 4 === 0 ? '#9c2f2c' : '#e9dcc0').cone(1.35, 0.55, { x, y: 2.25, z, segments: 8 });
      }
    }
    for (const [x, z] of [[-6, -6], [6, -6], [-6, 6], [6, 6]] as const) b.light([x, 3.4, z], { color: '#ffc27a', intensity: 90, range: 11, when: 'night' });
    b.anchor('stage.1', [3.4, 0, 3.4], Math.PI * 0.75).anchor('sit.1', [2.5, 0.55, 0], -Math.PI / 2).anchor('sit.2', [-2.5, 0.55, 0], Math.PI / 2);
  },
} satisfies LandmarkBuilder;
