import type { LandmarkBuilder, Vec2 } from '@contracts';
import type { Surface } from '@kit/church/shapes.ts';
import { cornice, door, tiledRoof } from '@kit/houses/index.ts';
import { alem, column, graveyard, inscription, wallFountain } from '@kit/ottoman/index.ts';
import { band, bayPlaces, windows } from './parts/elevation.ts';

/**
 * Galata Mevlevi Lodge (founded 1491, the hall of 1796-1853): the house with the eight-sided dance hall, two storeys of tall windows under one low roof,
 * a porch that carries the sultan's box, the graves of the dervishes on both sides of the path. Origin: middle of the footprint of the map,
 * -Z looks west to the gate on Galip Dede Street. Plan from OpenStreetMap, heights estimated.
 */
const W = 29.2, D = 20, LOW = 4.6, H = 9.4;
const WALL = '#ece5d3', STONE: Surface = ['limestone-pale', '#ddd3bd'], WOOD = '#6f5138';
const PLAN: Vec2[] = [[W / 2, -D / 2], [-W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]];

export default {
  build(b) {
    b.mat('plaster', WALL).box(W, H, D, { skip: 'b' }).collideBox(W, H, D);
    b.at(0, H, 0, () => tiledRoof(b, { w: W, d: D, eave: 1.1, h: 3.7, old: true, soffit: '#e9e2d1' }));
    // Lantern over the middle of the dance hall.
    b.at(0, H + 2.2, 0, () => {
      b.mat('wood-painted', '#e6dfcd').cylinder(2.3, 2.1, { segments: 8, flat: true });
      if (b.lod < 2) b.mat('window').ring(8, 2.14, () => b.box(1.1, 0.8, 0.04, { y: 1.05, z: -0.01 }));
      b.mat('lead').cone(2.8, 1.5, { y: 2.1, segments: 8, flat: true });
      b.at(0, 3.5, 0, () => alem(b, 1.3));
    });
    for (let i = 0; i < 4; i++) {
      const front = i === 0, a = PLAN[i]!, c = PLAN[(i + 1) % 4]!, n = i % 2 ? 6 : 9, clear = (x: number): boolean => !front || Math.abs(x) > 3.3;
      windows(b, { w: 1.25, h: 2.35, trim: STONE, joinery: WOOD }, bayPlaces(a, c, n, [1.15], clear));
      windows(b, { w: 1.25, h: 2.6, head: 'round', trim: STONE, joinery: WOOD }, bayPlaces(a, c, n, [LOW + 0.95], clear));
    }
    band(b, STONE, PLAN, LOW, [[0, -0.16], [0.14, -0.1], [0.14, 0.12], [0, 0.16]]);
    band(b, STONE, PLAN, 0.3, [[0, -0.3], [0.16, -0.3], [0.16, 0.35], [0, 0.42]]);
    if (b.lod < 2) b.at(0, H - 0.5, 0, () => cornice(b, { plan: PLAN, style: 'plain', out: 0.4, h: 0.45, color: '#e6dcc6' }));

    // Porch: four columns, the box of the sultan above them, a round pediment with the inscription.
    b.at(0, 0, -D / 2 - 1.5, () => {
      b.mat('plaster', WALL).box(6.4, H - LOW + 0.2, 3, { y: LOW - 0.35 }).collideBox(6.4, H - LOW, 3, { y: LOW - 0.35 });
      b.mat('roof-tile-old', '#a4573c').roof('gable', 6.4, 3.6, 1.5, { y: H - 0.15, overhang: 0.3 });
      if (b.lod === 2) return;
      b.mat('marble').box(7, 0.32, 3.4, { z: -0.1 });
      for (const x of [-2.8, -1.05, 1.05, 2.8]) b.at(x, 0.32, -1.2, () => { column(b, { h: LOW - 0.67, r: 0.17 }); b.collideCylinder(0.2, 3.6); });
      windows(b, { w: 1.1, h: 2.5, head: 'round', trim: STONE, joinery: WOOD }, [-2, 0, 2].map((x) => ({ x, y: LOW + 0.75, z: -1.5, ry: 0 })));
      b.at(0, LOW - 0.3, -1.55, () => inscription(b, 4.2, 0.72, { y: 0, z: 0 }));
      b.at(0, 0.32, 1.45, () => door(b, { w: 2, h: 3.2, style: 'panel', color: WOOD, trim: 'stone', trimColor: '#e4dcc8', lamp: true, anchor: 'door.main' }));
    });
    b.solid(() => b.at({ z: -D / 2 - 3.85 }, () => b.stairs(4.4, 0.16, 0.34, 2)));

    // The silent house: graves left and right of the paved way, a fountain by the wall.
    b.at(9.6, 0, -D / 2 - 9.5, () => graveyard(b, { width: 11, depth: 13, count: 26 }));
    b.at(-9.8, 0, -D / 2 - 9.5, () => graveyard(b, { width: 9, depth: 13, count: 20 }));
    if (b.lod < 2) b.mat('paving-slab', '#c9bfa9').box(5, 0.06, 16, { z: -D / 2 - 11.2, skip: 'b' });
    b.at({ x: -9.5, z: -D / 2 - 0.02 }, () => wallFountain(b, { w: 2.6, h: 3.4 }));
    if (b.detail) {
      b.mat('wood-weathered').box(2, 0.08, 0.5, { x: 3.6, y: 0.42, z: -D / 2 - 5 }).box(0.1, 0.42, 0.45, { x: 2.8, z: -D / 2 - 5 }).box(0.1, 0.42, 0.45, { x: 4.4, z: -D / 2 - 5 });
      b.anchor('sit.1', [3.2, 0.5, -D / 2 - 5], Math.PI / 2).anchor('sit.2', [4, 0.5, -D / 2 - 5], Math.PI / 2);
    }
    b.anchor('photo.1', [0, 0, -D / 2 - 17], Math.PI);
  },
} satisfies LandmarkBuilder;
