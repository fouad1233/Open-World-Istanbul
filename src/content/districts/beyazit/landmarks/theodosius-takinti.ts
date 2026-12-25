/** Fallen pieces of the Arch of Theodosius (393) beside Ordu Caddesi: marble column drums with the drop-shaped knots of the branch pattern. */
import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

function drum(b: ModelBuilderApi, r: number, h: number): void {
  b.mat('marble', '#d9d4c8').cylinder(r, h, { segments: 14 });
  if (!b.detail) return;
  for (let y = 0.35; y < h - 0.2; y += 0.55) b.ring(6, r * 0.98, () => void b.mat('marble', '#bfb8a8').at({ y, rx: Math.PI / 2 }, () => void b.torus(0.15, 0.045, { segments: 8 })));
}

export default {
  build(b) {
    b.at(-3, 0, 0, () => drum(b, 0.85, 3.4));
    b.at(1.2, 0, 1.2, () => drum(b, 0.85, 2.2));
    b.at({ x: 3.4, y: 0.82, z: -1, rz: Math.PI / 2, ry: 0.5 }, () => drum(b, 0.82, 3));
    b.mat('marble', '#cfc9ba').box(2.2, 0.9, 1.6, { x: -1, z: -2.2, ry: 0.3 }).box(1.4, 1.1, 1.4, { x: 4, z: 2, ry: 0.7 });
    b.collideBox(1.8, 3.4, 1.8, { x: -3 }).collideBox(1.8, 2.2, 1.8, { x: 1.2, z: 1.2 });
    b.sign('Theodosius Takı · 393', 2.2, 0.4, { y: 0.35, z: -3.3, background: '#3b3226', color: '#f3e6c4' });
  },
} satisfies LandmarkBuilder;
