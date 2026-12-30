import type { LandmarkBuilder } from '@contracts';
import { body, rect } from './parts/body.ts';
import { bays, fields, over, plain, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import type { Skin } from './parts/front.ts';
import { BLACK, WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Kelebek café: glass walls under a wide white slab on thin posts, above it a band of windows and a golden brown edge, a terrace with a tent. Origin: middle of the
 * footprint; -Z looks to the stream road. Plan: OpenStreetMap; faces after photographs of the university and, on the
 * garden side, a film of the owner of the game (December 2026). The butterfly of the sign is left out.
 */
const COPPER: Skin = ['metal-painted', '#b27a3e'];
const glass: Dress = bays({ wall: WHITE, every: 3, pier: 0.3, piers: COPPER, from: 0.12, to: 3.1, slab: 0, deep: 0.2, glazing: { grid: [2, 1], frame: BLACK, tint: '#33424a' } });

export default {
  build(b) {
    const low = body(b, { plan: rect(0, 0, 20.9, 11.8), storeys: [3.3], parapet: 0, wall: plain(WHITE), sides: { front: over(glass, (f) => doorway(f, { w: 2.4, h: 2.4, d: 0.1, main: true })), left: glass, right: glass, back: fields([5.5, plain(WHITE)], [0, glass]) } });
    b.solid(() => b.mat(...WHITE).box(24.8, 0.42, 18.6, { y: low, z: -0.3 }));
    body(b, { plan: rect(1, 0.6, 17.6, 10.4), y: low + 0.42, storeys: [2.6], parapet: 0.25, coping: COPPER, wall: over(plain(COPPER), (f) => {
      f.skin(WHITE).rect(0, 0, f.w, 1.1, 0.03);
      f.b.mat('window', '#33424a');
      f.rect(0.6, 0.3, f.w - 0.6, 0.85, 0.05);
    }) });
    b.solid(() => b.mat('granite', '#a8988c').box(24, 0.12, 6.4, { z: -9 }));
    if (b.lod < 2) for (const x of [-11, -3.8, 3.8, 11]) {
      b.mat(...BLACK).cylinder(0.09, low, { x, z: -9.2, segments: 8 });
      b.collideCylinder(0.09, low, { x, z: -9.2 });
    }
    if (b.lod < 2) for (const x of [-11.6, -5.8, 0, 5.8, 11.6]) {
      b.mat(...WHITE_METAL).cylinder(0.06, low, { x, z: 8.6, segments: 8 });
      b.collideCylinder(0.08, low, { x, z: 8.6 });
    }
    if (!b.detail) return;
    b.at(1, low + 1.42, -4.65, () => b.mat(...WHITE_METAL).text('KELEBEK', 1.05, { depth: 0.08 }));
    b.at(1, low + 1.06, -4.65, () => b.text('KAFE & RESTORAN', 0.26, { depth: 0.04 }));
    for (const x of [-8.4, -4.6, 4.4, 8.2]) for (const z of [-7, -9.9]) table(b, x, z);
    // White tent on four masts beside the house.
    b.at(-16.5, 0, -4, () => {
      b.mat('canvas-awning', '#efece2');
      const [h, r] = [3.1, 3.4];
      for (let i = 0; i < 4; i++) b.at({ ry: (i * Math.PI) / 2 }, () => {
        b.tri([r, h, -r], [-r, h, -r], [0, h + 1.9, 0]).tri([-r, h, -r], [r, h, -r], [0, h + 1.9, 0]);
        b.mat('metal-painted', '#dfdfda').cylinder(0.06, h, { x: r, z: -r, segments: 6 }).mat('canvas-awning', '#efece2');
      });
    });
    b.light([0, 2.9, -8], { color: '#ffdca6', intensity: 130, range: 14, when: 'night' });
  },
} satisfies LandmarkBuilder;

function table(b: Parameters<LandmarkBuilder['build']>[0], x: number, z: number): void {
  b.at(x, 0.12, z, () => {
    b.mat('wood-light', '#a5784f').box(0.8, 0.04, 0.8, { y: 0.71 }).mat(...BLACK).cylinder(0.04, 0.71, { segments: 6 });
    for (const s of [-1, 1]) b.mat('wood-dark').box(0.42, 0.05, 0.42, { x: s * 0.75, y: 0.43 }).box(0.05, 0.42, 0.42, { x: s * 0.95, y: 0.46 }).mat(...BLACK).box(0.36, 0.43, 0.36, { x: s * 0.75, skip: 'tb' });
  });
}
