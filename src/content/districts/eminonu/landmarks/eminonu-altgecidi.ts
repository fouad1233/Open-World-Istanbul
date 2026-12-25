import type { LandmarkBuilder } from '@contracts';

/** Entrance house: width, depth, height of the walls. */
const W = 6.4, D = 4.2, H = 3;
/** Way to the other mouth, which looks back at this one: under the tram and the coast road, plus three steps out. */
const ACROSS = -76.4;

/**
 * One of the two mouths of the pedestrian underpass between the square and the ferries: a small house of granite and frosted glass over the stairs.
 * The passage itself is a fade: press at the doors, come out on the other side (the ground of the map has no holes, so the stairs cannot be shown).
 * Origin: middle of the doors; −Z = into the house, people come from +Z.
 */
export default {
  build(b) {
    const mid = -D / 2;
    b.mat('metal-painted', '#e8eaea').box(W + 1.6, 0.28, D + 2.6, { y: H, z: mid + 0.7, bevel: b.detail ? 0.06 : 0 });
    if (b.lod === 2) return void b.mat('glass-dark').box(W, H, D, { z: mid });
    b.mat('granite', '#a9a7a2').box(W + 0.4, 1.4, D + 0.4, { y: -1, z: mid, skip: 'b' }).box(W, H - 0.4, 0.3, { y: 0.4, z: -D + 0.15 });
    b.mat('plaza-stone').box(W, 0.02, 1.4, { y: 0.4, z: -0.5 });
    b.solid(() => void b.mat('granite').box(3.6, 0.4, 1.2, { y: -0.2, z: 0.8 }).box(3.6, 0.4, 0.6, { y: 0, z: 0.5 }));
    b.collideBox(W, H, D, { z: mid });
    for (const s of [1, -1]) {
      b.mat('glass-lit', '#dfeef0').box(0.06, H - 0.7, D - 0.5, { x: s * (W / 2 - 0.05), y: 0.5, z: mid });
      b.mat('glass-lit', '#dfeef0').box((W - 3.4) / 2, H - 0.7, 0.06, { x: s * (W + 3.4) / 4, y: 0.5, z: -0.05 });
      // Double doors with long handles.
      b.mat('glass-dark').box(1.6, 2.3, 0.05, { x: s * 0.82, y: 0.42, z: -0.12 }).mat('steel').box(0.05, 1.3, 0.06, { x: s * 0.16, y: 0.95, z: -0.04 });
      b.mat('steel').box(0.14, H, 0.14, { x: s * (W / 2 + 0.2), z: 1.5 }).collideBox(0.14, H, 0.14, { x: s * (W / 2 + 0.2), z: 1.5 });
    }
    b.mat('steel');
    for (const x of [-W / 2, -1.68, 0, 1.68, W / 2]) b.box(0.09, H - 0.4, 0.1, { x, y: 0.4, z: -0.05 });
    for (const y of [0.4, 2.75]) b.box(W, 0.1, 0.1, { y, z: -0.05 });
    b.mat('lamp').box(W - 1.4, 0.04, 0.2, { y: H - 0.04, z: 0.9 });
    b.sign('ALTGEÇİT', 3.6, 0.6, { y: H + 0.3, z: 1.95, ry: Math.PI, background: '#1d4f9c', color: '#ffffff', glow: 0.6 });
    b.sign('VAPUR · TRAMVAY · MEYDAN', 3.2, 0.26, { y: 2.45, z: 0.02, ry: Math.PI, background: '#1d4f9c', color: '#ffffff' });
    b.light([0, 2.7, 1], { color: '#fff0d8', intensity: 160, range: 12, when: 'night' });
    b.anchor('door.main', [0, 0, 1.6]);
  },
  live(ctx, site) {
    const [x, y, z] = site.toWorld([0, 0, 1]);
    const off = ctx.services.tryGet('interaction')?.add({
      id: `${site.id}.pass`, position: { x, y, z }, radius: 2.4,
      prompt: { tr: 'Altgeçitten karşıya geç', en: 'Take the underpass to the other side' },
      async use(game) {
        const [toX, , toZ] = site.toWorld([0, 0, ACROSS]);
        await game.services.tryGet('player')?.teleport({ x: toX, z: toZ }, site.yaw);
      },
    });
    return { dispose: () => off?.() };
  },
} satisfies LandmarkBuilder;
