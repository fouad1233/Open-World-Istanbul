import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { interiorDoor } from '@kit/ottoman/interior-door.ts';
import { imperialMosque, mahya, minaret, type ImperialMosqueSpec } from '@kit/ottoman/index.ts';
import { row } from './parts/row.ts';

/**
 * Sultanahmet Mosque, 1609-1617, architect Sedefkâr Mehmed Ağa. Origin: middle of the main dome; −Z = towards the courtyard and the
 * Hippodrome. Dome 23.5 m wide and 43 m high, minarets 64 m (encyclopaedic); hall 56 x 55 m inside galleries that reach 65 m, court and the
 * places of the six minarets from the outlines of the map. The wall of the qibla has two exedrae, the other three sides have three.
 */
const FLOOR = 1.6;
const SPEC: ImperialMosqueSpec = {
  dome: { diameter: 23.5, height: 43, windows: 28 }, hall: { width: 56, depth: 55, wall: 15.2 },
  semiDomes: { front: 3, left: 3, right: 3, back: 2 }, cornerDomes: true, galleries: true, towers: { r: 2.3, rise: 0.75 },
  court: { width: 62, depth: 55, bays: [9, 8], columnH: 6.8, wallH: 11.5, portalH: 17 },
  minarets: [], platform: FLOOR, stone: 'limestone-pale',
};

/** Half width of the building with its galleries, its back wall, and how far the hillside falls away behind it. */
const HALF = 33.5, BACK = 29.5, DROP = 8;

/** Six fluted minarets: four with three balconies at the hall, two lower ones with two balconies at the far corners of the court. */
function minarets(b: ModelBuilderApi): void {
  for (const s of [1, -1]) {
    b.at(s * 30.6, FLOOR, -26, () => minaret(b, { height: 64, radius: 1.5, balconies: 3, style: 'fluted', base: 16 }));
    b.at(s * 30.8, FLOOR, 28.2, () => minaret(b, { height: 64, radius: 1.5, balconies: 3, style: 'fluted', base: 16 }));
    b.at(s * 31.2, FLOOR, -82, () => minaret(b, { height: 55, radius: 1.4, balconies: 2, style: 'fluted', base: 10.5 }));
  }
}

/** The mosque stands on vaults towards the sea: a tall wall with blind arches and buttresses below the floor. */
function substructure(b: ModelBuilderApi): void {
  b.mat('limestone-pale', '#cdc6b4').box(HALF * 2, DROP, 62, { y: -DROP, z: BACK - 31, skip: 'tb' }).collideBox(HALF * 2, DROP, 62, { y: -DROP, z: BACK - 31 });
  if (b.lod === 2) return;
  const arches = (n: number, pitch: number): void => row(b, n, pitch, () => {
    b.mat('limestone-pale', '#c0b8a4').arch(pitch * 0.62, DROP - 1.6, 0.5, { shape: 'pointed', pier: 0.5, top: 0.5, x: 0, y: -DROP, z: -0.25 });
    b.mat('black', '#4a453c').box(1.1, 1.5, 0.1, { x: 0, y: -DROP + 3.6, z: -0.06, skip: 'k' });
    b.mat('limestone-pale', '#d3ccba').box(1.3, DROP, 1.1, { x: pitch / 2, y: -DROP, z: -0.55, taper: [1, 0.45] });
  });
  b.at({ z: BACK, ry: Math.PI }, () => arches(9, 7.2));
  for (const s of [1, -1]) b.at({ x: s * HALF, z: 5, ry: s > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => arches(6, 7.2));
  b.mat('marble-grey').box(HALF * 2 + 0.5, 0.3, 0.5, { y: FLOOR - 0.3, z: BACK + 0.05 });
}

export default {
  build(b) {
    imperialMosque(b, SPEC);
    minarets(b);
    substructure(b);
    // The best known greeting of the lights that hang here on the nights of Ramadan.
    if (b.lod < 2) mahya(b, { from: [29, FLOOR + 50, -26], to: [-29, FLOOR + 50, -26], text: 'SEVELİM SEVİLELİM', size: 4 });
    b.anchor('photo.1', [0, 0, -97], Math.PI).anchor('photo.2', [44, 0, -80], 2.4).anchor('sit.1', [4, 0.48, -87.2], 0).anchor('sit.2', [-4, 0.48, -87.2], 0);
  },
  live: (ctx, site) => interiorDoor(ctx, site, 'mosque-sultanahmet', { tr: 'Sultanahmet Camii', en: 'Sultanahmet Mosque' }, [0, FLOOR, -29.2], [0, FLOOR + 0.05, -31]),
} satisfies LandmarkBuilder;
