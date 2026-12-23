import type { LandmarkBuilder, Vec2 } from '@contracts';
import { arcade, Parts, woodenDoor } from '@kit/ottoman/index.ts';
import { porch } from './parts/porch.ts';
import { range, roofDome, RUBBLE, type WindowRow } from './parts/range.ts';

const TREASURY: readonly Vec2[] = [[14, -11], [-26.8, -11], [-26.8, -5.6], [-30.8, 0.5], [-30.8, 13.5], [14, 13.5]];
/** The open loggia over the sea stands on the corner beside it. */
const CORNER: readonly Vec2[] = [[28.2, -15.8], [14, -15.8], [14, 3.4], [28.2, 3.4]];
const CAMPAIGN: readonly Vec2[] = [[-27.6, -11], [-61.4, -11], [-61.4, 13.4], [-32, 13.4], [-32, 0.4], [-27.6, -6]];
const SOUTH: readonly Vec2[] = [[-62, -11.6], [-83, -11.6], [-83, 12.8], [-62, 12.8]];

/**
 * Conqueror's Pavilion (1460s), later the treasury, and the ward of the campaign pages: a line of domed halls between the third court and the
 * steep slope to the Bosphorus, with a high arcade in front and an open marble loggia over the sea. Origin = middle of the map outline of the
 * pavilion, -Z looks to the court (north-west), +X north-east. Plan from the map.
 */
export default {
  build(b) {
    const parts = new Parts(), court: WindowRow = { y: 1, w: 1.3, h: 2.3, every: 4.4, kind: 'grille', on: (i) => i === 0 }, sea: WindowRow[] = [2, -4, -9].map((y) => ({ y, w: 1.4, h: 2.4, every: 5.4 }));
    for (const plan of [TREASURY, CORNER, CAMPAIGN, SOUTH]) range(b, parts, { plan, h: 8, foot: 19, wall: RUBBLE, rows: [court, ...sea.map((r) => ({ ...r, on: (i: number) => i > 0 }))] });
    for (const x of [6, -6.4, -19]) roofDome(b, parts, [x, 9, 2], 4.8, 1.4);
    roofDome(b, parts, [21, 9, -6.4], 5, 1.6);
    for (const x of [-38, -45, -52]) for (const z of [-4.6, 5.4]) roofDome(b, parts, [x, 9, z], 2.9, 0.8);
    for (const x of [-67.4, -77]) roofDome(b, parts, [x, 9, 1], 3.6, 0.9);
    parts.at(b, { x: -6.4, z: -15.4 }, () => porch(b, parts, { length: 40.8, depth: 4.4, bays: 9, columnH: 4.4, top: 6.8, out: 1.5, rise: 0.9, colors: ['#efe7d4', '#8c6a55'] }));
    parts.at(b, { x: -44.5, z: -15.4 }, () => porch(b, parts, { length: 33.6, depth: 4.4, bays: 8, columnH: 4, top: 6.2, out: 1.5, rise: 1.2 }));
    // Loggia: marble floor on the substructure, arcades on two sides, a low dome.
    const y = 0;
    b.mat(...RUBBLE).box(14.2, 19, 10.2, { x: 21.1, y: y - 19, z: 8.5, skip: 'b' }).collideBox(14.2, 19, 10.2, { x: 21.1, y: y - 19, z: 8.5 });
    parts.at(b, { x: 21.1, z: 13.2, ry: Math.PI }, () => arcade(b, { bays: 4, bay: 3.55, columnH: 4, top: 6.6, depth: 0.6, stone: 'marble', colors: ['#efe7d4', '#8c6a55'] }, parts));
    parts.at(b, { x: 27.8, z: 8.5, ry: -Math.PI / 2 }, () => arcade(b, { bays: 3, bay: 3.2, columnH: 4, top: 6.6, depth: 0.6, stone: 'marble', colors: ['#efe7d4', '#8c6a55'] }, parts));
    b.mat('lead').box(14.8, 0.3, 11, { x: 21.1, y: 6.6, z: 8.4 }).at(21.1, 6.9, 8.4, () => b.dome(4.4, { rise: 2.2, segments: b.lod ? 10 : 24 }));
    if (b.detail) {
      b.balustrade([[14.4, 0, 13.4], [27.9, 0, 13.4], [27.9, 0, 3.6]], { style: 'lattice', h: 0.95 });
      for (const x of [-2, -14, 21, -44]) b.at(x, 0, x === 21 ? -15.8 : -11, () => { b.mat('marble').box(2.9, 4, 0.3, { skip: 'kb' }); woodenDoor(b, 1.8, 3, -0.17); });
    }
    b.light([-6, 4.4, -13.4], { color: '#ffcf90', intensity: 140, range: 15, when: 'night' }).light([-44, 4, -13.4], { color: '#ffcf90', intensity: 140, range: 15, when: 'night' }).light([21, 4, 8.4], { color: '#ffcf90', intensity: 160, range: 14, when: 'night' });
    b.anchor('photo.1', [20, 0, -22], Math.PI).anchor('door.main', [-2, 0, -12.4]);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
