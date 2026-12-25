import type { LandmarkBuilder, Vec2 } from '@contracts';
import { archFrame, type Surface } from '@kit/church/shapes.ts';
import { cornice, tiledRoof } from '@kit/houses/index.ts';
import { inscription, ironGrille, lantern } from '@kit/ottoman/index.ts';
import { band, bayPlaces, windows } from './parts/elevation.ts';

/**
 * Gate house of the Mevlevi lodge on Galip Dede Street, 1819: library above, the grilles of the fountain room beside an arched passage that leads to
 * the silent garden. Origin: middle of the footprint of the map, -Z looks west to the street. Height estimated.
 */
const W = 9.8, D = 10.4, H = 8.6, GATE = { x: -2.6, w: 2.7, h: 3.7 }, LOW = 4.7;
const STONE: Surface = ['limestone', '#d3c7ae'], TRIM: Surface = ['limestone-pale', '#e6dfcd'];
const PLAN: Vec2[] = [[W / 2, -D / 2], [-W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]];

export default {
  build(b) {
    const right = GATE.x + GATE.w / 2, left = GATE.x - GATE.w / 2;
    for (const [from, to] of [[right, W / 2], [-W / 2, left]] as const) b.mat(...STONE).box(to - from, LOW, D, { x: (from + to) / 2, skip: 'b' }).collideBox(to - from, LOW, D, { x: (from + to) / 2 });
    b.mat(...STONE).box(W, H - LOW, D, { y: LOW }).collideBox(W, H - LOW, D, { y: LOW });
    b.at(0, H, 0, () => tiledRoof(b, { w: W, d: D, eave: 0.8, h: 2, old: true }));
    windows(b, { w: 1.1, h: 2.2, head: 'round', trim: TRIM, joinery: '#6f5138' }, [...bayPlaces(PLAN[0]!, PLAN[1]!, 4, [LOW + 0.85]), ...bayPlaces(PLAN[2]!, PLAN[3]!, 4, [LOW + 0.85])]);
    band(b, TRIM, PLAN, LOW, [[0, -0.16], [0.2, -0.05], [0.2, 0.12], [0, 0.18]]);
    if (b.lod === 2) return;
    b.at(0, H - 0.4, 0, () => cornice(b, { plan: PLAN, style: 'plain', out: 0.4, h: 0.4, color: '#e6dfcd' }));
    b.mat('paving-slab', '#c9bfa9').box(GATE.w, 0.05, D, { x: GATE.x, skip: 'b' });
    b.at({ x: GATE.x, z: -D / 2 - 0.02 }, () => {
      b.mat('marble');
      archFrame(b, GATE.w, GATE.h, 'round', 0.45, 0.28);
      b.at(0, GATE.h + 0.5, -0.12, () => inscription(b, 3.2, 0.5, { y: 0, z: 0 }));
      if (b.detail) for (const s of [-1, 1]) b.at({ x: s * (GATE.w / 2 - 0.06), z: 1.2, ry: Math.PI / 2 }, () => b.mat('wood-dark', '#4d3524').box(1.25, 3, 0.08));
    });
    // The fountain room gives water to the street through its grilles.
    b.at({ x: 2.1, z: -D / 2 - 0.02 }, () => {
      b.mat('marble').box(5, 0.95, 0.14, { z: -0.05, skip: 'bk' });
      const bays = [-1.6, 0, 1.6].map((x) => ({ x, y: 1.05, z: 0, ry: 0 }));
      windows(b, { w: 1.15, h: 2.7, head: 'round', trim: TRIM, joinery: '#4b4438' }, bays);
      if (b.detail) for (const q of bays) b.at(q.x, q.y, -0.09, () => ironGrille(b, 1.15, 2.1));
    });
    b.light([GATE.x, 3.2, -1], { color: '#ffd9a0', intensity: 25, range: 8, when: 'night' });
    if (!b.detail) return;
    lantern(b, GATE.x, 3.1, 0, LOW);
    b.anchor('lean.1', [0.2, 0, -D / 2 - 0.4]).anchor('photo.1', [GATE.x, 0, -D / 2 - 3.2], Math.PI);
  },
} satisfies LandmarkBuilder;
