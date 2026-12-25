import type { LandmarkBuilder } from '@contracts';

const STONE = '#e9dcc0', TRIM = '#f6efe0';

/**
 * Süreyya Opera House (1927) on Bahariye: rusticated ground floor with three doors, a colonnade of the upper floors
 * between two side bays and a pediment. Origin in the middle of the footprint (w491935728, 30.7 x 54.2 m), front to −Z.
 */
export default {
  build(b) {
    const w = 30, d = 53, front = -d / 2;
    b.mat('plaster', '#d9c9a8').box(w - 1, 11.2, d - 1.6, { z: 0.8 });
    b.mat('roof-tile').roof('hip', w - 1, d - 1.6, 2.6, { y: 11.2, z: 0.8, overhang: 0.4 });
    // the front block
    b.mat('limestone', STONE).box(w, 4.6, 1.2, { z: front + 0.6 });
    b.box(w, 8, 0.8, { y: 4.6, z: front + 0.9 });
    b.mat('limestone', TRIM).box(w + 0.6, 0.55, 1.9, { y: 4.45, z: front + 0.55 });
    b.box(w + 0.8, 0.8, 2, { y: 12.4, z: front + 0.6 });
    b.box(w, 1.1, 0.5, { y: 13.2, z: front + 0.55 });
    for (const x of [-12.2, -6.4, 0, 6.4, 12.2]) {
      const door = Math.abs(x) < 8;
      b.arch(door ? 2.8 : 2.2, door ? 3.9 : 3.2, 0.3, { x, z: front - 0.05, pier: 0.35, top: 0.2 });
      b.mat(door ? 'wood-dark' : 'window').box(door ? 2.7 : 2.1, door ? 3.1 : 2.6, 0.06, { x, y: door ? 0.1 : 0.7, z: front - 0.04 });
      b.mat('limestone', TRIM);
    }
    // loggia: dark tall windows behind six columns
    for (const x of [-6.4, -3.2, 0, 3.2, 6.4]) {
      b.mat('window').box(1.8, 5, 0.06, { x, y: 5.6, z: front + 0.47 });
      if (b.detail) b.mat('limestone', TRIM).box(2.3, 0.3, 0.2, { x, y: 10.8, z: front + 0.4 });
    }
    b.mat('marble');
    for (const x of [-8.2, -4.8, -1.6, 1.6, 4.8, 8.2]) {
      b.cylinder(0.36, 6.6, { x, y: 5, z: front - 0.1, top: 0.3, segments: 12 });
      b.box(0.9, 0.3, 0.9, { x, y: 11.6, z: front - 0.1 }).box(0.85, 0.25, 0.85, { x, y: 5, z: front - 0.1 });
    }
    for (const x of [-12.2, 12.2]) {
      for (const y of [5.7, 9]) b.mat('window').box(2, 2.4, 0.06, { x, y, z: front + 0.47 }).mat('limestone', TRIM).box(2.6, 0.3, 0.3, { x, y: y + 2.5, z: front + 0.35 });
      for (const dx of [-1.9, 1.9]) b.box(0.6, 7.4, 0.3, { x: x + dx, y: 5, z: front + 0.4 });
    }
    b.warp((x, y, z) => [x, 14.3 - z, front + 0.3 + y], (m) => m.mat('limestone', STONE).extrude([[-9.6, 0], [9.6, 0], [0, -2.7]], 0.9, {}));
    b.mat('limestone', TRIM).box(19.6, 0.3, 1.2, { y: 14.2, z: front + 0.7 });
    for (const x of [-14, 14]) if (b.lod < 2) b.sphere(0.55, { x, y: 14.3, z: front + 0.55 });
    b.sign('SÜREYYA OPERASI', 13, 0.75, { y: 12.45, z: front - 0.45, background: TRIM, color: '#5a1f24' });
    if (b.detail) for (const x of [-10, 10]) b.mat('fabric', '#7a1f2b').box(1.3, 3.6, 0.08, { x: x - 0.4 * Math.sign(x), y: 6, z: front + 0.25 });
    b.collideBox(w, 13, d);
    b.light([0, 5, front - 2.5], { color: '#ffd9a0', intensity: 120, range: 18, when: 'night' });
    b.anchor('door.main', [0, 0, front - 0.8], 0).anchor('photo.1', [0, 0, front - 9], Math.PI);
  },
} satisfies LandmarkBuilder;
