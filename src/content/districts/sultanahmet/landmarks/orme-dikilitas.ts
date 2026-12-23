import type { LandmarkBuilder } from '@contracts';

/**
 * Walled Obelisk: 32 m of rough limestone blocks, repaired by Constantine VII in the tenth century. The gilded bronze plates that hid the
 * masonry went into the melting pot in 1204; their nail holes are left. Origin: axis; the base has three steps.
 */
const FOOT = 1.9, H = 30.1, LOW = 1.95, HIGH = 1.02, COURSES = 46;
const TINTS = ['#bdb09a', '#b1a48e', '#c6baa4', '#a89c88', '#b8aa94'];

export default {
  build(b) {
    b.mat('marble-grey').box(6.4, 0.6, 6.4, { bevel: 0.06 }).box(5.4, 0.6, 5.4, { y: 0.6, bevel: 0.06 });
    b.mat('marble', '#cdc3b0').box(4.6, 0.7, 4.6, { y: 1.2, bevel: 0.06 });
    b.mat('ashlar-rough', '#bdb09a');
    const half = (y: number): number => LOW + ((HIGH - LOW) * y) / H;
    if (b.lod) b.box(LOW * 2, H, LOW * 2, { y: FOOT, taper: HIGH / LOW });
    else {
      const course = (H - 1.1) / COURSES;
      for (let i = 0; i < COURSES; i++) {
        const y = i * course, w = half(y + course / 2) * 2, worn = i > COURSES - 5 ? 0.12 : 0.045;
        b.mat('ashlar-rough', TINTS[Math.floor(b.random(0, TINTS.length))]);
        b.at({ x: b.random(-worn, worn) * 0.5, y: FOOT + y, z: b.random(-worn, worn) * 0.5 }, () => b.box(w - b.random(0, worn), course + 0.01, w - b.random(0, worn), { bevel: 0.04, taper: 0.995 }));
      }
      // The tip has lost its corners.
      b.at(0.1, FOOT + H - 1.12, -0.05, () => b.box(1.6, 0.55, 1.7, { bevel: 0.1 }).box(0.9, 0.5, 1.1, { x: -0.2, y: 0.5, bevel: 0.12 }));
      b.mat('black', '#4b4438').ring(4, 0, () => {
        for (let y = 2.2; y < H - 3; y += 1.95) for (const x of [-0.62, 0, 0.62]) {
          const at = x * half(y) + b.random(-0.12, 0.12), s = b.random(0.05, 0.1);
          b.box(s * 2, s * 2.2, 0.05, { x: at, y: FOOT + y + b.random(-0.3, 0.3), z: -half(y) - 0.012, skip: 'k' });
        }
      });
    }
    b.mat('limestone', '#bdb29b').ring(4, 4.8, () => b.box(10, 0.24, 0.4));
    if (b.detail) b.mat('iron-black').balustrade([[4.8, 0.2, 4.8], [4.8, 0.2, -4.8], [-4.8, 0.2, -4.8], [-4.8, 0.2, 4.8]], { style: 'bars', h: 0.95, closed: true });
    b.collideBox(6.4, 1.2, 6.4).collideBox(4, H, 4, { y: 1.2 });
    for (const s of [1, -1]) b.collideBox(10, 1.2, 0.25, { z: s * 4.8 }).collideBox(0.25, 1.2, 10, { x: s * 4.8 });
    for (const [x, z] of [[4.2, 4.2], [-4.2, -4.2], [4.2, -4.2], [-4.2, 4.2]] as const) b.light([x, 0.4, z], { color: '#ffd7a0', intensity: 460, range: 40, when: 'night', direction: [-x * 0.09, 1, -z * 0.09], angle: 0.45 });
    b.anchor('photo.1', [0, 0, -14], Math.PI).anchor('lean.1', [2, 0, -5.3], 0);
  },
} satisfies LandmarkBuilder;
