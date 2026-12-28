import type { LandmarkBuilder, Vec2 } from '@contracts';
import { body, rect } from './parts/body.ts';
import { bays, DARK_FRAME, fields, over, plain, type Dress } from './parts/dress.ts';
import type { Skin } from './parts/front.ts';
import { hut, plant, solar } from './parts/roof.ts';

/**
 * Faculty of Engineering: white stone slabs, dark red granite at the plinth and the western corners, dark glass between white piers, a courtyard.
 * Origin: middle of the footprint; -Z looks north-north-east to the car park. Plan: OpenStreetMap; heights and faces after an aerial photograph of 2026.
 */
const PLAN: readonly Vec2[] = [[-24.9, -34.1], [30.2, -34.1], [30.2, 34.1], [-24.2, 34.1], [-24.2, 6.8], [-30.2, 6.8], [-30.2, -10.6], [-24.9, -10.6]];
const COURT = rect(4, 0, 24, 15);

const WHITE: Skin = ['limestone-smooth', '#dfe0dc'], RED: Skin = ['granite', '#6b3029'], JOINT: Skin = ['concrete', '#b3b4b0'];
const LEVELS = [1.7, 5.6, 9.5];

/** White slabs with their joints on a red foot. */
const slabs: Dress = plain(WHITE, [[0, 1.2, RED], ...Array.from({ length: 10 }, (_, i) => [2.4 + i * 1.2, 0.035, JOINT] as const)]);
const granite: Dress = plain(RED);
/** Recess with the stairs: small windows between slabs that carry nothing. */
const stairs: Dress = bays({ wall: WHITE, every: 3.4, pier: 0, from: 0.3, to: 12, slab: 0.45, deep: 1.1, glazing: { grid: [3, 2] } });
const glass: Dress = over(
  bays({ wall: WHITE, every: 7.2, pier: 0.8, from: 1.7, to: 13.1, slab: 1.1, slabs: ['concrete', '#8f918f'], deep: 0.7, glazing: { grid: [5, 3], frame: DARK_FRAME } }),
  (f) => f.skin(RED).block(0, 0, f.w, 1.2, 0.12),
);
/** Tall window in a red frame beside the granite corner. */
const box: Dress = over(bays({ wall: RED, every: 6, pier: 0, from: 4.9, to: 12.4, margin: 0.9, slab: 0, deep: 0.35, glazing: { grid: [5, 5] } }), (f) => f.b.lod < 2 && f.skin(RED).frame(0.9, 4.9, f.w - 0.9, 12.4, 0.7, 0.45));
const quiet: Dress = bays({ wall: WHITE, every: 5.8, pier: 1.3, from: 2.6, to: 12.6, slab: 1.9, slabs: WHITE, deep: 0.3, margin: 1.2, glazing: { grid: [4, 1] } });

const door: Dress = (f) => {
  const u = f.w / 2;
  f.skin(DARK_FRAME).block(u - 4.2, 3.3, u + 4.2, 3.7, 2.6);
  if (f.b.lod === 2) return;
  f.b.mat('glass-lit');
  f.rect(u - 3.4, 0.35, u + 3.4, 3.2, 0.1);
  f.skin(DARK_FRAME).block(u - 3.6, 0.3, u - 3.4, 3.3, 0.2).block(u + 3.4, 0.3, u + 3.6, 3.3, 0.2);
  for (const k of [-1.7, 0, 1.7]) f.block(u + k - 0.05, 0.3, u + k + 0.05, 3.3, 0.18);
  f.stand(u, 0, (b) => {
    b.mat('granite', '#8b5a51').stairs(9, 0.15, 0.32, 2, { z: -0.7 - 2.4 });
    b.solid(() => b.box(9, 0.3, 2.5, { z: -1.25 }));
    b.mat('stucco-white', '#e4e3dd');
    b.text('MÜHENDİSLİK FAKÜLTESİ', 0.46, { y: 3.95, z: -0.12, depth: 0.05 });
    b.light([0, 3, -2.2], { color: '#ffe6bd', intensity: 90, range: 14, when: 'night' }).anchor('door.main', [0, 0.3, -1.6], Math.PI);
  });
};

export default {
  build(b) {
    const roof = body(b, {
      plan: PLAN, courts: [COURT], raised: LEVELS[0], storeys: [3.9, 3.9, 3.9], parapet: 1.1, wall: slabs, coping: WHITE,
      edges: {
        0: fields([12, slabs], [4, stairs], [2.5, slabs], [0, glass], [6.8, box], [5, granite]),
        2: over(fields([5, granite], [6, box], [0, glass], [9, slabs]), door),
        1: fields([4, slabs], [0, quiet], [4, slabs]),
        5: granite, 4: granite, 6: granite,
        7: fields([0, quiet], [4, granite]), 3: fields([4, granite], [0, quiet]),
      },
      court: bays({ wall: WHITE, every: 4.6, pier: 1.5, from: 2.7, to: 12.4, slab: 2.2, slabs: WHITE, deep: 0.25, glazing: { grid: [4, 1] } }),
    });
    for (const [x, z, w, d] of [[-17.5, -21, 9, 21], [13, -21, 22, 18], [23.6, 1, 9, 22], [-17.5, 21, 9, 22], [10, 22, 26, 17], [-27, -2, 4.6, 15]] as const) solar(b, w, d, { x, y: roof, z });
    hut(b, 5, 3, 8, { x: -11, z: 1, y: roof });
    hut(b, 3.6, 3.4, 4.4, { x: -4, z: 13.5, y: roof });
    hut(b, 3.6, 3.4, 4.4, { x: 22, z: -11, y: roof });
    plant(b, { x: -6, z: -14, y: roof }, 6, 2);
    plant(b, { x: -5, z: 19, y: roof }, 6, 2);
  },
} satisfies LandmarkBuilder;
