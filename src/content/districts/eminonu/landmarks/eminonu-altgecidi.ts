import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/** Pit: depth, clear width, length of the stair, landing in front of the doors. The ground above it is lowered in district.json. */
const DEEP = 3.6, WIDE = 4.4, RUN = 7.2, LANDING = 2.2;
/** Way to the other mouth, which looks back at this one: under the tram and the coast road, plus two steps out. */
const ACROSS = -75.4;

/**
 * One of the two mouths of the pedestrian underpass between the square and the ferries, with a glass roof and a tiled stair. The passage itself is a fade: press at the doors, come out on the other side.
 * Origin: middle of the top step; −Z = the way the stair goes down.
 */
export default {
  build(b) {
    if (b.lod === 2) return void b.mat('metal-painted', '#e8eaea').box(WIDE + 1.2, 0.3, RUN + 3, { y: 2.9, z: -RUN / 2 });
    const end = -RUN - LANDING, steps = 22;
    b.at({ z: -RUN, y: -DEEP }, () => void b.mat('granite', '#a9a7a2').solid(() => b.stairs(WIDE, DEEP / steps, RUN / steps, steps)));
    b.solid(() => void b.mat('terrazzo').box(WIDE, 0.2, LANDING, { y: -DEEP - 0.2, z: end + LANDING / 2 }));
    // Walls hide the cut in the ground; above it they are parapets.
    for (const s of [1, -1]) {
      b.mat('tile-white', '#dfe7e6').box(0.35, DEEP + 1.05, RUN + LANDING, { x: s * (WIDE / 2 + 0.17), y: -DEEP, z: end / 2 }).collideBox(0.35, DEEP + 1.05, RUN + LANDING, { x: s * (WIDE / 2 + 0.17), y: -DEEP, z: end / 2 });
      b.mat('granite').box(0.55, 0.12, RUN + LANDING + 0.4, { x: s * (WIDE / 2 + 0.17), y: 1.05, z: end / 2 });
      b.mat('glass').box(0.03, 1.5, RUN + LANDING - 0.4, { x: s * (WIDE / 2 + 0.17), y: 1.2, z: end / 2 });
      if (b.detail) b.mat('steel').tube([[s * (WIDE / 2 - 0.12), 0.95, 0], [s * (WIDE / 2 - 0.12), 0.95 - DEEP, -RUN], [s * (WIDE / 2 - 0.12), 0.95 - DEEP, end + 0.3]], 0.03);
    }
    b.mat('tile-white', '#dfe7e6').box(WIDE + 0.7, DEEP + 1.05, 0.35, { y: -DEEP, z: end - 0.17 }).collideBox(WIDE + 0.7, DEEP + 1.05, 0.35, { y: -DEEP, z: end - 0.17 });
    b.mat('glass-lit', '#fff0d0').box(WIDE - 0.8, 2.4, 0.06, { y: -DEEP + 0.05, z: end + 0.04 }).mat('steel');
    for (const x of [-1.8, -0.9, 0, 0.9, 1.8]) b.box(0.07, 2.5, 0.09, { x, y: -DEEP, z: end + 0.06 });
    roof(b, end);
    b.light([0, -0.9, -RUN], { color: '#fff0d8', intensity: 160, range: 12 });
    b.anchor('door.main', [0, 0, 1]);
  },
  live(ctx, site) {
    const [x, y, z] = site.toWorld([0, -DEEP, -RUN - LANDING / 2]);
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

function roof(b: ModelBuilderApi, end: number): void {
  for (const z of [0.4, end / 2, end]) for (const s of [1, -1]) b.mat('steel').box(0.14, 2.9, 0.14, { x: s * (WIDE / 2 + 0.17), z });
  b.mat('metal-painted', '#e8eaea').box(WIDE + 1.4, 0.2, -end + 2, { y: 2.9, z: end / 2 + 0.3 }).mat('lamp').box(WIDE - 1, 0.04, 0.2, { y: 2.86, z: -1 }).box(WIDE - 1, 0.04, 0.2, { y: 2.86, z: -5 });
  b.sign('ALTGEÇİT', 3.4, 0.6, { y: 2.95, z: 1.42, ry: Math.PI, background: '#1d4f9c', color: '#ffffff', glow: 0.6 });
}
