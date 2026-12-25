import type { LandmarkBuilder } from '@contracts';
import { ironGate, monumentalGate } from '@kit/church/index.ts';
import { SURF } from '@kit/church/shapes.ts';

/**
 * The gate of Galatasaray High School on the square: the meeting point of the whole city. Marble piers, gilded iron, a guard house and garden railings on the open side;
 * a row of shops touches it on the other.
 * Origin: middle of the gate; -Z looks to the square.
 */
export default {
  build(b) {
    monumentalGate(b, { width: 15, h: 8.2 });
    b.collideBox(15, 5, 0.4);
    if (b.lod < 2) b.mat('gold').text('GALATASARAY LİSESİ', 0.36, { y: 8.44, z: -0.1, depth: 0.08 });
    b.mat('iron-black').box(5.4, 0.12, 0.12, { y: 8.28, z: -0.06 });
    b.at(-10.1, 0, 0.8, () => {
      b.mat('limestone-pale', '#e9dfc4').box(4.2, 4.2, 3.6, { skip: 'b' }).collideBox(4.2, 4.2, 3.6);
      b.mat('marble').box(4.6, 0.3, 4, { y: 4.2 }).box(4.4, 0.6, 3.8, { skip: 'b' });
      b.mat('lead').roof('hip', 4.4, 3.8, 1.1, { y: 4.5, overhang: 0.15 });
      if (b.lod === 2) return;
      b.at(0, 0, -1.8, () => { b.window(1.2, 1.9, { y: 1.3, z: -0.01 }); b.mat('marble').box(0.35, 3.6, 0.12, { x: 1.85, y: 0.6, z: -0.06 }).box(0.35, 3.6, 0.12, { x: -1.85, y: 0.6, z: -0.06 }).box(1.9, 0.18, 0.24, { y: 3.45, z: -0.1 }); });
    });
    if (b.lod === 2) for (const q of [1, -1]) b.mat('gold').box(0.8, 1.7, 0.8, { x: q * 3.15, y: 8.2 });
    // Low wall with railings that runs on along the garden.
    for (const x of [-17.2, -27.2]) b.at(x, 0, 0, () => {
      b.mat('limestone').box(10, 1, 0.5, { skip: 'b' }).collideBox(10, 2.8, 0.4);
      b.mat('marble').box(10, 0.14, 0.62, { y: 1 });
      for (const x of [-5, 0, 5]) b.box(0.7, 3, 0.7, { x, skip: 'b' }).box(0.9, 0.2, 0.9, { x, y: 3 });
      if (b.lod < 2) for (const x of [-2.5, 2.5]) b.at(x, 1.1, 0, (c) => ironGate(c, 4.2, 1.7, { gilded: true }));
    });
    for (const q of [1, -1]) b.at(q * 3.2, 0, -0.75, () => { if (b.detail) b.mat(SURF.marble[0]).box(0.9, 0.5, 0.35, { y: 0, z: -0.1 }); });
    b.light([5.2, 3.4, -2.4], { color: '#ffdca0', intensity: 60, range: 10, when: 'night' }).light([-5.2, 3.4, -2.4], { color: '#ffdca0', intensity: 60, range: 10, when: 'night' });
    for (const [i, x] of [-6.2, -4.6, 4.6, 6.2].entries()) b.anchor(`lean.${i + 1}`, [x, 0, -1], 0);
    b.anchor('photo.1', [0, 0, -12], Math.PI);
  },
} satisfies LandmarkBuilder;
