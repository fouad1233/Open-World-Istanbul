/**
 * Catalogue of `@kit/palace`. The default export draws every part in rows; the named ones draw single groups and whole palaces:
 * `npm run -s shot -- model dev/samples/palace.ts --export dolmabahce --views front-left`.
 */
import type { ModelBuilderApi } from '@contracts';
import * as p from '../../src/kit/palace/index.ts';
import { cypress } from '../../src/kit/plants/index.ts';

type Draw = (b: ModelBuilderApi) => void;

/** Draws items left to right (seen from the front), each with its own width. */
function row(b: ModelBuilderApi, z: number, items: ReadonlyArray<readonly [width: number, draw: Draw]>): void {
  let x = items.reduce((s, [w]) => s + w, 0) / 2;
  for (const [w, draw] of items) {
    b.at(x - w / 2, 0, z, draw);
    x -= w;
  }
}

/** Orders, windows and ornaments, close up. */
export function elements(b: ModelBuilderApi): void {
  row(b, 0, [
    ...(['tuscan', 'doric', 'ionic', 'corinthian', 'composite', 'moorish'] as const).map((order) => [1.5, (c: ModelBuilderApi) => p.classicColumn(c, { h: 5, order, r: 0.3, fluted: order === 'ionic' || order === 'corinthian', shaft: order === 'moorish' ? p.MASONRY.ciragan.shaft : undefined })] as const),
    ...(['tuscan', 'ionic', 'corinthian'] as const).map((order) => [1.3, (c: ModelBuilderApi) => p.orderPilaster(c, { h: 5, w: 0.6, order, panel: true })] as const),
    [2.4, (c) => p.reliefPanel(c, { w: 1.4, h: 3 })], [3, (c) => { c.at(0, 3.5, 0, () => p.sunburst(c, { r: 0.6, sprays: true })); p.festoon(c, { w: 2 }); c.at(0, 1.2, 0, () => p.festoon(c, { w: 2 })); p.reliefPanel(c, { w: 2.4, h: 0.8 }); }],
    [3, (c) => { p.pedestal(c, { w: 0.9, h: 1.2 }); c.at(0, 1.2, 0, () => p.urn(c, { h: 1.8 })); c.at(0, 3.5, 0, () => p.shellCrest(c, { w: 2 })); }], [5, (c) => p.stoneBalustrade(c, { length: 4, fine: true, urns: 1 })],
  ]);
  row(b, 7, (['plain', 'hood', 'pediment', 'segment', 'garland', 'arched', 'triple', 'moorish', 'pointed', 'tiled', 'round', 'grille'] as const).map((kind) => {
    const w = kind === 'triple' ? 3.4 : 1.5, h = kind === 'round' ? 1.5 : kind === 'grille' ? 1.2 : 2.9;
    return [w + 2, (c: ModelBuilderApi) => p.palaceFront(c, { w: w + 1.9, bays: 1, storeys: [{ h: 6, sill: 1.4, window: { kind, w, h, apron: kind === 'garland' ? 0.9 : 0, balcony: kind === 'segment' }, course: 0.8, grand: true }], stone: kind === 'moorish' ? p.MASONRY.ciragan : kind === 'pointed' || kind === 'tiled' ? p.MASONRY.national : p.MASONRY.dolmabahce })] as const;
  }));
}
export const block: Draw = (b) => p.palaceBlock(b, { w: 22, d: 16, crown: 'balustrade', urns: 2, front: { bays: 5 }, storeys: [
  { h: 3.6, window: { kind: 'grille', w: 1.2, h: 1.3 }, rustic: true, course: 0.5, sill: 1 }, { h: 6.6, window: { kind: 'garland', w: 1.5, h: 3.1 }, between: 'pair', course: 1 }, { h: 6.6, window: { kind: 'arched', w: 1.5, h: 3.4 }, between: 'pair', course: 1.4, grand: true }] });
