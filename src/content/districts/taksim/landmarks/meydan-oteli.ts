import type { LandmarkBuilder, Vec2 } from '@contracts';
import { FACADES, tower } from '@kit/towers/index.ts';
import { alongOutline, bayCentres } from './parts/outline.ts';

/**
 * The hotel tower over the square (1975), 25 storeys on a broad base with shops. Origin: middle of the tower on the level of the square.
 * -Z = the square. Both outlines from the map; the tower measures 35 x 33 m, height about 86 m.
 */
const STONE = '#d8c9ab', RIB = '#e4d8bf';
const TOWER: readonly Vec2[] = [[-17.5, -10], [-13.6, -10.4], [-13.5, -13.8], [-2.1, -16.4], [10.9, -16.1], [10.9, -12.8], [14.9, -12.6], [17.5, -1.7], [17.3, 9.1], [12.6, 9.6], [12.9, 12.8], [1.1, 16.4], [-11, 16.4], [-11.4, 12.4], [-15.5, 12.4], [-17.5, 2.1]];
const BASE: readonly Vec2[] = [[-55.6, -15.4], [-29.2, 21.5], [-16.7, 13.3], [-9.7, 17.2], [9, 45.5], [46.8, 20], [11.2, -25.5], [-54.3, -18.6]];
const ROOF = 9.5, DEEP = 8;

export default {
  build(b) {
    b.mat('travertine', STONE).extrude([...BASE], ROOF + DEEP, { y: -DEEP });
    alongOutline(b, BASE, (c, { length }) => {
      if (c.lod === 2 || length < 6) return;
      const n = Math.round(length / 4.4);
      c.mat('curtain-wall', '#7f8f94').box(length - 1.2, 3.4, 0.2, { y: 0.4, z: 0, skip: 'k' }).box(length - 1.2, 2.2, 0.2, { y: 6, z: 0, skip: 'k' });
      c.mat('travertine', RIB).box(length, 1, 0.8, { y: 4.4, z: -0.2 }).box(length + 0.3, 0.7, 0.6, { y: ROOF - 0.3, z: 0 });
      for (const x of bayCentres(length, n)) c.box(0.5, ROOF + (c.detail ? DEEP : 0), 0.5, { x: x + length / n / 2 - 0.25, y: c.detail ? -DEEP : 0, z: -0.1, skip: 'tb' });
    });
    // Everything the base carries stands on its roof, which is a terrace with a garden.
    b.collideBox(50, ROOF, 32, { x: -4, z: 0 }).collideBox(28, ROOF, 28, { x: -36, z: -3 }).collideBox(34, ROOF, 30, { x: 16, z: 24 });
    b.at(0, ROOF, 0, () => {
      const facade = { ...FACADES.punched, glass: '#5a5a50', pane: 1.75, uprights: { every: 2, w: 1.0, d: 0.55, mat: 'travertine', tint: RIB }, belts: { h: 1.25, d: 0.25, mat: 'travertine', tint: STONE }, rooms: [2, 2] as const };
      const t = tower(b, { plan: TOWER, floors: 22, floorHeight: 3.2, facade, lobby: false, crown: 'flat' });
      // The bar on the top floor with the best view of the city.
      b.mat('curtain-wall', '#8b9da3').cylinder(12.5, 4, { y: t.roof, segments: 12, flat: true }).mat('travertine', RIB).cylinder(14, 0.7, { y: t.roof + 4, segments: 12, flat: true });
      if (b.lod < 2) b.at(0, t.roof + 4.7, -12, (c) => { c.mat('steel').box(17, 0.2, 0.2, { y: 0.2 }); c.at(0, 0.4, 0, (d) => d.mat('lamp', '#ffe3ad').text('OTEL MEYDAN', 2.1, { depth: 0.35 })); });
      b.mat('steel').cylinder(0.18, 8, { y: t.roof + 4.7, segments: 6 });
    });
    if (b.lod < 2) {
      // Drive with canopy on the square, flags.
      b.at({ x: -14, z: -22.4, ry: 0.104 }, (c) => {
        c.mat('metal-painted', '#7a5f38').box(16, 0.5, 6, { y: 4.1, z: -2.4 }).mat('lamp').box(14, 0.06, 4, { y: 4.05, z: -2.4 });
        for (const x of [-7, 7]) c.mat('brass').cylinder(0.2, 4.2, { x, z: -4.6, segments: 12 });
        c.sign('OTEL MEYDAN', 9, 0.9, { y: 5, z: -5.5, background: '#3a2c1c', color: '#ffe2ae', glow: 0.8 });
      });
    }
    b.light([-14, 3.6, -26], { color: '#ffdca6', intensity: 260, range: 18, when: 'night' });
    b.anchor('door.main', [-14, 0, -26], 0);
  },
} satisfies LandmarkBuilder;
