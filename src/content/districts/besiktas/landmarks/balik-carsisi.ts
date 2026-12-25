import type { LandmarkBuilder, Vec3 } from '@contracts';

/** Corners of the triangle in model metres: two on the street (−Z), one at the back. */
const C: readonly [Vec3, Vec3, Vec3] = [[11, 0, -8], [-13, 0, -8], [1.5, 0, 13]];
const RISE = 4.2, THICK = 0.28;

/** Point of the shell for barycentric weights: zero height in the corners, an arch along every side. */
function shell(u: number, v: number, w: number, lift: number): Vec3 {
  const x = u * C[0][0] + v * C[1][0] + w * C[2][0], z = u * C[0][2] + v * C[1][2] + w * C[2][2];
  return [x, 0.35 + lift + RISE * 4 * (u * v + v * w + w * u), z];
}

/**
 * Beşiktaş fish market: a thin concrete shell on a triangle, touching the ground in three points, fish stalls under it.
 * Origin: middle of the plot, the entrance arch with the name looks to −Z (the market street).
 */
export default {
  build(b) {
    const n = b.lod === 0 ? 14 : b.lod === 1 ? 7 : 3;
    const p = (i: number, j: number, lift: number): Vec3 => shell(1 - i / n - j / n, i / n, j / n, lift);
    for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) {
      for (const [lift, up] of [[THICK, true], [0, false]] as const) {
        b.mat('concrete', up ? '#c9c5bc' : '#e4e0d6');
        const tri = (a: Vec3, c: Vec3, d: Vec3): void => {
          // Wind so that the outer face looks up and the inner face down.
          const ny = (c[2] - a[2]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[2] - a[2]);
          if (ny > 0 === up) b.tri(a, c, d); else b.tri(a, d, c);
        };
        tri(p(i, j, lift), p(i + 1, j, lift), p(i, j + 1, lift));
        if (i + j < n - 1) tri(p(i + 1, j, lift), p(i + 1, j + 1, lift), p(i, j + 1, lift));
      }
    }
    // Edge beam along the three arches.
    b.mat('concrete', '#8f8a82');
    for (let e = 0; e < 3; e++) {
      const path: Vec3[] = [];
      for (let k = 0; k <= n; k++) { const t = k / n, q = [0, 0, 0]; q[e] = 1 - t; q[(e + 1) % 3] = t; path.push(shell(q[0]!, q[1]!, q[2]!, THICK / 2)); }
      b.tube(path, 0.24);
    }
    for (const c of C) { b.mat('concrete', '#8f8a82').box(1.1, 0.7, 1.1, { x: c[0], z: c[2] }); b.collideBox(1.2, 2, 1.2, { x: c[0], z: c[2] }); }
    b.mat('plaza-stone', '#9b968d').tri([C[0][0], 0.04, C[0][2]], [C[1][0], 0.04, C[1][2]], [C[2][0], 0.04, C[2][2]]);
    // Stalls set back from the arches, so that the market can be walked into.
    const stalls: ReadonlyArray<readonly [number, number, number]> = [[5, -3.4, 0], [-6.4, -3.4, 0], [3.6, 3.2, -0.62], [-4.8, 3.2, 0.6]];
    stalls.forEach(([x, z, ry], s) => {
      b.at(x, 0, z, () => b.at({ ry }, () => {
        b.mat('wood-painted', '#2d6c8c').box(3.6, 0.85, 1.4);
        b.mat('tile-white').box(3.7, 0.12, 1.5, { y: 0.85 });
        b.collideBox(3.7, 1, 1.5);
        if (b.lod < 2) b.sphere(0.12, { y: 2.3, segments: 6 }).cylinder(0.02, 1.35, { y: 0.95, segments: 4 });
        if (b.detail) for (let r = 0; r < 3; r++) for (let k = 0; k < 10; k++) {
          b.mat('steel', r === s % 3 ? '#c8705a' : '#9fb0ba').sphere(0.13, { x: -1.5 + k * 0.33, y: 0.95, z: -0.45 + r * 0.42, squash: 0.35, segments: 6 });
        }
      }));
    });
    b.sign('BEŞİKTAŞ BALIK ÇARŞISI', 8.5, 0.7, { y: 3.35, z: -8.3, x: -1 });
    for (const x of [-6, 0, 5]) b.light([x, 3.2, -2], { color: '#f4f8ff', intensity: 60, range: 10, when: 'night' });
    b.anchor('door.main', [-1, 0, -8], 0).anchor('photo.1', [-1, 0, -13], Math.PI);
  },
} satisfies LandmarkBuilder;
