import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { bellTower, gableFront } from '@kit/church/index.ts';
import { archFrame, type Surface } from '@kit/church/shapes.ts';
import { cornice, tiledRoof } from '@kit/houses/index.ts';
import { band, bayPlaces, windows } from './parts/elevation.ts';

/**
 * Church of SS Peter and Paul, Fossati brothers 1841-43. As the rules of the time asked, the church hides behind a plain house: an arched gate on
 * Galata Kulesi Street, a narrow court, then the gabled front. Origin: middle of house and church on the map, -Z looks south-east to the street.
 * Plan from OpenStreetMap; heights and the bell tower at the back are estimates.
 */
const HOUSE: Vec2[] = [[12.5, -21], [-8.5, -19.8], [-8.6, -12.4], [12.4, -12.6]];
const WALL = '#dfc9a0', STONE: Surface = ['limestone-pale', '#e6ddc8'], CHURCH: Surface = ['plaster', '#e4d6b8'];
const GATE = { x: -3.8, w: 2.6, h: 3.9 }, H = 12.6;

function house(b: ModelBuilderApi): void {
  const frontZ = (x: number): number => -19.8 - ((x + 8.5) / 21) * 1.2, r = GATE.x + GATE.w / 2, l = GATE.x - GATE.w / 2;
  b.mat('plaster', WALL).extrude([[12.5, -21], [r, frontZ(r)], [r, -12.5], [12.4, -12.6]], 5).extrude([[l, frontZ(l)], [-8.5, -19.8], [-8.6, -12.4], [l, -12.5]], 5);
  b.at(0, 5, 0, () => b.mat('plaster', WALL).extrude(HOUSE, H - 5));
  b.at({ x: 1.95, y: H, z: -16.5 }, () => tiledRoof(b, { w: 21, d: 8.4, eave: 0.55, h: 2.2, old: true }));
  for (const [a, c] of [[HOUSE[0]!, HOUSE[1]!], [HOUSE[2]!, HOUSE[3]!]] as const) {
    windows(b, { w: 1.05, h: 2, trim: STONE, shutters: '#5b6a55', hood: true }, bayPlaces(a, c, 7, [5.7, 9.3]));
    windows(b, { w: 1.05, h: 1.8, head: 'segmental', trim: STONE }, bayPlaces(a, c, 7, [1.4], (x) => Math.abs(x - GATE.x) > 2.2));
  }
  band(b, STONE, HOUSE, 5, [[0, -0.15], [0.14, -0.1], [0.14, 0.1], [0, 0.15]]);
  if (b.lod < 2) b.at(0, H - 0.45, 0, () => cornice(b, { plan: HOUSE, style: 'dentil', out: 0.45, h: 0.45, color: '#e6ddc8' }));
  b.collideBox(12.5 - r, H, 8.4, { x: (12.5 + r) / 2, z: -16.6 }).collideBox(l + 8.5, H, 7.6, { x: (l - 8.5) / 2, z: -16.1 }).collideBox(GATE.w, H - 5, 8, { x: GATE.x, y: 5, z: -16.3 });
  if (!b.detail) return;
  b.at({ x: GATE.x, z: frontZ(GATE.x) - 0.02, ry: Math.atan2(1.2, 21) }, () => {
    b.mat(...STONE);
    archFrame(b, GATE.w, GATE.h, 'round', 0.45, 0.22);
    b.box(4, 0.3, 0.4, { y: GATE.h + 0.5, z: -0.1, skip: 'k' });
    b.sign('SS. PIETRO E PAOLO', 2.6, 0.3, { y: GATE.h + 0.88, z: -0.12, color: '#40372a' });
    for (const s of [-1, 1]) b.at({ x: s * (GATE.w / 2 - 0.05), z: 0.9, ry: Math.PI / 2 }, () => b.mat('iron-black').lattice(1.3, 2.9, { pattern: 'diamond', step: 0.28 }));
  });
}

export default {
  build(b) {
    house(b);
    if (b.lod < 2) b.mat('paving-slab', '#bdb19a').box(17.5, 0.06, 5.4, { x: 1.2, z: -9.8, skip: 'b' }).box(GATE.w, 0.06, 8.4, { x: GATE.x, z: -16.4, skip: 'b' });
    // The church stands a few degrees askew behind the court.
    b.at({ x: -6.8, z: 6.7, ry: -0.105 }, () => {
      const w = 10.2, d = 28.6, h = 9.6, side: Array<[Vec2, Vec2]> = [[[w / 2, d / 2], [w / 2, -d / 2]], [[-w / 2, -d / 2], [-w / 2, d / 2]]];
      b.mat(...CHURCH).box(w, h, d, { skip: 'b' }).collideBox(w, h + 1.5, d);
      b.mat('roof-tile-old', '#a4573c').roof('gable', w, d, 2.7, { y: h, overhang: 0.3 });
      b.at({ z: -d / 2 - 0.34 }, () => gableFront(b, { w: w + 0.2, h, rise: 2.9, surface: CHURCH, trim: STONE, rose: false }));
      for (const [a, c] of side) windows(b, { w: 1.5, h: 3.1, head: 'round', trim: STONE, glass: 'stained-glass', joinery: '#6b6252' }, bayPlaces(a, c, 6, [4.9]));
      if (b.detail) for (const s of [-1, 1]) for (let i = 0; i <= 6; i++) b.mat(...STONE).box(0.2, h, 0.6, { x: s * (w / 2 + 0.05), z: -d / 2 + 0.4 + ((d - 0.8) * i) / 6, skip: 'b' });
      b.at(-w / 2 + 1.7, 0, d / 2 - 0.4, () => bellTower(b, { h: 20.5, w: 3.2, cap: 'lantern', surface: CHURCH, trim: STONE, door: false }));
    });
    b.light([GATE.x, 3.6, -16.5], { color: '#ffd9a0', intensity: 25, range: 8, when: 'night' });
    b.anchor('door.main', [-5.6, 0, -9.6]).anchor('photo.1', [6, 0, -10], Math.PI / 2);
  },
} satisfies LandmarkBuilder;
