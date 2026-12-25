import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/** The head of the Haydarpaşa breakwater: a stone memorial with a harbour light and the cormorants that live on the rocks.
 *  Origin: middle of the round breakwater head. Free rendering, not measured. */
function cormorant(b: ModelBuilderApi, wings: boolean): void {
  b.mat('plastic', '#1c1d1f').sphere(0.28, { y: 0, segments: 7, squash: 1.2 });
  b.tube([[0, 0.55, -0.1], [0, 0.95, -0.2], [0, 1.0, -0.42]], 0.07, { segments: 5 });
  b.mat('plastic', '#c9a24a').box(0.05, 0.05, 0.22, { y: 0.98, z: -0.52 });
  if (wings) for (const s of [-1, 1]) b.mat('plastic', '#25262a').box(0.6, 0.45, 0.04, { x: s * 0.45, y: 0.05 });
}

export default {
  build(b) {
    b.mat('rubble-wall').cylinder(8, 1, { top: 7.2, segments: 16 });
    b.collideCylinder(8, 1);
    b.mat('limestone', '#d6ccb4').box(3.6, 1.4, 3.6, { y: 1 });
    b.mat('limestone', '#d6ccb4').cylinder(0.9, 9, { top: 0.65, y: 2.4, segments: 12 });
    b.mat('limestone-pale').cylinder(1.2, 0.35, { y: 11.4, segments: 12 });
    b.mat('glass-lit').cylinder(0.55, 1.2, { y: 11.75, segments: 8 });
    b.mat('copper-green').cone(0.85, 1.1, { y: 12.95, segments: 8 });
    b.collideBox(3.6, 10, 3.6);
    b.light([0, 12.4, 0], { color: '#8dffb0', intensity: 60, range: 30, when: 'night' });
    if (!b.detail) return;
    for (let i = 0; i < 9; i++) {
      const a = i * 0.72 + b.random(0, 0.3), r = b.random(4.6, 6.6);
      b.at({ x: Math.cos(a) * r, y: 1, z: Math.sin(a) * r, ry: b.random(0, 6.28) }, (c) => cormorant(c, i % 4 === 0));
    }
  },
} satisfies LandmarkBuilder;
