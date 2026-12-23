import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { edges, rectPlan } from '@kit/houses/index.ts';
import { archRing, Parts } from '@kit/ottoman/index.ts';
import { grandStairs, iftarBower, stoneBalustrade, tileKiosk, TOPKAPI } from '@kit/palace/index.ts';
import { porch } from './parts/porch.ts';

/** Marble terrace, walked around from the outside; the slope to Gülhane falls away on +X and +Z. */
const TERRACE: readonly Vec2[] = [[13.4, -36], [-34, -36], [-34, -22], [-14, -22], [-14, 12.6], [13.4, 12.6]];
const FOOT = 14, POOL = { x: -6.5, z: -25.6, w: 11, d: 7 };

/**
 * Terrace of the fourth court: Baghdad Kiosk (1639) on the corner, Revan Kiosk (1636) and Circumcision Room (1640) at the inner end, between
 * them the pool and the gilded bower where the sultan broke his fast above the Golden Horn. Origin = middle of the Baghdad Kiosk, y = 0 the
 * marble floor, -Z looks south-west to the pool. Plan from the map.
 */
export default {
  build(b) {
    const parts = new Parts(), trim = TOPKAPI.trim;
    b.mat('ashlar-rough', '#cfc5ae').at(0, -FOOT, 0, () => b.solid(() => b.extrude(TERRACE, FOOT - 0.3, { caps: 'none' })));
    b.mat('marble', '#e4dfd3').at(0, -0.3, 0, () => b.solid(() => b.extrude(TERRACE, 0.3, { caps: 'top' })));
    blindArches(b);
    tileKiosk(b, { w: 18.4, terrace: 0.5, eaves: 2.8 }, parts);
    parts.at(b, { x: -24.4, z: -29.6, ry: Math.PI / 2 }, () => tileKiosk(b, { w: 12.6, terrace: 0.4, eaves: 2 }, parts));
    parts.at(b, { x: 6.7, z: -43, ry: Math.PI }, () => {
      b.mat('ashlar-rough', '#cfc5ae').box(14.6, FOOT, 11.6, { y: -FOOT, skip: 'tb' });
      tileKiosk(b, { plan: 'rect', w: 14.4, d: 11.4, terrace: 0.05, gallery: false, dome: false, eaves: 1.7 }, parts);
    });
    // Porch of the Chamber of the Holy Mantle along the pool.
    parts.at(b, { x: -7.4, z: -31.6, ry: Math.PI }, () => porch(b, parts, { length: 20, depth: 4, bays: 5, columnH: 4, top: 6.4, out: 1.4, rise: 1, colors: ['#efe7d4', '#6b7f76'] }));
    pool(b);
    b.at({ x: 11.6, y: 0.3, z: -20, ry: -Math.PI / 2 }, () => iftarBower(b));
    b.mat('marble').box(3.4, 0.3, 4.2, { x: 11.6, z: -20, skip: 'b' });
    for (const [x, z, length] of [[13.2, -29.4, 13], [13.2, -3.2, 31]] as const) b.at({ x, z, ry: -Math.PI / 2 }, () => stoneBalustrade(b, { length, h: 0.9, bay: 3.2, fine: b.detail, collide: true, stone: trim }));
    b.at({ x: -0.3, z: 12.4, ry: Math.PI }, () => stoneBalustrade(b, { length: 27, h: 0.9, bay: 3.2, fine: b.detail, collide: true, stone: trim }));
    b.at({ x: -13.8, z: 2.6, ry: Math.PI / 2 }, () => stoneBalustrade(b, { length: 20, h: 0.9, bay: 3.2, collide: true, stone: trim }));
    // Steps down to the tulip garden.
    b.at({ x: -14, y: -1.5, z: -14.4, ry: Math.PI / 2 }, () => grandStairs(b, { w: 6, h: 1.5, stone: trim }));
    b.anchor('sit.1', [11, 0.75, -20.6], Math.PI / 2).anchor('sit.2', [11, 0.75, -19.4], Math.PI / 2);
    b.anchor('photo.1', [8, 0, -14], Math.PI * 0.6).anchor('photo.2', [-3, 0, -15], Math.PI).anchor('lean.1', [12.4, 0, -10], -Math.PI / 2).anchor('lean.2', [12.4, 0, -14], -Math.PI / 2);
    b.light([17, -9, -8], { color: '#ffd9a3', intensity: 500, range: 34, when: 'night', direction: [-0.4, 0.9, 0], angle: 0.8 });
    parts.flush(b);
  },
} satisfies LandmarkBuilder;

/** Relieving arches on the retaining walls, seen from Gülhane. */
function blindArches(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  edges(TERRACE).forEach((e, i) => {
    if (i !== 4 && i !== 5) return;
    const n = Math.round(e.length / 6.4), bay = e.length / n;
    b.at({ x: e.x, y: -10, z: e.z, ry: e.ry }, () => {
      for (let k = 0; k < n; k++) b.at((k - (n - 1) / 2) * bay, 0, 0, () => {
        b.mat('ashlar-rough', '#8f8775').box(bay - 2, 5, 0.1, { z: -0.02, skip: 'kb' });
        b.mat('ashlar-rough');
        archRing(b, bay - 2, 1.9, 5, 0.5, -0.16, 13, ['#ded5c0', '#a88a72']);
      });
    });
    b.mat('marble', '#e4dfd3').box(e.length + 0.4, 0.35, 0.5, { x: e.x, y: -0.35, z: e.z, ry: e.ry });
  });
}

/** Raised marble basin with a jet in the middle. */
function pool(b: ModelBuilderApi): void {
  const { x, z, w, d } = POOL;
  b.at(x, 0, z, () => {
    b.mat('marble', '#ebe6da');
    for (const [px, pz, pw, pd] of [[0, -d / 2, w + 0.6, 0.6], [0, d / 2, w + 0.6, 0.6], [w / 2, 0, 0.6, d - 0.6], [-w / 2, 0, 0.6, d - 0.6]] as const) b.box(pw, 0.55, pd, { x: px, z: pz, skip: 'b', bevel: b.detail ? 0.04 : 0 }).collideBox(pw, 0.55, pd, { x: px, z: pz });
    b.mat('glass-dark', '#2f6f78').box(w - 0.5, 0.36, d - 0.5, { skip: 'b' });
    if (b.lod < 2) b.mat('marble').lathe([[0.5, 0.3], [0.2, 0.5], [0.16, 0.9], [0.8, 1.15], [0.85, 1.25], [0, 1.2]], { segments: 14 });
    if (b.detail) b.mat('marble').at(0, 0, 0, () => void b.extrude(rectPlan(1.8, 1.8), 0.42));
  });
}