const sea = (id: keyof typeof p.SEAFRONTS): Draw => (b) => p.seafrontPalace(b, p.SEAFRONTS[id]);
export const dolmabahce = sea('dolmabahce'), ciragan = sea('ciragan'), beylerbeyi = sea('beylerbeyi');
/** Gates, side by side. */
export function gates(b: ModelBuilderApi): void {
  row(b, 0, [[34, (c) => p.palaceGate(c)], [34, (c) => p.palaceGate(c, { style: 'treasury', open: 1.2 })], [18, (c) => p.sublimePorte(c)], [50, (c) => p.universityGate(c)]]);
}
/** Fences, garden gates and lamps. */
export function ironwork(b: ModelBuilderApi): void {
  row(b, 0, [[13, (c) => p.palaceFence(c, { length: 12 })], [7, (c) => p.ironGate(c, { open: 0.4 })], [3, (c) => p.crystalLamp(c)], [3, (c) => p.crystalLamp(c, { arms: 2, tint: '#24463a' })]]);
}
/** Old palace: kiosks, tower, gate, kitchens behind. */
export function topkapi(b: ModelBuilderApi): void {
  row(b, 0, [[26, (c) => p.tileKiosk(c)], [22, (c) => p.tileKiosk(c, { plan: 'rect', w: 13, d: 9, gallery: false, dome: false, tiles: false, terrace: 0.6 })], [7, p.iftarBower], [16, (c) => p.towerOfJustice(c)], [26, (c) => p.twinTowerGate(c)]]);
  b.at(0, 0, 38, () => p.palaceKitchens(b));
}
export const garden: Draw = (b) => p.palaceGarden(b);
/** Public buildings of the 19th and early 20th century. */
export function city(b: ModelBuilderApi): void {
  row(b, 0, [[40, (c) => p.bankHouse(c)], [70, (c) => p.nationalHall(c)], [52, (c) => p.grandHotel(c)]]);
}
/** Embassy and museum. */
export function civic(b: ModelBuilderApi): void {
  row(b, 0, [[52, (c) => p.embassy(c)], [90, (c) => p.museum(c)]]);
}
/** Pavilions and clock tower. */
export function pavilions(b: ModelBuilderApi): void {
  row(b, 0, [[36, (c) => p.gardenPavilion(c)], [10, (c) => p.hamidiyeClockTower(c)], [26, (c) => p.gardenPavilion(c, { style: 'ihlamur' })]]);
}
/** A quay with palace, garden, fence, gate and lamps: how the parts work together. */
export function postcard(b: ModelBuilderApi): void {
  b.at(0, 1.9, 0, () => quay(b));
}
function quay(b: ModelBuilderApi): void {
  b.at(0, 0, 0, () => p.seafrontPalace(b, p.SEAFRONTS.beylerbeyi));
  b.mat('paving-slab', '#cfc6b2').box(130, 0.6, 14, { y: -0.6, z: -29, skip: 'b' }).mat('gravel', '#d5c8ab').box(130, 0.5, 70, { y: -0.52, z: 13, skip: 'b' });
  b.mat('kerb').box(130, 2.2, 0.8, { y: -2.2, z: -36.3 }).mat('glass-dark', '#2f5a66').box(400, 0.1, 160, { y: -1.7, z: -116, skip: 'b' });
  for (const x of [1, -1]) {
    b.at(x * 22, 0, -13, () => p.parterre(b, { w: 22, d: 10 }));
    b.at(x * 32.5, 0, -33.5, () => p.palaceFence(b, { length: 58 }));
    for (const k of [10, 24, 38]) b.at(x * k, 0, -23, () => p.crystalLamp(b));
    b.repeat(4, [x * 6, 0, 0], () => b.at(x * 38, 0, 2, () => cypress(b)));
  }
  b.at(0, 0, -33.5, () => p.ironGate(b, { w: 4.6, open: 1.3 }));
  b.at(0, 0, -15.5, () => p.basinFountain(b, { r: 4.6, swans: 6 }));
}
/** Single works for a close look: the kiosk and the post office. */
export const kiosk: Draw = (b) => p.tileKiosk(b), postOffice: Draw = (b) => p.nationalHall(b);
export default elements;
