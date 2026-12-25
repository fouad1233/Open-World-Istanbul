import type { LandmarkBuilder, Vec2 } from '@contracts';
import { Parts } from '@kit/ottoman/index.ts';
import { palaceKitchens } from '@kit/palace/index.ts';
import { porch } from './parts/porch.ts';
import { range, roofDome, RUBBLE, type WindowRow, windows } from './parts/range.ts';

/** Floor of the outer wing below the court: the slope to the sea falls 14 m across the building. */
const FOOT = 15, HALL = 10.4, HALLS = 10, KITCHENS = HALL * HALLS, MID = -4, Z = 11.4;
const LARDERS: readonly Vec2[] = [[71, -15], [-85, -15], [-85, -7.4], [71, -7.4]];
const NORTH: readonly Vec2[] = [[79, -16], [71, -16], [71, 4.6], [79, 4.6]];
/** Confectioners' kitchen at the north end, stores and mosque at the south end of the outer wing. */
const ENDS: ReadonlyArray<readonly Vec2[]> = [
  [[79, 4.6], [MID + KITCHENS / 2, 4.6], [MID + KITCHENS / 2, 18.2], [79, 18.2]],
  [[MID - KITCHENS / 2, 4.6], [-94, 4.6], [-94, 18.2], [MID - KITCHENS / 2, 18.2]],
];
const SEA_ROWS: readonly WindowRow[] = [-10.5, -6, -1.6].map((y) => ({ y, w: 1.2, h: 2, every: 5.2, on: (i) => i === 2 }));

/**
 * Palace kitchens, rebuilt by Sinan after the fire of 1574: ten double halls with domes and a forest of tall chimneys, in front of them a
 * narrow yard and the larders with a 157 m long porch on the second court. Origin = middle of the map outline, -Z looks to the court (south-west
 * to north-east along X). Plan from the map; the chimneys are those of the palace kit.
 */
export default {
  build(b) {
    const parts = new Parts();
    parts.at(b, { x: MID, z: Z }, () => palaceKitchens(b, { halls: HALLS, hall: HALL, gallery: false }, parts));
    // Vaulted substructure with buttresses on the side of the sea.
    b.mat(...RUBBLE).box(KITCHENS, FOOT, 17, { x: MID, y: -FOOT, z: Z, skip: 'tb' }).collideBox(KITCHENS, FOOT, 17, { x: MID, y: -FOOT, z: Z });
    if (b.lod < 2) for (let i = 0; i <= HALLS; i++) parts.add('buttress', { x: MID + (i - HALLS / 2) * HALL, y: -FOOT, z: Z + 8.5 }, (p) => p.mat(...RUBBLE).box(1.8, FOOT - 1.5, 2.6, { z: 1.1, skip: 'bf' }).mat('lead').box(1.9, 0.2, 2.7, { y: FOOT - 1.5, z: 1.15, skip: 'bf' }));
    parts.at(b, { x: MID, z: Z + 8.5, ry: Math.PI }, () => { for (const r of SEA_ROWS) windows(b, parts, r, KITCHENS); });
    ENDS.forEach((plan, k) => {
      range(b, parts, { plan, h: 6.4, foot: FOOT, rows: [{ y: 1.2, w: 1.2, h: 2.1, every: 4.2, kind: 'grille', on: (i) => i === 0 }, { y: 1.2, w: 1.2, h: 2.1, every: 5.2, on: (i) => i === 2 }, ...SEA_ROWS] });
      const [x0, x1] = [plan[0]![0], plan[1]![0]], n = Math.max(2, Math.round((x0 - x1) / 9));
      for (let i = 0; i < n; i++) roofDome(b, parts, [x1 + ((i + 0.5) * (x0 - x1)) / n, 7.4, Z], k ? 3.2 : 3.6, 0.9);
    });
    range(b, parts, { plan: LARDERS, h: 5.8, rise: 1.6, slope: 3.2, foot: 3, rows: [{ y: 1, w: 1.2, h: 2.1, every: 5.2, kind: 'grille' }] });
    range(b, parts, { plan: NORTH, h: 6.4, foot: 7, rows: [{ y: 1, w: 1.2, h: 2.1, every: 4, kind: 'grille' }] });
    parts.at(b, { x: -7, z: -19.4 }, () => porch(b, parts, { length: 156, depth: 4.5, bays: 38, columnH: 3.4, top: 5.3, rise: 0.9 }));
    // Three gates lead from the porch through the larders into the yard.
    if (b.lod < 2) for (const x of [-52, -4, 44]) b.at(x, 0, -15.05, () => {
      b.mat('marble', '#e6e0d2').box(3.6, 4.4, 0.3, { skip: 'kb' }).mat('wood-dark', '#5b3b24').box(2.4, 3.3, 0.1, { z: -0.15, skip: 'kb' });
      b.anchor(`lean.${x < -10 ? 1 : x > 10 ? 3 : 2}`, [2.6, 0, -0.35], 0);
    });
    for (const x of [-60, -20, 20, 60]) b.light([x, 3.4, -17.4], { color: '#ffcf90', intensity: 110, range: 14, when: 'night' });
    b.anchor('photo.1', [-10, 0, -46], Math.PI);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
