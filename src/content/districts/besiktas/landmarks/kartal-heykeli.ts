import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';

/** A flat solid from a convex outline in the XY plane, from z0 (front) to z1. Outline counter-clockwise seen from the front (−Z). */
function slab(b: ModelBuilderApi, pts: ReadonlyArray<readonly [number, number]>, z0: number, z1: number): void {
  const at = (p: readonly [number, number], z: number): Vec3 => [p[0], p[1], z];
  const area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const loop = area > 0 ? pts : [...pts].reverse();
  b.polygon(loop.map((p) => at(p, z1)));
  b.polygon([...loop].reverse().map((p) => at(p, z0)));
  loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length]!; b.quad(at(p, z0), at(q, z0), at(q, z1), at(p, z1)); });
}

/**
 * The eagle of Beşiktaş market: black eagle with raised wings on a stone pillar with a white band.
 * Origin: middle of the pillar, the beak looks to −Z. Proportions from memory of the place, not surveyed.
 */
export default {
  build(b) {
    b.mat('granite', '#b9b4ac').box(3.6, 0.35, 3.6, { bevel: 0.05 }).box(2.6, 0.35, 2.6, { y: 0.35, bevel: 0.05 });
    b.mat('granite', '#2b2a29').box(1.7, 3.2, 1.7, { y: 0.7, bevel: 0.08 });
    b.mat('marble').box(1.78, 0.45, 1.78, { y: 2.9 }).box(2.1, 0.3, 2.1, { y: 3.9, bevel: 0.06 });
    b.mat('granite', '#6c665e').sphere(0.75, { y: 4.05, squash: 0.55, segments: 10 }); // the rock
    b.collideBox(2.6, 4.2, 2.6);
    b.mat('metal-painted', '#2a2622');
    b.sphere(0.55, { y: 4.65, squash: 1.35, segments: 12 }); // body
    b.sphere(0.34, { y: 5.75, z: -0.14, segments: 10 });
    b.cylinder(0.3, 0.6, { y: 5.35, z: -0.06, top: 0.24, segments: 10 });
    b.mat('gold', '#caa043').tube([[0, 5.98, -0.4], [0, 5.94, -0.66], [0, 5.74, -0.74]], 0.085);
    for (const s of [-1, 1]) b.mat('gold', '#caa043').cylinder(0.09, 0.55, { x: s * 0.24, y: 4.15, z: -0.2, segments: 6 });
    b.mat('metal-painted', '#2a2622');
    slab(b, [[-0.3, 4.55], [0.3, 4.55], [0.55, 3.9], [-0.55, 3.9]], 0.35, 0.5); // tail
    for (const s of [-1, 1]) {
      // Arm of the wing, then a fan of long flight feathers.
      slab(b, [[s * 0.3, 4.6], [s * 1.35, 5.5], [s * 1.25, 6.05], [s * 0.3, 5.35]], 0, 0.22);
      const n = b.lod === 2 ? 3 : 7;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1), x = s * (0.55 + k * 0.75), y = 4.75 + k * 0.8;
        const tx = s * (1.35 + k * 1.15), ty = 4.6 + k * 2.35, w = (0.42 * 7) / n / 1.4;
        slab(b, [[x, y], [x, y + w], [tx, ty + w * 0.7], [tx + s * 0.08, ty]], 0.04 + (i % 2) * 0.05, 0.14 + (i % 2) * 0.05);
      }
    }
    if (b.detail) b.text('KARTAL', 0.3, { y: 2.99, z: -0.9 });
    b.light([0, 0.6, -2.6], { color: '#fff1d0', intensity: 120, range: 12, when: 'night', direction: [0, 0.9, 0.45], angle: 0.6 });
    b.anchor('photo.1', [0, 0, -5], Math.PI).anchor('lean.1', [1.5, 0, 0], -Math.PI / 2);
  },
} satisfies LandmarkBuilder;
