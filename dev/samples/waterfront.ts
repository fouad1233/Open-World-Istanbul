/** Catalogue of `@kit/waterfront`. */
import type { ModelBuilderApi } from '@contracts';
import * as k from '../../src/kit/waterfront/index.ts';

const sea = (b: ModelBuilderApi, w: number, d: number, z: number, y = -1.4): void => void b.mat('metal-painted', '#2b5a63').box(w, 0.02, d, { y: y - 0.02, z, skip: 'blrfk' });

export function quays(b: ModelBuilderApi): void {
  sea(b, 80, 9, -4.4);
  sea(b, 60, 8, 9.9);
  (['stone', 'concrete', 'rubble', 'piles'] as const).forEach((style, i) => b.at((1.5 - i) * 17, 0, 0, (c) => k.quayWall(c, 13, { style, bollards: 6, bollard: (['mushroom', 'tee', 'horn', 'cleat'] as const)[i], ladders: 12, tyres: 3, rings: 5 })));
  (['front', 'seats', 'side'] as const).forEach((style, i) => b.at((1 - i) * 17, 0, 14, (c) => k.quaySteps(c, { style, w: 11 })));
}

export function walks(b: ModelBuilderApi): void {
  sea(b, 60, 12, -6);
  k.promenade(b, 46, { trees: 15 });
}

export function railings(b: ModelBuilderApi): void {
  (['bars', 'cable', 'waves', 'stone', 'chain'] as const).forEach((style, i) => b.at((2 - i) * 7, 0, 0, (c) => k.seaRailing(c, 6, { style })));
  b.at(17, 0, 0, (c) => k.anglerSpot(c)).at(19.5, 0, 0, (c) => k.coinTelescope(c));
}

export const tea = (b: ModelBuilderApi): void => k.teaGarden(b);

export function fish(b: ModelBuilderApi): void {
  sea(b, 18, 8, -4.2);
  b.at(0, -1.4, -2.6, (c) => k.fishSandwichBoat(c));
  k.quayWall(b, 18, { bollards: 6, tyres: 3, ladders: 0 });
  b.mat('plaza-stone').box(18, 0.02, 7, { z: 4, y: -0.02 }).at(0, 0, 4.4, (c) => k.fishStools(c));
}

const water = (b: ModelBuilderApi, w: number, d: number, z = 0): void => sea(b, w, d, z);
export const buyukada = (b: ModelBuilderApi): void => { water(b, 60, 40); k.ottomanPier(b, k.BUYUKADA_PIER); };
export const haydarpasa = (b: ModelBuilderApi): void => { water(b, 50, 36); k.ottomanPier(b, k.HAYDARPASA_PIER); };
export const moda = (b: ModelBuilderApi): void => { water(b, 40, 30); k.ottomanPier(b, k.MODA_PIER); };
export const bostanci = (b: ModelBuilderApi): void => { water(b, 44, 30); k.ottomanPier(b, k.BOSTANCI_PIER); };
export const timber = (b: ModelBuilderApi): void => { water(b, 50, 30); b.at(11, 0, 0, (c) => k.timberPier(c)).at(-11, 0, 0, (c) => k.timberPier(c, { name: 'KANLICA', gangway: 'kanlica', color: '#f3f3ee', trim: '#2f6c86', w: 14 })); };
export const eminonu = (b: ModelBuilderApi): void => { water(b, 60, 44); k.glassPier(b); };
export const kadikoy = (b: ModelBuilderApi): void => { water(b, 60, 44); k.glassPier(b, { name: 'KADIKÖY', roof: 'vault', accent: '#c7532a' }); };
export const besiktas = (b: ModelBuilderApi): void => { water(b, 60, 44); k.glassPier(b, { name: 'BEŞİKTAŞ', roof: 'wave', accent: '#2a7a72', w: 32 }); };
export const harbour = (b: ModelBuilderApi): void => { sea(b, 80, 60, -30); k.quayWall(b, 80); k.marina(b); b.at(30, 0, 8, (c) => k.boatHoist(c)).at(-32, 0, 0, (c) => k.landingStage(c)); };

