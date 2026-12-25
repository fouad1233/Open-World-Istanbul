import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/** Ellipse in the x/y plane: one section of the bull's body. */
const ring = (rx: number, ry: number, y: number) => Array.from({ length: 12 }, (_, i) => {
  const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
  return [Math.cos(a) * rx, y + Math.sin(a) * ry] as [number, number];
});

/**
 * The bronze bull of Altıyol (Isidore Bonheur, 1864): charging, head low, tail up, on a low stone plinth.
 * Origin in the middle of the plinth, the head looks to −Z. Proportions from photographs and memory, about 2.2 m at the hump.
 */
/** A limb as separate straight pieces with a ball in every joint. */
function limb(b: ModelBuilderApi, way: ReadonlyArray<[number, number, number]>, r: number): void {
  for (let i = 1; i < way.length; i++) b.tube([way[i - 1]!, way[i]!], r);
  for (const [x, y, z] of way.slice(1, -1)) b.sphere(r * 1.05, { x, y: y - r * 1.05, z });
}

export default {
  build(b) {
    b.mat('limestone', '#b8b0a0').box(2.2, 0.55, 3.8, { bevel: 0.08 });
    b.mat('granite').box(1.9, 0.25, 3.5, { y: 0.55, bevel: 0.04 });
    b.mat('brass', '#4f3d24');
    // rump, belly, deep chest, hump, neck going down, head
    b.loft([
      { z: 1.3, outline: ring(0.14, 0.2, 2.02) }, { z: 1.12, outline: ring(0.42, 0.45, 1.98) }, { z: 0.6, outline: ring(0.46, 0.48, 1.92) },
      { z: 0.05, outline: ring(0.43, 0.46, 1.86) }, { z: -0.5, outline: ring(0.56, 0.68, 2.0) }, { z: -0.95, outline: ring(0.42, 0.55, 2.02) },
      { z: -1.32, outline: ring(0.34, 0.46, 1.82) }, { z: -1.56, outline: ring(0.36, 0.37, 1.7) }, { z: -1.82, outline: ring(0.27, 0.28, 1.5) },
      { z: -2.02, outline: ring(0.23, 0.2, 1.34) }, { z: -2.1, outline: ring(0.14, 0.12, 1.32) },
    ]);
    for (const x of [-0.3, 0.3]) {
      // hind legs braced back, one foreleg planted and one raised in the charge; heavy haunches, thin shanks
      limb(b, [[x, 1.9, 0.9], [x * 1.15, 1.45, 0.78]], 0.23);
      limb(b, [[x * 1.15, 1.45, 0.78], [x * 1.1, 1.15, 1.3], [x * 1.1, 0.8, 1.42]], 0.12);
      const up = x > 0 ? 0.42 : 0;
      limb(b, [[x, 1.8, -0.72], [x * 1.1, 1.38 + up * 0.5, -0.8 - up]], 0.2);
      limb(b, [[x * 1.1, 1.38 + up * 0.5, -0.8 - up], [x * 1.1, 0.8 + up, -0.74 - up * 0.7]], 0.115);
      // horns out to the side, up and forward; small ears under them
      limb(b, [[x * 0.8, 1.96, -1.55], [x * 1.9, 2.02, -1.58], [x * 2.2, 2.27, -1.72]], 0.07);
      limb(b, [[x * 2.2, 2.27, -1.72], [x * 2.05, 2.42, -1.92]], 0.035);
      b.box(0.24, 0.1, 0.14, { x: x * 1.5, y: 1.76, z: -1.45, round: 0.04 });
    }
    limb(b, [[0, 2.2, 1.22], [0, 2.62, 1.55], [0, 2.95, 1.35], [0.1, 3.18, 1.05]], 0.05);
    b.sphere(0.1, { x: 0.1, y: 3.14, z: 1.02 });
    b.collideBox(2.2, 2.4, 3.8);
    b.anchor('photo.1', [-2.4, 0, -3], -Math.PI * 0.8).anchor('lean.1', [1.25, 0, 0.6], Math.PI / 2);
  },
} satisfies LandmarkBuilder;
