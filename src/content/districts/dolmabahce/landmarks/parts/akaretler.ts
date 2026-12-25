import type { ModelBuilderApi } from '@contracts';
import { balcony, chimney, cornice, facade, pilaster, stringCourse, street, tiledRoof, type Opening, type WindowOptions } from '@kit/houses/index.ts';
import type { Plot } from './plots.ts';

const WALLS = ['#e9e1cf', '#dcd3c0', '#e6dcc6', '#d6cdbb', '#ece6d8', '#ddd2ba'], WHITE = '#f4f0e6', SLATE = '#3b4240';
/** Storeys above the cellar, metres. */
const FLOORS = [4.3, 4.1, 3.5] as const, CELLAR = 1.1, WALL = CELLAR + FLOORS[0] + FLOORS[1] + FLOORS[2];
const TALL: WindowOptions = { w: 1.05, h: 2.3, bars: 'casement', frame: WHITE, trim: 'hood', trimColor: WHITE };
const FRENCH: WindowOptions = { ...TALL, w: 1.25, h: 2.75, trim: 'pediment' };
const UPPER: WindowOptions = { w: 1.05, h: 1.85, bars: 'casement', frame: WHITE, trim: 'keystone', trimColor: WHITE };
const LOW: WindowOptions = { w: 1.15, h: 2.4, bars: 'cross', shape: 'segmental', frame: SLATE, trim: 'keystone', trimColor: WHITE };

/**
 * Akaretler, the terraced houses that Sarkis Balyan built in 1875 for the servants of the palace: one design, repeated down the hill, each house a step
 * lower than the last. The origin of the row lies on the street, x east, z south; nothing is turned.
 */
export function terrace(b: ModelBuilderApi, plots: readonly Plot[]): void {
  street(b, () => plots.forEach(([x, z, w, d, deg, y], i) => b.at({ x, y, z, ry: (-deg * Math.PI) / 180 }, () => house(b, w + 0.35, d, i))));
}

function house(b: ModelBuilderApi, w: number, d: number, i: number): void {
  const color = WALLS[(i * 5) % WALLS.length]!, front = -d / 2, side = i % 2 ? 1 : -1, bay = w * 0.31;
  const first = CELLAR + FLOORS[0], second = first + FLOORS[1];
  b.collideBox(w, WALL, d);
  b.mat('plaster', color).box(w, WALL + 2.4, d - (b.lod === 2 ? 0 : 0.5), { y: -2.4, z: b.lod === 2 ? 0 : 0.25, skip: 'b' });
  if (b.lod === 2) return void b.mat('roof-tile').roof('gable', w, d, 2, { y: WALL, overhang: 0.1 });

  b.at(0, 0, front, () => {
    const openings: Opening[] = [
      { x: side * bay, y: CELLAR - 0.1, door: { w: 1.25, h: 3.1, shape: 'segmental', style: 'panel', color: i % 3 ? '#2f3a36' : '#5a2a24', trim: 'stone', steps: 5, rail: b.detail, lamp: i % 4 === 0 } },
      ...[0, -side * bay].map((x): Opening => ({ x, y: CELLAR + 0.7, window: LOW })),
      ...[-bay, bay].map((x): Opening => ({ x, y: first + 0.75, window: TALL })), { x: 0, y: first + 0.12, window: FRENCH },
      ...[-bay, 0, bay].map((x): Opening => ({ x, y: second + 0.75, window: UPPER })),
    ];
    facade(b, { w, h: WALL, mat: 'plaster', color, openings, seed: i });
    b.mat('limestone', '#b9b1a0').box(w, 2.4 + CELLAR * 0.8, 0.12, { y: -2.4, z: -0.04, skip: 'bk' });
    const line = { w };
    b.at(0, first - 0.25, 0, () => stringCourse(b, { ...line, h: 0.3, out: 0.16, color: WHITE }));
    b.at(0, second - 0.2, 0, () => stringCourse(b, { ...line, h: 0.2, color: WHITE }));
    b.at(0, WALL - 0.45, 0, () => cornice(b, { ...line, style: i % 5 ? 'dentil' : 'modillion', out: 0.5, h: 0.6, color: WHITE }));
    b.at(0, first + 0.1, 0, () => balcony(b, { w: i % 3 ? 2.3 : w * 0.88, depth: 0.85, railing: 'bars', railColor: SLATE, slabColor: WHITE, consoles: 'scroll' }));
    for (const s of [1, -1]) b.at(s * (w / 2 - 0.24), first, 0, () => pilaster(b, { h: FLOORS[1] + FLOORS[2] - 0.45, w: 0.4, color: WHITE }));
    // Parapet with a raised middle on every third house gives the row its rhythm.
    b.mat('plaster', color).box(w, 0.75, 0.3, { y: WALL + 0.12, z: 0.15, skip: 'b' });
    if (i % 3 === 1) b.box(w * 0.5, 0.8, 0.3, { y: WALL + 0.87, z: 0.15, skip: 'b' }).mat('limestone-pale', WHITE).box(w * 0.54, 0.16, 0.44, { y: WALL + 1.67, z: 0.15 });
  });
  b.at(0, WALL, 0.3, () => tiledRoof(b, { w, d: d - 0.7, h: 2.1, eave: 0.06, kind: 'gable', ridge: 'x' }));
  for (const s of [-1, 1]) b.at(s * w * 0.42, WALL + 1, 1.2, () => chimney(b, { h: 2.1, pots: 2 }));
  // Back of the house: a plain grid of windows towards the garden.
  b.at({ z: d / 2, ry: Math.PI }, () => { for (const y of [CELLAR + 1, first + 0.8, second + 0.7]) for (const x of [-bay, bay]) b.mat('white', WHITE).box(1.2, 1.9, 0.06, { x, y, z: -0.02, skip: 'k' }).mat('glass', '#2c363c').box(0.98, 1.68, 0.04, { x, y: y + 0.11, z: -0.06, skip: 'k' }); });
}