export const mole = (b: ModelBuilderApi): void => { sea(b, 90, 50, 0, -2.2); k.breakwater(b, [[30, 0, 0], [0, 0, -4], [-28, 0, 0]], { kind: 'both' }); };
export const lights = (b: ModelBuilderApi): void => { b.at(20, 0, 0, (c) => k.lighthouse(c, k.FENERBAHCE_LIGHT)).at(2, 0, 0, (c) => k.lighthouse(c, { ...k.AHIRKAPI_LIGHT, beam: 'beam.2' })).at(-8, 0, 0, (c) => k.moleLight(c, { color: 'green' })).at(-22, 0, 0, (c) => k.radarTower(c)); };
export const buoys = (b: ModelBuilderApi): void => { sea(b, 40, 6, 0, 0); (['port', 'starboard', 'north', 'east', 'south', 'west', 'safe', 'special', 'mooring', 'swim'] as const).forEach((kind, i) => b.at((4.5 - i) * 3.6, 0, 0, (c) => k.buoy(c, { kind, number: String(i + 1) }))); };
export const port = (b: ModelBuilderApi): void => { sea(b, 120, 40, -20, -2.4); k.containerBerth(b); };
export const cruise = (b: ModelBuilderApi): void => { b.mat('plaza-stone').box(100, 0.1, 50, { y: -0.1 }); k.cruiseTerminal(b); };
export const yard = (b: ModelBuilderApi): void => { sea(b, 24, 14, -7); k.quayWall(b, [[11, 0, 0], [-2.5, 0, 0]], { ladders: 0 }); k.quayWall(b, [[-8.5, 0, 0], [-11, 0, 0]], { ladders: 0, bollards: 0 }); k.shipyard(b); };
export const fishers = (b: ModelBuilderApi): void => { sea(b, 24, 8, -4); k.quayWall(b, 22, { style: 'rubble', tyres: 4 }); b.mat('concrete').box(22, 0.05, 9.4, { z: 5.4, y: -0.05 }); k.fishingShelter(b); b.at(-14, 0, 4, (c) => k.fishStall(c)); };
export const bath = (b: ModelBuilderApi): void => { sea(b, 60, 34, -15); b.at(13, 0, 0, (c) => k.seaBath(c)).at(-14, 0, 0, (c) => k.bathingDeck(c)); };
export const restaurant = (b: ModelBuilderApi): void => { sea(b, 60, 24, -11); b.at(12, 0, 0, (c) => k.pileRestaurant(c)).at(-12, 0, 0, (c) => k.pileRestaurant(c, { name: 'MARTI', floors: 2, trim: '#7a2f2a', parasols: true })); };

/** A bit of shore as a player meets it: fish boats, stools, pier and promenade. */
export function scene(b: ModelBuilderApi): void {
  sea(b, 160, 90, -44);
  k.quayWall(b, 52, { bollards: 7, tyres: 3.5, ladders: 0 });
  b.mat('plaza-stone', '#b9b1a2').box(52, 0.3, 16, { z: 8.9, y: -0.3 });
  b.at(8, -1.4, -2.7, (c) => k.fishSandwichBoat(c)).at(-6, -1.4, -2.7, (c) => k.fishSandwichBoat(c, { hull: '#17324f', roof: '#1f5a4c', cloth: '#1d3f63', name: 'DERYA BALIK EKMEK' }));
  b.at(6, 0, 5, (c) => k.fishStools(c, { w: 12, d: 5.4 })).at(-16, 0, 7, (c) => k.fishStall(c)).at(-22, 0, 3, (c) => k.anglerSpot(c));
  b.at(-52, 0, -9, (c) => k.ottomanPier(c, k.BUYUKADA_PIER)).at(-52, 0, 0, (c) => c.at(0, 0, 4, (d) => k.promenade(d, 50, { railing: 'none', anglers: 0, lamps: 12 })));
  b.at(22, 0, 11, (c) => k.planeTree(c)).at(-26, 0, 12, (c) => k.planeTree(c, { h: 12 }));
  b.at(-90, -1.4, -50, (c) => k.buoy(c, { kind: 'starboard' }));
}

/** The whole kit in rows, the low parts in front. */
export default function catalogue(b: ModelBuilderApi): void {
  const row = (z: number, parts: ReadonlyArray<readonly [x: number, draw: (c: ModelBuilderApi) => void]>): void => { for (const [x, draw] of parts) b.at(x, 0, z, draw); };
  b.mat('paving-slab', '#9fa5a6').box(230, 0.02, 250, { y: -1.44, z: 90 });
  row(0, [[80, (c) => k.quayWall(c, 24, { tyres: 4, rings: 6 })], [52, (c) => k.quaySteps(c, { style: 'seats' })], [40, (c) => k.quaySteps(c, { style: 'side', w: 7 })], [20, (c) => k.promenade(c, 24)], [-4, (c) => k.fishStools(c)], [-4, (c) => c.at(0, -1.4, -4, (d) => k.fishSandwichBoat(d))], [-20, (c) => k.fishStall(c)], [-40, (c) => k.fishingShelter(c)], [-62, (c) => k.netRack(c)], [-76, (c) => k.shoreRocks(c)], [-92, (c) => k.rockArmour(c, 12, { kind: 'both' })]]);
  row(36, [[88, (c) => k.timberPier(c)], [60, (c) => k.pileRestaurant(c)], [30, (c) => k.teaGarden(c)], [0, (c) => k.shipyard(c)], [-32, (c) => k.seaBath(c)], [-60, (c) => k.bathingDeck(c)], [-88, (c) => k.landingStage(c)]]);
  row(76, [[78, (c) => k.ottomanPier(c, { ...k.BUYUKADA_PIER, gangway: 'a' })], [38, (c) => k.ottomanPier(c, { ...k.HAYDARPASA_PIER, gangway: 'b' })], [6, (c) => k.ottomanPier(c, { ...k.BOSTANCI_PIER, gangway: 'c' })], [-24, (c) => k.ottomanPier(c, { ...k.MODA_PIER, gangway: 'd' })], [-66, (c) => k.glassPier(c, { gangway: 'e' })]]);
  row(110, [[70, (c) => k.lighthouse(c, k.FENERBAHCE_LIGHT)], [54, (c) => k.lighthouse(c, { ...k.AHIRKAPI_LIGHT, beam: 'beam.2' })], [42, (c) => k.moleLight(c)], [32, (c) => k.boatHoist(c)], [-20, (c) => k.cruiseTerminal(c)], [-80, (c) => k.radarTower(c)]]);
  row(160, [[0, (c) => k.containerBerth(c)]]);
}
