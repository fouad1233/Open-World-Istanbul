import type { LandmarkBuilder, Vec2, Vec3 } from '@contracts';
import { wallFountain } from '@kit/ottoman/index.ts';

/**
 * Bereketzade Fountain, 1732, since the 1950s against the last piece of the Genoese wall. Origin: middle of the back, -Z looks to the tower.
 * The wall behind it comes from the map. Size estimated: 4.3 m wide, 4.9 m high.
 */
const W = 4.3, H = 4.4, D = 0.9;

/** Bowl of fruit in a shallow pointed panel, the ornament of the Tulip period. */
function panel(b: Parameters<LandmarkBuilder['build']>[0], x: number, y: number, w: number, h: number): void {
  const arch: Vec2[] = [[w / 2, 0], [w / 2, h * 0.75], [w * 0.28, h * 0.93], [0, h], [-w * 0.28, h * 0.93], [-w / 2, h * 0.75], [-w / 2, 0]];
  b.at(x, y, -D, () => {
    b.mat('marble', '#c9c1b0').polygon(arch.map(([px, py]): Vec3 => [px, py, -0.015]));
    b.mat('marble', '#f0eadc');
    for (let i = 0; i < arch.length - 1; i++) b.tube([[arch[i]![0], arch[i]![1], -0.03], [arch[i + 1]![0], arch[i + 1]![1], -0.03]], 0.028, { segments: 5 });
    b.at(0, h * 0.24, -0.05, () => {
      b.lathe([[0.03, 0], [0.09, 0.02], [0.03, 0.08], [0.15, 0.2], [0.17, 0.23]], { segments: 10, caps: false });
      b.mat('gold', '#c9a24a');
      for (const [px, py] of [[-0.09, 0.27], [0.09, 0.27], [0, 0.29], [-0.05, 0.38], [0.05, 0.38], [0, 0.47]] as Vec2[]) b.sphere(0.058, { x: px, y: py, segments: 6 });
    });
  });
}

export default {
  build(b) {
    // Step and body: the wall behind is not quite straight, so the sides run back into it.
    b.mat('marble-grey', '#a9a294').box(W + 0.7, 0.16, 2.2, { z: -0.9 });
    b.at(0, 0.16, 0, () => {
      b.mat('marble', '#d9d1c0').box(W, H + 0.35, 1.1, { z: 0.55, skip: 'f' });
      wallFountain(b, { w: W, h: H });
      if (b.detail) b.mirrorX(() => { panel(b, 1.9, 0.75, 0.42, 1.2); panel(b, 1.9, 2.2, 0.42, 1); });
    });
    b.light([0, 3.2, -2.4], { color: '#ffd9a0', intensity: 25, range: 7, when: 'night' });
    b.anchor('photo.1', [0, 0, -5], Math.PI);
  },
} satisfies LandmarkBuilder;
