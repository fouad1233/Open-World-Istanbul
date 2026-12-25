/**
 * Catalogue of `@kit/church`. The default export draws every part in rows; the named ones draw single buildings:
 * `npm run -s shot -- model dev/samples/church.ts --export hagiaSophia --views front-left`.
 */
import type { ModelBuilderApi } from '@contracts';
import * as k from '../../src/kit/church/index.ts';

type Draw = (b: ModelBuilderApi) => void;

/** Draws items left to right (seen from the front), each with its own width. */
function row(b: ModelBuilderApi, z: number, items: ReadonlyArray<readonly [width: number, draw: Draw]>): void {
  let x = items.reduce((s, [w]) => s + w, 0) / 2;
  for (const [w, draw] of items) {
    b.at(x - w / 2, 0, z, draw);
    x -= w;
  }
}

/** Crosses, windows, gates, graves, towers. */
export function details(b: ModelBuilderApi): void {
  row(b, 0, [
    ...(['latin', 'orthodox', 'armenian', 'trefoil'] as const).map((style) => [2.2, (c: ModelBuilderApi) => k.cross(c, 2.4, { style })] as const),
    [3, (c) => k.archWindow(c, { w: 1.4, h: 3, bars: [2, 4] }, 0, 0.6)], [3, (c) => k.archWindow(c, { w: 1.4, h: 3.4, head: 'pointed', glass: 'stained-glass' }, 0, 0.6)],
    [4, (c) => k.roseWindow(c, 1.6, { spokes: 12 }, 0, 2)], [3.5, (c) => k.archDoor(c, 2, 3.8)], [4, (c) => k.starOfDavid(c, 1.4, 0, 2)], [3, (c) => k.tablets(c, 2.6, 0, 0.4)],
    [8, (c) => k.precinctWall(c, { length: 7.4, open: true })], [6, (c) => k.cemetery(c, { width: 5, depth: 7 })],
  ]);
  row(b, 16, [
    ...(['lantern', 'spire', 'cone', 'onion', 'flat'] as const).map((cap) => [6, (c: ModelBuilderApi) => k.bellTower(c, { h: 18, cap })] as const),
    [6, (c) => k.ironBellTower(c)], [9, (c) => k.byzantineDrum(c, { r: 3.2, h: 3.2 })], [9, (c) => k.byzantineDrum(c, { r: 3.2, h: 3.2, roof: 'tile' })],
    [9, (c) => k.byzantineApse(c, { r: 3, h: 8 })], [9, (c) => k.chapelFront(c)],
  ]);
}

export const hagiaSophia: Draw = (b) => k.greatBasilica(b);
export const chora: Draw = (b) => k.byzantineChurch(b, k.BYZANTINE_CHURCHES.chora);
export const pammakaristos: Draw = (b) => k.byzantineChurch(b, k.BYZANTINE_CHURCHES.pammakaristos);
export const zeyrek: Draw = (b) => k.byzantineChurch(b, k.BYZANTINE_CHURCHES.zeyrek);
export const littleHagiaSophia: Draw = (b) => k.byzantineChurch(b, k.BYZANTINE_CHURCHES.littleHagiaSophia);
export const stStephen: Draw = (b) => k.ironChurch(b);
export const stAnthony: Draw = (b) => k.gothicChurch(b);
export const courtGate: Draw = (b) => k.courtGate(b);
export const hagiaTriada: Draw = (b) => k.neoByzantineChurch(b);
export const greekParish: Draw = (b) => k.walledChurch(b, { width: 30, depth: 36 });
export const armenianParish: Draw = (b) => k.walledChurch(b, { width: 28, depth: 34, community: 'armenian' });
export const fenerSchool: Draw = (b) => k.redBrickSchool(b);
export const college: Draw = (b) => k.stoneCollege(b);
export const haydarpasa: Draw = (b) => k.towerSchool(b);
export const galatasarayGate: Draw = (b) => k.monumentalGate(b);
export const orphanage: Draw = (b) => k.timberInstitution(b);

/** Byzantine churches side by side. */
export function byzantine(b: ModelBuilderApi): void {
  row(b, 0, [[30, chora], [30, pammakaristos], [30, zeyrek], [46, littleHagiaSophia]]);
}

/** Churches of the nineteenth century and the parish churches. */
export function churches(b: ModelBuilderApi): void {
  row(b, 0, [[28, stStephen], [32, stAnthony], [32, hagiaTriada], [34, greekParish], [32, armenianParish]]);
}

/** Synagogues, schools, gates. */
export function community(b: ModelBuilderApi): void {
  row(b, 0, [
    ...(['modern', 'ornate', 'old'] as const).map((style) => [15, (c: ModelBuilderApi) => k.synagogueFront(c, { style })] as const),
    [17, (c) => k.synagogue(c)], [34, courtGate], [18, galatasarayGate], [26, (c) => k.communitySchool(c)], [26, (c) => k.communitySchool(c, { emblem: 'star', wall: ['plaster', '#d9c7a0'] })],
  ]);
}

/** The large institutions. */
export function schools(b: ModelBuilderApi): void {
  row(b, 0, [[66, fenerSchool], [46, college], [90, haydarpasa], [86, orphanage]]);
}

/** The whole kit in one picture. */
export default function catalogue(b: ModelBuilderApi): void {
  b.at(0, 0, 0, details);
  b.at(0, 0, 40, community);
  b.at(0, 0, 80, churches);
  b.at(0, 0, 130, byzantine);
  b.at(0, 0, 210, schools);
}
