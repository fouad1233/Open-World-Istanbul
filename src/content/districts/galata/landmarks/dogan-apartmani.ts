import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { archFrame, type Surface } from '@kit/church/shapes.ts';
import { balcony, chimney, cornice, roofTerrace } from '@kit/houses/index.ts';
import { band, bayPlaces, type Place, windows } from './parts/elevation.ts';

/**
 * Doğan Apartments, 1892-94: four houses round a court that opens to the Bosphorus. Origin: middle of the three footprints of the map,
 * -Z looks to Serdar-ı Ekrem Street. The hill falls 11 m from the street to the far ends of the wings, so y = 0 is the foot of the
 * wings and the street lies at y = STREET. Plan from OpenStreetMap; storey heights by the number of floors.
 */
const STREET = 10.9, GROUND = 5.2, STOREY = 3.65, UPPER = 5;
const LOW = STREET + GROUND, TOP = LOW + UPPER * STOREY;
const WALL = '#e8cf97', STONE: Surface = ['limestone-pale', '#efe7d6'];
const GATE = { x: 5.6, w: 3.8, h: 4.6 };

const frontZ = (x: number): number => -25.5 - ((x + 22.2) / 45.3) * 2.8;
// Corners from left to right as seen from outside, beginning at the right end of the street front.
const RIGHT: Vec2[] = [[23.1, frontZ(23.1)], [GATE.x + GATE.w / 2, frontZ(GATE.x + GATE.w / 2)], [GATE.x + GATE.w / 2, -14.2], [10.7, -14.1], [7.6, 28.8], [20.2, 29]];
const LEFT: Vec2[] = [[GATE.x - GATE.w / 2, frontZ(GATE.x - GATE.w / 2)], [-22.2, -25.5], [-21.2, 1.9], [-15, 1.9], [-15.1, 18.4], [-10, 18.4], [-9.9, 21], [-1.9, 21.1], [0.2, -14.3], [GATE.x - GATE.w / 2, -14.2]];
const WHOLE: Vec2[] = [RIGHT[0]!, LEFT[1]!, ...LEFT.slice(2, 9), RIGHT[3]!, RIGHT[4]!, RIGHT[5]!];

/** The slope beside the walls, in metres above the foot of the wings. */
const ground = (x: number, z: number): number => Math.max(0, 11 - (z + 28) * 0.2 + x * 0.03);
const inCourt = (x: number, z: number): boolean => x > -2.5 && x < 11 && z > -14.5 && z < 28.5;

function walls(b: ModelBuilderApi): void {
  b.mat('plaster', WALL);
  b.extrude(RIGHT, LOW).extrude(LEFT, LOW);
  b.at(0, LOW, 0, () => b.extrude(WHOLE, TOP - LOW));
  if (b.lod < 2) b.mat('plaster', '#d8bf8a').at(0, LOW - 0.02, 0, () => b.box(GATE.w, 0.04, 14, { x: GATE.x, z: -21 }));
  // The court is a terrace on its own retaining wall.
  b.mat('ashlar-rough', '#b9ad95').box(10.4, STREET - 0.1, 41, { x: 3.9, z: 6.5, skip: 'b' });
  if (b.lod < 2) b.mat('paving-slab', '#c4b8a2').box(10, 0.1, 42, { x: 4.2, y: STREET - 0.1, z: 6, skip: 'b' }).box(GATE.w, 0.1, 14.6, { x: GATE.x, y: STREET - 0.1, z: -21.3, skip: 'b' });
}

function openings(b: ModelBuilderApi): void {
  const cellar = [1.4, 4.7, 8.1], ground0 = STREET + 1.5, upper = Array.from({ length: UPPER }, (_, i) => LOW + 0.85 + i * STOREY);
  const top: Place[] = [], tall: Place[] = [], low: Place[] = [];
  WHOLE.forEach((a, i) => {
    const c = WHOLE[(i + 1) % WHOLE.length]!, length = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (length < 4) return;
    const n = Math.max(1, Math.round(length / 3.05)), front = i === 0;
    const free = (x: number, y: number, z: number): boolean => y > (inCourt(x, z) ? STREET + 0.5 : ground(x, z) + 0.7) && !(z < -14 && Math.abs(x - GATE.x) < GATE.w / 2 + 0.7 && y < LOW);
    top.push(...bayPlaces(a, c, n, upper.slice(-1), free));
    tall.push(...bayPlaces(a, c, n, upper.slice(0, -1), free));
    low.push(...bayPlaces(a, c, n, front ? [ground0] : [...cellar, ground0], free));
  });
  windows(b, { w: 1.2, h: 2.25, trim: STONE, hood: true }, tall);
  windows(b, { w: 1.1, h: 1.95, head: 'round', trim: STONE }, top);
  windows(b, { w: 1.2, h: 2, head: 'segmental', trim: STONE }, low);
}

