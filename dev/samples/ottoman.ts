/**
 * Catalogue of `@kit/ottoman`. The default export draws every part in rows; the named ones draw whole mosques:
 * `npm run -s shot -- model dev/samples/ottoman.ts --export suleymaniye --views front-left`.
 */
import type { ModelBuilderApi } from '@contracts';
import * as o from '../../src/kit/ottoman/index.ts';

type Draw = (b: ModelBuilderApi) => void;

/** Draws items left to right (seen from the front), each with its own width. */
function row(b: ModelBuilderApi, z: number, items: ReadonlyArray<readonly [width: number, draw: Draw]>): void {
  let x = items.reduce((s, [w]) => s + w, 0) / 2;
  for (const [w, draw] of items) {
    b.at(x - w / 2, 0, z, draw);
    x -= w;
  }
}

/** Small things: columns, windows, fountains, stones. */
export function details(b: ModelBuilderApi): void {
  row(b, 0, [
    ...(['muqarnas', 'lozenge', 'corinthian'] as const).map((capital) => [2, (c: ModelBuilderApi) => o.column(c, { h: 4.5, capital })] as const),
    ...(['grille', 'lattice', 'glass', 'tall', 'round'] as const).map((kind) => [3.4, (c: ModelBuilderApi) => o.facade(c, { length: 3.2, h: 5, rows: [{ kind, w: 1.5, h: kind === 'round' ? 1.5 : 2.8, y: 1, count: 1 }] })] as const),
    [4, (c) => o.iznikPanel(c, 3, 3)], [4, (c) => o.inscription(c, 3.4, 0.8, { y: 1.5 })], [4, (c) => o.woodenDoor(c, 2, 3)],
    [4, (c) => o.wallFountain(c)], [4, (c) => o.wallFountain(c, { tiles: true, style: 'baroque' })], [6, (c) => o.tapRow(c, { count: 5 })], [3, (c) => o.wellHead(c)],
  ]);
  row(b, 14, [
    [12, (c) => o.graveyard(c, { width: 11, depth: 9 })], [8, (c) => o.sebil(c)], [14, (c) => o.squareFountain(c)], [12, (c) => o.ablutionFountain(c)], [12, (c) => o.ablutionFountain(c, { style: 'baroque', sides: 6 })],
    [9, (c) => o.portal(c, { w: 7, h: 11, d: 2.5 })], [8, (c) => o.gate(c)], [8, (c) => o.gate(c, { style: 'baroque' })],
  ]);
}

/** Dependencies of a mosque complex and civic buildings. */
export function buildings(b: ModelBuilderApi): void {
  row(b, 0, [[18, (c) => o.tomb(c)], [18, (c) => o.tomb(c, { sides: 6, r: 4, style: 'baroque' })], [20, (c) => o.library(c)], [14, (c) => o.clockTower(c)], [32, (c) => o.soupKitchen(c)]]);
  row(b, 48, [[42, (c) => o.madrasa(c)], [44, (c) => o.han(c)], [24, (c) => o.hammam(c)]]);
  row(b, 95, [[60, (c) => o.aqueduct(c, { length: 54 })], [32, (c) => o.bazaarRoof(c, { width: 28, depth: 24 })], [32, (c) => o.bazaarRoof(c, { width: 28, depth: 24, kind: 'vaults' })]]);
}

/** Domes and minarets. */
export function towers(b: ModelBuilderApi): void {
  row(b, 0, [
    ...(['classical', 'fluted', 'baroque', 'empire', 'brick'] as const).map((style, i) => [9, (c: ModelBuilderApi) => o.minaret(c, { height: [64, 60, 52, 42, 30][i]!, style })] as const),
    [24, (c) => { o.drum(c, { r: 9, h: 3, windows: 20 }); c.at(0, 3, 0, () => o.leadDome(c, { r: 9 })); }], [22, (c) => o.semiDome(c, { r: 9, windows: 7 })],
    [7, (c) => o.weightTower(c, { r: 2, h: 12 })], [7, (c) => o.weightTower(c, { r: 2, h: 12, cap: 'bell' })], [7, (c) => o.weightTower(c, { r: 2, h: 12, cap: 'cone' })],
  ]);
}

/** Forty-eight ordinary mosques, every one from another seed and footprint. */
export function neighbourhood(b: ModelBuilderApi): void {
  for (let i = 0; i < 24; i++) b.at(((i % 8) - 3.5) * -44, 0, Math.floor(i / 8) * 46, () => o.neighbourhoodMosque(b, { width: 9 + ((i * 7) % 30), depth: 11 + ((i * 11) % 27), seed: i * 13 + 5 }));
}
export const small = (b: ModelBuilderApi): void => o.neighbourhoodMosque(b, { width: 14, depth: 17, seed: 3, style: 'old' });
export const revival = (b: ModelBuilderApi): void => o.neighbourhoodMosque(b, { width: 28, depth: 32, seed: 12, style: 'revival' });
export const tiled = (b: ModelBuilderApi): void => o.neighbourhoodMosque(b, { width: 10, depth: 13, seed: 4, style: 'tiled' });
export const modern = (b: ModelBuilderApi): void => o.modernMosque(b, { width: 26, depth: 34, kind: 'shell' });
export const modernCube = (b: ModelBuilderApi): void => o.modernMosque(b, { width: 24, depth: 30, kind: 'cube' });

const imperial = (id: keyof typeof o.IMPERIAL_MOSQUES): Draw => (b) => o.imperialMosque(b, o.IMPERIAL_MOSQUES[id]);
const baroque = (id: keyof typeof o.BAROQUE_MOSQUES): Draw => (b) => o.baroqueMosque(b, o.BAROQUE_MOSQUES[id]);
export const suleymaniye = imperial('suleymaniye'), sultanahmet = imperial('sultanahmet'), yeniCami = imperial('yeniCami'), fatih = imperial('fatih');
export const sehzade = imperial('sehzade'), mihrimah = imperial('mihrimahEdirnekapi'), mihrimahUskudar = imperial('mihrimahUskudar'), nuruosmaniye = imperial('nuruosmaniye');
export const ortakoy = baroque('ortakoy'), dolmabahce = baroque('dolmabahce'), nusretiye = baroque('nusretiye'), pertevniyal = baroque('pertevniyal');
/** Yeni Cami with a Ramadan greeting between its minarets. */
export function mahya(b: ModelBuilderApi): void {
  yeniCami(b);
  o.mahya(b, { from: [21, 34, -22], to: [-21, 34, -22], text: 'Hoş geldin Ramazan' });
}

/** The whole kit in one picture. */
export default function catalogue(b: ModelBuilderApi): void {
  b.at(0, 0, 0, details);
  b.at(0, 0, 34, buildings);
  b.at(0, 0, 160, towers);
}
