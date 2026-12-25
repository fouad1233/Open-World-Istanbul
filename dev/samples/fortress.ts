/**
 * Catalogue of `@kit/fortress`. The default export draws every part in rows; the named ones draw scenes:
 * `npm run -s shot -- model dev/samples/fortress.ts --export landWalls --views front-left`.
 */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { flagPole } from '../../src/kit/props/street/flags.ts';
import * as f from '../../src/kit/fortress/index.ts';

type Draw = (b: ModelBuilderApi) => void;

/** Draws items left to right (seen from the front), each with its own width. */
function row(b: ModelBuilderApi, z: number, items: ReadonlyArray<readonly [width: number, draw: Draw]>): void {
  let x = items.reduce((s, [w]) => s + w, 0) / 2;
  for (const [w, draw] of items) {
    b.at(x - w / 2, 0, z, draw);
    x -= w;
  }
}

/** Straight foot of a wall of length `l`, seen from the front. */
const foot = (l: number, y = 0): Vec3[] => [[l / 2, 0, 0], [0, y / 2, 0], [-l / 2, y, 0]];

/** Small things: guns, gate leaves, stumps, heaps, beds. */
export function details(b: ModelBuilderApi): void {
  row(b, 0, [
    [5, (c) => f.cannon(c)], [4, (c) => f.cannon(c, { kind: 'carriage' })], [4, (c) => f.cannon(c, { kind: 'field' })], [3, (c) => f.cannonballs(c)], [3, (c) => f.cannonballs(c, { stone: true, r: 0.33, n: 3 })],
    [8, (c) => { f.gunPlatform(c); c.at(0, 0.18, 0, () => f.cannon(c, { kind: 'carriage' })); }], [6, (c) => f.gateLeaves(c, 4, 4.6, { open: 0.5 })], [6, (c) => f.gateLeaves(c, 4, 5, { arched: true, open: 0 })],
    [3, (c) => f.brokenColumn(c)], [5, (c) => f.brokenColumn(c, { fallen: true, l: 4 })], [9, (c) => f.rubbleHeap(c)], [4, (c) => f.bush(c)], [3, (c) => f.medusaHead(c)], [10, (c) => f.vegetableBeds(c)],
  ]);
}

/** The ways of building, and walls in different states. */
export function walls(b: ModelBuilderApi): void {
  row(b, 0, (Object.keys(f.MASONRY) as Array<keyof typeof f.MASONRY>).map((style) => [13, (c: ModelBuilderApi) => void f.curtainWall(c, { path: foot(11), h: 7, thickness: 2, style, decay: style === 'restored' ? 0 : 0.15 })] as const));
  row(b, 20, [
    [30, (c) => void f.curtainWall(c, { path: foot(26), decay: 0 , style: 'restored' })], [30, (c) => void f.curtainWall(c, { path: foot(26), decay: 0.4, ivy: 0.45 })], [30, (c) => void f.curtainWall(c, { path: foot(26), decay: 0.6, breaches: [{ s: 14, w: 15, depth: 0.85 }] })],
    [34, (c) => void f.curtainWall(c, { path: foot(30, 13), h: 8, style: 'ottoman', thickness: 3.5, battlements: { cap: 'pitched' } })],
  ]);
}

/** Towers of the town walls and castles. */
export function towers(b: ModelBuilderApi): void {
  row(b, 0, [
    [16, (c) => f.wallTower(c, { style: 'restored' })], [16, (c) => f.wallTower(c, { shape: 'octagon', decay: 0.3 })], [16, (c) => f.wallTower(c, { decay: 0.6, split: 0.3, ivy: 0.4 })], [16, (c) => f.wallTower(c, { shape: 'hexagon', decay: 0.2 })],
    [14, (c) => f.wallTower(c, { shape: 'pentagon', style: 'sea', w: 9, h: 13, decay: 0.3 })], [12, (c) => f.wallTower(c, { shape: 'horseshoe', w: 7, h: 12, decay: 0.4 })], [12, (c) => f.wallTower(c, { shape: 'round', style: 'genoese', w: 8, h: 14 })],
  ]);
  row(b, 34, [[32, (c) => f.greatTower(c)], [32, (c) => f.greatTower(c, { sides: 12, r: 11.6, h: 17, stages: [{ r: 7.5, h: 6 }], roof: true })], [34, (c) => f.genoeseTower(c)], [48, (c) => f.isletTower(c)]]);
}

/** Gates. */
export function gates(b: ModelBuilderApi): void {
  row(b, 0, [[36, (c) => f.wallGate(c)], [36, (c) => f.wallGate(c, { style: 'restored', head: 'lintel', decay: 0, h: 5 })], [18, (c) => f.wallGate(c, { towers: false, length: 12, w: 2.4, h: 3.6, wallH: 8, style: 'ottoman' })], [74, (c) => f.goldenGate(c)]]);
}

