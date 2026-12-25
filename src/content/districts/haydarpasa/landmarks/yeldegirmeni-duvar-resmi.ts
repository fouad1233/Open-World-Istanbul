import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/** An old Yeldeğirmeni apartment house with a painted side wall: a cormorant over waves and a red sun. The painting is ours.
 *  Origin: middle of the house; −Z is the street front, the murals are on both side walls. */
const W = 12.6, D = 13, H = 15.4;

function mural(b: ModelBuilderApi): void {
  const paint = (c: string, pts: ReadonlyArray<readonly [number, number]>, z: number): void => { b.mat('plastic', c).polygon(pts.map(([x, y]) => [x, y, z] as const).reverse()); };
  const disc = (c: string, x: number, y: number, r: number, z: number): void => paint(c, Array.from({ length: 18 }, (_, i) => [x + Math.cos((i / 18) * 6.283) * r, y + Math.sin((i / 18) * 6.283) * r] as const), z);
  paint('#2f8f9d', [[-6, 0.4], [6, 0.4], [6, 15], [-6, 15]], -0.02);
  disc('#e8573c', 2.4, 11.4, 2.6, -0.04);
  for (const [row, colour] of ['#1d5c73', '#f1e6cf', '#1d5c73'].entries()) {
    const y = 4.4 - row * 1.3;
    paint(colour, [[-6, 0.4], [6, 0.4], [6, y], [4, y + 0.9], [2, y], [0, y + 0.9], [-2, y], [-4, y + 0.9], [-6, y]], -0.05 - row * 0.01);
  }
  paint('#17181c', [[-3.6, 4.4], [-0.4, 4.6], [1.6, 7], [0.8, 10], [-0.6, 11.4], [-0.3, 12.6], [-1.3, 13.4], [-2.3, 12.8], [-1.9, 11.4], [-2.8, 9]], -0.09);
  paint('#f0b33c', [[-2.1, 13.1], [-4.9, 12.3], [-2.2, 12.4]], -0.1);
  paint('#3d4550', [[-1.6, 9.8], [0.5, 8.4], [3.8, 5], [0.4, 6], [-1.6, 7.6]], -0.11);
  disc('#f6f1e4', -1.35, 12.85, 0.2, -0.12);
}

export default {
  build(b) {
    b.mat('plaster-worn', '#d9a47e').box(W, H, D);
    b.collideBox(W, H, D);
    b.mat('limestone-pale').box(W + 0.5, 0.35, D + 0.5, { y: H });
    b.mat('roof-tile-old').roof('hip', W + 0.3, D + 0.3, 2.2, { y: H + 0.35 });
    for (const s of [-1, 1]) b.at({ x: s * (W / 2 + 0.02), ry: (-s * Math.PI) / 2 }, mural);
    if (b.lod === 2) return;
    // Street front: a bay window over the door, shutters and a small shop.
    b.mat('plaster', '#e8c9a8').box(4.2, 10.2, 0.9, { y: 4.2, z: -D / 2 - 0.4 });
    for (let f = 0; f < 4; f++) for (const x of [-4.4, -1, 1, 4.4]) {
      const y = 1.1 + f * 3.55, z = -D / 2 - (Math.abs(x) < 2 && f > 0 ? 0.87 : 0.03);
      if (f === 0 && Math.abs(x) < 2) continue;
      b.mat('wood-painted', '#f1ead9').box(1.35, 2.15, 0.06, { x, y, z });
      b.mat(f % 2 ? 'glass-dark' : 'glass-lit').box(1.1, 1.9, 0.06, { x, y: y + 0.12, z: z - 0.03 });
    }
    b.mat('wood-dark').box(1.6, 2.8, 0.15, { z: -D / 2 });
    b.anchor('photo.1', [-14, 0, 0], -Math.PI / 2);
  },
} satisfies LandmarkBuilder;