function ornament(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  for (let i = 0; i < UPPER; i += b.lod ? 5 : 1) band(b, STONE, WHOLE, LOW + i * STOREY, i ? [[0, -0.12], [0.09, -0.1], [0.09, 0.1], [0, 0.12]] : [[0, -0.3], [0.2, -0.22], [0.34, 0], [0.34, 0.14], [0, 0.24]]);
  b.at(0, TOP - 0.55, 0, () => cornice(b, { plan: WHOLE, style: 'modillion', out: 0.75, h: 0.75, color: '#efe7d6' }));
  band(b, ['plaster', WALL], WHOLE, TOP, [[-0.35, 0], [0, 0], [0, 0.95], [0.08, 0.95], [0.08, 1.1], [-0.35, 1.1]]);
  if (!b.detail) return;
  // White corner strips from the street or the slope up to the cornice.
  b.mat(STONE[0], STONE[1]);
  for (const [x, z] of [WHOLE[0]!, WHOLE[1]!, WHOLE[2]!, WHOLE[7]!, WHOLE[10]!, WHOLE[11]!]) b.box(1, TOP - 0.6, 1, { x: x - Math.sign(x) * 0.42, z: z - Math.sign(z) * 0.42 });
  const dir = Math.atan2(2.8, 45.3);
  // Street front: banded ground floor, strips beside the gate, iron balconies in three axes.
  b.at({ x: 0.45, z: frontZ(0.45), ry: dir }, () => {
    b.mat(STONE[0], '#e2d8c3');
    for (let i = 0; i < 7; i++) for (const [from, to] of [[-22.6, 2.9], [7.4, 22.6]] as const) b.box(to - from, 0.1, 0.1, { x: (from + to) / 2, y: STREET + 0.75 + i * 0.62, z: -0.03, skip: 'k' });
    b.mat(STONE[0], STONE[1]);
    for (const x of [-11.7, 1.6, 9.7]) b.box(0.7, TOP - LOW - 0.6, 0.18, { x, y: LOW, z: -0.08, skip: 'bk' });
    const axes = [-18.1, -5.05, 4.55, 17.5];
    b.instances(axes.flatMap((x) => [0, 1, 2, 3].map((f) => ({ x, y: LOW + f * STOREY + 0.05, z: 0 }))), (c) => balcony(c, { w: 3, depth: 0.95, railing: 'belly' }));
    b.at(GATE.x - 0.45, STREET, -0.05, () => {
      b.mat(STONE[0], STONE[1]);
      archFrame(b, GATE.w, GATE.h, 'round', 0.6, 0.35);
      b.box(5.6, 0.4, 0.6, { y: GATE.h + 0.35, z: -0.12, skip: 'k' });
      b.sign('DOĞAN APARTMANI', 3, 0.36, { y: GATE.h + 0.1, z: -0.4, color: '#4b3b22' });
      // Leaves of the iron gate stand open in the passage.
      b.mirrorX(() => b.at({ x: GATE.w / 2 - 0.08, z: 1.1, ry: Math.PI / 2 }, () => b.mat('iron-black').lattice(1.8, 3, { pattern: 'diamond', step: 0.3 })));
      b.mat('lamp').box(0.3, 0.95, 0.3, { y: GATE.h - 0.4, z: 3 });
    });
  });
  b.at({ z: 28.4, y: STREET, x: 2.9 }, () => b.mat(STONE[0], STONE[1]).balustrade([[-4.8, 0, -1.4], [4.6, 0, -1.4]], { style: 'turned' }));
  b.instances([[14, 29, Math.PI], [-6, 21.05, Math.PI]].flatMap(([x, z, ry]) => [0, 1, 2, 3, 4].map((f) => ({ x: x!, y: LOW - 0.02 + (f - 1) * STOREY + 0.05, z: z!, ry: ry! }))), (c) => balcony(c, { w: 3.6, depth: 1.1, railing: 'belly' }));
}

function roof(b: ModelBuilderApi): void {
  if (b.lod === 2) return void b.mat('plaster', WALL).box(4, 2.4, 4.5, { x: 17, y: TOP, z: -12 });
  b.at(0, TOP + 0.02, 0, () => {
    b.mat('roof-felt', '#8d8478').at(0, 0, 0, () => b.extrude(WHOLE, 0.04));
    if (!b.detail) return;
    for (const [x, z, w, d] of [[14.5, 21, 9, 11], [-7.5, 12, 8, 9]] as const) b.at(x, 0.05, z, () => roofTerrace(b, { w, d, parasol: '#e8dcc0' }));
    for (const [x, z] of [[16, -22], [6, -18], [-8, -20], [-17, -8], [14, 2], [-9, -3]] as const) b.at(x, 0, z, () => chimney(b, { h: 1.9, pots: 3 }));
    b.mat('plaster', WALL).box(4, 2.4, 4.5, { x: 17, z: -12 }).box(4, 2.4, 4.5, { x: -14, z: -16 });
  });
}

export default {
  build(b) {
    walls(b);
    openings(b);
    ornament(b);
    roof(b);
    const h = TOP;
    b.collideBox(14.4, h, 14, { x: 15.6, z: -21.2 }).collideBox(12.6, h, 43, { x: 14.6, z: 7.5 }).collideBox(25.8, h, 13, { x: -9.2, z: -20.4 }).collideBox(20.8, h, 16, { x: -10.6, z: -6 }).collideBox(13.4, h, 19, { x: -8.2, z: 11.5 });
    b.collideBox(GATE.w, TOP - LOW, 14, { x: GATE.x, y: LOW, z: -21 }).collideBox(10.4, STREET, 41, { x: 3.9, z: 6.5 }).collideBox(GATE.w, STREET, 14.4, { x: GATE.x, z: -21 }).collideBox(9.6, 1.1, 0.3, { x: 2.9, y: STREET, z: 27 });
    b.light([GATE.x, STREET + 3.6, -25], { color: '#ffd9a0', intensity: 40, range: 10, when: 'night' }).light([4, STREET + 4, 4], { color: '#ffd9a0', intensity: 60, range: 14, when: 'night' });
    b.anchor('photo.1', [4, STREET, 24.5], Math.PI).anchor('door.main', [GATE.x, STREET, -29.5]).anchor('lean.1', [2, STREET, 26.3], Math.PI);
  },
} satisfies LandmarkBuilder;