/** Monuments, ruins, aqueduct. */
export function monuments(b: ModelBuilderApi): void {
  row(b, 0, [[12, (c) => f.egyptianObelisk(c)], [8, (c) => f.serpentColumn(c)], [12, (c) => f.walledObelisk(c)], [12, (c) => f.honorificColumn(c)], [10, (c) => f.honorificColumn(c, { kind: 'granite' })], [10, (c) => f.honorificColumn(c, { kind: 'goths' })], [24, (c) => f.foundations(c, { apse: true })], [30, (c) => f.ruinedHall(c)]]);
  row(b, 34, [[84, (c) => f.valensAqueduct(c, { ivy: 0.15 })]]);
}

/** 150 m of the Theodosian walls over uneven ground. */
export function landWalls(b: ModelBuilderApi): void {
  const ground = (x: number, z: number): number => 2 + 2 * Math.sin(x / 38) + 0.8 * Math.sin(z / 14 + x / 20), path = [75, 25, -25, -75].map((x): Vec3 => [x, ground(x, 0), 4 * Math.sin(x / 40)]);
  f.landWalls(b, { path, ground });
  terrain(b, ground, 85, -62, 30);
}

/** Curtain wall between two great towers on a slope, as Rumeli Hisarı stands above the water. */
export function castle(b: ModelBuilderApi): void {
  const ground = (x: number, z: number): number => 1.5 + Math.max(0, z + 24) * 0.42 + Math.max(0, -x) * 0.05, at = (x: number, z: number): Vec3 => [x, ground(x, z), z];
  const put = (x: number, z: number, draw: () => void): void => void b.at(x, ground(x, z), z, draw), wall = { style: 'ottoman', h: 9, thickness: 4, decay: 0.06, worn: 0.15, battlements: { cap: 'pitched' } } as const;
  put(0, -20, () => f.greatTower(b, { sides: 12, r: 11.6, h: 20, footing: 8, stages: [{ r: 7.4, h: 6 }] }));
  put(46, 46, () => f.greatTower(b, { footing: 9 }));
  put(-54, 40, () => f.greatTower(b, { r: 13.3, h: 19, footing: 9, seed: 3 }));
  put(36, -14, () => f.wallTower(b, { shape: 'round', w: 9, h: 14, style: 'ottoman', footing: 5 }));
  put(-38, -16, () => f.wallTower(b, { shape: 'octagon', w: 10, h: 14, style: 'ottoman', footing: 5 }));
  f.curtainWall(b, { ...wall, path: [at(46, 34), at(41, 10), at(36, -14), at(11, -18)] });
  f.curtainWall(b, { ...wall, path: [at(-11, -18), at(-38, -16), at(-48, 8), at(-54, 27)] });
  f.curtainWall(b, { ...wall, path: [at(-42, 44), at(-4, 52), at(34, 46)] });
  put(14, 6, () => flagPole(b, { h: 22 }));
  terrain(b, ground, 90, -50, 75);
}

/** Underground hall, raised above the floor of the studio, which would hide the mirror world. From inside: `--views eye-front --night --nohuman --zoom 3.6 --focus 2.4,16.6,5`. */
export const cistern: Draw = (b) => void b.at(0, 14, 0, () => f.cistern(b));
export const galata: Draw = (b) => f.genoeseTower(b);
export const maiden: Draw = (b) => f.isletTower(b);
export const aqueduct: Draw = (b) => f.valensAqueduct(b, { length: 154, ivy: 0.15 });
export const golden: Draw = (b) => f.goldenGate(b);

/** Grass surface under a scene. */
function terrain(b: ModelBuilderApi, y: (x: number, z: number) => number, half: number, z0: number, z1: number): void {
  const p: number[] = [], i: number[] = [], n = 40, m = Math.round((z1 - z0) / 4);
  for (let j = 0; j <= m; j++) for (let k = 0; k <= n; k++) {
    const x = -half + (2 * half * k) / n, z = z0 + ((z1 - z0) * j) / m, a = j * (n + 1) + k;
    p.push(x, y(x, z), z);
    if (j < m && k < n) i.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2);
  }
  b.mat('grass', '#7d8a4e').mesh(p, i, { smooth: true, uvs: Array.from({ length: (p.length / 3) * 2 }, (_, q) => p[Math.floor(q / 2) * 3 + (q % 2) * 2]!) });
}

/** The whole kit in one picture. */
export default function catalogue(b: ModelBuilderApi): void {
  b.at(0, 0, 0, details);
  b.at(0, 0, 14, walls);
  b.at(0, 0, 62, gates);
  b.at(0, 0, 100, monuments);
  b.at(0, 0, 165, towers);
}
