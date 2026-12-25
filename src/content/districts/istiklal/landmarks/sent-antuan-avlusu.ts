import type { LandmarkBuilder } from '@contracts';
import { courtGate, windowSet } from '@kit/church/index.ts';
import { SURF, bays, use } from '@kit/church/shapes.ts';
import { BRICK } from './parts/antuan-front.ts';
import { drawProp } from '@kit/props/index.ts';

/**
 * St Anthony Apartments on İstiklal: two brick houses with a tall pointed arch between them, behind it the court of the church with the statue of
 * Pope John XXIII, who preached here as Archbishop Roncalli. Origin: middle of the arch; -Z looks to İstiklal, the court runs 24 m towards +Z.
 */
export default {
  build(b) {
    courtGate(b, { width: 38, h: 21, depth: 9, gate: 5.4, brick: BRICK });
    // The southern house reaches further back.
    b.at(-12.4, 0, 9.4, () => {
      use(b, BRICK).box(13, 19.5, 10.4, { skip: 'b' }).mat('roof-felt').box(12.6, 0.1, 10, { y: 19.5 }).collideBox(13, 19.5, 10.4);
      if (b.lod < 2) for (const [ry, len] of [[-Math.PI / 2, 10.4], [Math.PI, 13]] as const) b.at({ x: ry === Math.PI ? 0 : 6.5, z: ry === Math.PI ? 5.2 : 0, ry }, (c) => {
        for (let f = 0; f < 4; f++) windowSet(c, { w: 1.2, h: 2.6, head: 'segmental', trim: SURF.pale, bars: [2, 2] }, bays(len, 3).map((x) => ({ x, y: 1.6 + f * 4.6 })));
      });
    });
    if (b.lod === 2) return;
    b.at(6.4, 0, 17, () => {
      b.mat('granite', '#8d8a86').box(1.7, 0.3, 1.7, { bevel: 0.03 }).box(1.1, 1.7, 1.1, { y: 0.3, bevel: 0.04 }).collideBox(1.7, 2, 1.7);
      // The pope as a simple bronze figure: robe, cape, blessing arm, skull cap.
      b.mat('copper-green', '#54614f').lathe([[0.46, 2], [0.4, 2.5], [0.3, 3.1], [0.34, 3.35], [0.2, 3.55], [0.09, 3.6]], { segments: 14 }).lathe([[0.44, 2.72], [0.36, 3.2], [0.28, 3.5], [0.1, 3.58]], { segments: 14 });
      b.sphere(0.15, { y: 3.74, segments: 10 }).dome(0.13, { y: 3.8, rise: 0.09, segments: 8 }).tube([[0.28, 3.35, 0], [0.5, 3.15, -0.2], [0.42, 3.55, -0.4]], 0.075).tube([[-0.28, 3.35, 0], [-0.45, 2.95, -0.1], [-0.2, 2.85, -0.36]], 0.075);
      b.sign('PAPA XXIII. IOANNES', 0.9, 0.22, { y: 1.2, z: -0.57, background: '#5f5a52', color: '#e9d9a8', font: 'serif' });
    });
    if (!b.detail) return;
    for (const [id, x, z, ry] of [['bench-iron', -6.6, 18, -Math.PI / 2], ['bench-iron', -6.6, 22, -Math.PI / 2], ['flower-pots', 4, 7.5, 0], ['flower-pots', -4, 7.5, 0], ['lamp-park', 7, 11, 0], ['lamp-park', 7, 24, 0], ['candle-stand', 3.2, 26, 0]] as const) drawProp(b, id, { x, z, ry });
  },
} satisfies LandmarkBuilder;
