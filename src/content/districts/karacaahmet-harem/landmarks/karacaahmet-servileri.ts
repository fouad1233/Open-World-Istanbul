import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/** A stretch of Karacaahmet Cemetery, 90 × 90 m: tall dark cypresses in crowds over leaning marble gravestones, some with turbans.
 *  The same builder is placed several times. Origin: middle of the patch; a footpath runs along the Z axis. */
const SIDE = 90;

function cypress(b: ModelBuilderApi): void {
  const seg = b.lod === 0 ? 7 : b.lod === 1 ? 4 : 3;
  if (b.lod < 2) b.mat('bark', '#6e6256').cylinder(0.22, 2, { segments: 4, y: -0.6 });
  b.mat('leaves-cypress', '#33462c').lathe(b.lod === 2 ? [[0.3, 0], [1.4, 4], [0, 14]] : [[0.3, 1], [1.15, 2.6], [1.3, 5], [0.95, 9], [0.5, 12], [0, 14]], { segments: seg });
}

function stone(b: ModelBuilderApi, kind: number): void {
  b.mat(kind === 2 ? 'limestone' : 'marble', kind === 1 ? '#c9c6bb' : '#dedbd0');
  b.box(0.36, kind === 2 ? 0.7 : 1.15, 0.12);
  if (kind === 0 && b.lod === 0) b.mat('marble', '#c4c0b2').sphere(0.2, { y: 1.28, segments: 5, squash: 0.8 });
  if (kind === 2) b.box(0.7, 0.3, 1.7, { z: 0.95 });
}

export default {
  build(b) {
    const cells = b.lod === 2 ? 9 : b.lod === 1 ? 15 : 17, step = SIDE / cells;
    const trees: { x: number; z: number; ry: number; s: number }[] = [];
    for (let i = 0; i < cells; i++) for (let k = 0; k < cells; k++) {
      const x = -SIDE / 2 + (i + 0.5) * step + b.random(-1.8, 1.8), z = -SIDE / 2 + (k + 0.5) * step + b.random(-1.8, 1.8);
      if (Math.abs(x) > 3) trees.push({ x, z, ry: b.random(0, 6.28), s: b.random(0.65, 1.3) });
    }
    b.instances(trees, cypress);
    b.mat('gravel', '#b7ab93').box(3.6, 0.12, SIDE, { y: -0.04 });
    b.collideBox(0.1, 0.1, 0.1);
    if (b.lod === 2) return;
    const count = b.lod === 0 ? 260 : 14;
    for (let kind = 0; kind < 3; kind++) {
      const at = Array.from({ length: count }, () => {
        const side = b.random() < 0.5 ? -1 : 1;
        return { x: side * b.random(3, SIDE / 2), z: b.random(-SIDE / 2, SIDE / 2), ry: Math.PI / 2 + b.random(-0.25, 0.25), s: b.random(0.75, 1.15) };
      });
      b.instances(at, (c) => stone(c, kind));
    }
  },
} satisfies LandmarkBuilder;
