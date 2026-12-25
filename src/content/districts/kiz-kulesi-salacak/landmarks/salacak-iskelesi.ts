import type { LandmarkBuilder } from '@contracts';
import { boardingRamp, coinTelescope, nameBoard, pierDeck, turnstiles, waitingBench } from '@kit/waterfront/index.ts';

const SEA = 1.7;

/**
 * Small pier from which the boats to the Maiden's Tower leave: narrow gangway on piles, landing head, ticket house of white steel and glass.
 * The origin is the edge of the quay in the axis of the gangway, -Z looks to the sea (232 degrees), y = 0 is the quay.
 */
export default {
  build(b) {
    b.at(0, 0, -7, () => pierDeck(b, { w: 3.4, d: 14.8, sea: SEA, fenders: '', bollards: false, style: 'timber' }));
    b.at(0, 0, -17.1, () => pierDeck(b, { w: 15, d: 5.6, sea: SEA, fenders: 'n', style: 'timber' }));
    b.mat('paving-slab', '#cbc4b6').box(17, 0.04, 9, { z: 4.4 }).mat('concrete', '#b5afa2').box(17, 3.4, 0.8, { y: -3.44, z: 0.3 });
    // Ticket house, open towards the gangway.
    b.at(-5, 0, 4.4, () => {
      const w = 6, d = 3.6, h = 2.9;
      b.collideBox(w, h, d);
      b.mat('stucco-white', '#eef0ee').box(w, 0.9, d);
      b.mat('glass').box(w - 0.1, h - 1.2, d - 0.1, { y: 0.9 });
      b.mat('metal-painted', '#1f5273').box(w + 1.4, 0.28, d + 1.6, { y: h - 0.3 }).box(w + 0.1, 0.12, d + 0.1, { y: 0.88 });
      for (const x of [-w / 2, -w / 6, w / 6, w / 2]) for (const z of [-d / 2, d / 2]) b.box(0.09, h, 0.09, { x, z });
      if (b.lod === 2) return;
      b.at(0, h + 0.05, -d / 2 - 0.7, () => nameBoard(b, 'SALACAK', { w: 3.4, h: 0.6 }));
      b.at({ y: h + 0.05, z: d / 2 + 0.7, ry: Math.PI }, () => nameBoard(b, 'SALACAK - KIZ KULESİ', { w: 5.4, h: 0.5 }));
      b.light([0, h - 0.5, -d / 2 - 0.4], { color: '#ffe0b0', intensity: 70, range: 9, when: 'night' });
      if (b.detail) b.at({ x: 0.2, z: -d / 2 - 0.5 }, () => waitingBench(b, { w: 3, anchor: 'sit' }));
    });
    b.light([0, 3.2, -16.5], { color: '#ffe0b0', intensity: 80, range: 11, when: 'night' });
    b.mat('metal-painted', '#1f5273').box(0.1, 3.3, 0.1, { x: 2.4, z: -14.8 }).box(0.5, 0.08, 0.2, { x: 2.4, y: 3.3, z: -14.8 });
    if (b.lod === 2) return;
    b.mat('white');
    for (const s of [1, -1]) b.balustrade([[s * 1.6, 0, 0], [s * 1.6, 0, -14.2]], { style: 'bars', h: 1.05, step: 0.4, post: 2.2 });
    b.at(0, 0, 1.6, () => turnstiles(b, { count: 2 }));
    if (!b.detail) return;
    b.at(3, 0, -19.8, () => boardingRamp(b, { name: 'gangway', tilt: -0.1 }));
    b.at({ x: 6, z: 1.2 }, () => coinTelescope(b));
    b.anchor('pier.1', [0, 0, -19.4], 0).anchor('fishing.1', [-6.4, 0, -19.4], 0).anchor('fishing.2', [7, 0, -16.6], -Math.PI / 2).anchor('photo.1', [-3.6, 0, -19.4], 0.4).anchor('queue.1', [0, 0, 2.6], 0);
  },
} satisfies LandmarkBuilder;
