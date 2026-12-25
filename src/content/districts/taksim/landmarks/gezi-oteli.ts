import type { LandmarkBuilder, Vec2 } from '@contracts';
import { FACADES, rectPlan, tower } from '@kit/towers/index.ts';
import { alongOutline } from './parts/outline.ts';

/**
 * The hotel slab behind Gezi Park (1975), 23 storeys over a jagged base. Origin: middle of the base on the level of the park; the model is not turned (-Z = north),
 * the slab in it looks west over the park. Outline of the base from the map, height from its silhouette.
 */
const BASE: readonly Vec2[] = [[-50, 6], [-50, 11], [-43, 27], [-46, 31], [-42, 36], [-33, 37], [-33, 44], [-27, 45], [-22, 40], [-9, 52], [-1, 51], [17, 65], [23, 48], [26, 43], [38, 7], [45, 3], [40, -1], [56, -51], [20, -33], [13, -43], [7, -41], [-23, -66], [-29, -37], [-38, -15], [-43, -1]];
const ROOF = 8, DEEP = 13, STONE = '#d3c6b1';

export default {
  build(b) {
    b.mat('travertine', STONE).extrude([...BASE], ROOF + DEEP, { y: -DEEP }).mat('grass').extrude(BASE.map(([x, z]) => [x * 0.96, z * 0.96] as const), 0.1, { y: ROOF, caps: 'top' });
    alongOutline(b, BASE, (c, { length }) => {
      if (c.lod === 2 || length < 5) return;
      for (const y of c.detail ? [-6, -2, 1, 4.6] : [1, 4.6]) c.mat('curtain-wall', '#7d8d90').box(length - 1, 2.2, 0.16, { y, skip: 'k' });
      c.mat('stucco-white', '#e6ddcc').box(length + 0.2, 0.6, 0.5, { y: ROOF - 0.2 });
    });
    b.collideBox(66, ROOF + DEEP, 70, { y: -DEEP, x: -4, z: 3 });
    b.at({ x: 2, y: ROOF, z: 0, ry: 1.31 }, () => {
      const facade = { ...FACADES.bands, glass: '#55676c', belts: { h: 1.35, d: 0.5, mat: 'travertine', tint: STONE }, uprights: { every: 2, w: 0.35, d: 0.45, mat: 'travertine', tint: STONE }, rooms: [2, 2] as const };
      const gable = { ...FACADES.blank, closed: { mat: 'travertine', tint: STONE } };
      const t = tower(b, { plan: rectPlan(58, 19), floors: 22, floorHeight: 3.2, facade, sides: { left: gable, right: gable }, lobby: false, crown: 'flat', mechanical: [] });
      if (b.lod < 2) b.at(0, t.roof + 1.6, -9, (c) => c.mat('lamp', '#ffd48a').text('OTEL GEZİ', 3, { depth: 0.35 })).mat('steel').box(30, 0.25, 0.25, { y: t.roof + 1.4, z: -8.8 }).box(30, 1.5, 0.12, { y: t.roof, z: -8.8 });
    });
  },
} satisfies LandmarkBuilder;
