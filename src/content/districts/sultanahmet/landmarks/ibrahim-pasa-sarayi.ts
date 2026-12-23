import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { arcade, archRing, littleDome, Parts, portal, type WindowRow } from '@kit/ottoman/index.ts';
import { block, chimney } from './parts/block.ts';
import { row } from './parts/row.ts';

/**
 * Palace of İbrahim Paşa, 1520s, today the Museum of Turkish and Islamic Arts. Outline from the map; −Z = towards the Hippodrome.
 * The ground rises 4 m from the square to the court behind the front wall. Origin: `building r8120955` of the atlas; y = 0 is the square.
 */
const YARD = 2.9, BANDED = 'brick-byzantine', BAND_TINT = '#cdb9a0', ROUGH = 'ashlar-rough';

const twoRows = (low: number, high: number, pitch = 3.6) => (length: number): WindowRow[] => {
  const n = Math.max(2, Math.round(length / pitch));
  return [{ kind: 'grille', w: 1.25, h: 1.9, y: low, count: n }, { kind: 'lattice', w: 0.95, h: 1.4, y: high, count: n }];
};

/** Tall blind arches of the ground floor towards the square. */
function blindArches(b: ModelBuilderApi, n: number, pitch: number, h: number): void {
  if (b.lod === 2) return;
  row(b, n, pitch, () => {
    b.mat(ROUGH, '#c2b59c').arch(pitch * 0.64, h - 1.1, 0.7, { shape: 'pointed', pier: pitch * 0.18, top: 1.1, z: -0.35 });
    if (!b.detail) return;
    archRing(b, pitch * 0.64, pitch * 0.36, h - 1.1 - pitch * 0.36, 0.45, -0.72, 13, ['#a5614a', '#d9cdb4']);
    b.mat('black', '#3f3a33').box(0.9, 1.3, 0.08, { y: 2.2, z: -0.03, skip: 'k' }).mat('iron-black').lattice(0.9, 1.3, { y: 2.2, z: -0.1, step: 0.22, bar: 0.03 });
  });
}

/** The timber loggia of the hall, on stone corbels above the square, from which the sultan watched the festivals. */
function loggia(b: ModelBuilderApi, w: number, h: number): void {
  const d = 2.4;
  if (b.detail) row(b, 6, w / 5.4, () => b.mat('limestone-pale').box(0.34, 0.45, 2.2, { y: -0.45, z: -1.1 }).box(0.34, 0.45, 1.4, { y: -0.9, z: -0.7 }).box(0.34, 0.45, 0.7, { y: -1.35, z: -0.35 }));
  b.mat('wood-dark', '#6b4a35').box(w, 0.25, d, { z: -d / 2 }).box(w, 0.95, 0.1, { y: 0.25, z: -d + 0.08 }).box(0.1, 0.95, d, { x: w / 2 - 0.05, y: 0.25, z: -d / 2 }).box(0.1, 0.95, d, { x: -w / 2 + 0.05, y: 0.25, z: -d / 2 });
  b.mat('glass-dark').box(w - 0.2, h - 1.8, d - 0.35, { y: 1.2, z: -d / 2 + 0.05, skip: 'tb' });
  b.mat('wood-dark', '#6b4a35').box(w, 0.45, d, { y: h - 0.6, z: -d / 2 });
  row(b, 7, (w - 0.2) / 6, () => b.box(0.16, h - 1.4, 0.16, { y: 1, z: -d + 0.1 }));
  if (b.detail) row(b, 6, (w - 0.2) / 6, () => b.lattice(w / 6 - 0.2, 1.25, { y: 1.2, z: -d + 0.08, pattern: 'diamond', step: 0.16, bar: 0.03 }));
  b.mat('lead').roof('hip', w, d + 0.4, 0.8, { y: h - 0.15, z: -d / 2, overhang: 0.55 });
}

/** Hall of audience: vaulted substructure below, one great room above. */
function hall(b: ModelBuilderApi, parts: Parts): void {
  const x0 = 39.2, x1 = 57.1, mid = (x0 + x1) / 2, floor = 6.6, top = 15;
  block(b, parts, { x0, x1, z0: -22.9, z1: 27.5, h: floor, stone: ROUGH, tint: '#c8bca4' });
  block(b, parts, { x0, x1, z0: -23.2, z1: 27.5, y0: floor, h: top, stone: BANDED, tint: BAND_TINT, roof: 4.3, eave: 0.9, rows: (l, k) => twoRows(1.3, 5.2)(l).map((r) => (k ? r : { ...r, count: 5, skip: (i) => i > 0 && i < 4 })) });
  parts.at(b, { x: mid, z: -22.9 }, () => blindArches(b, 3, 5.8, floor));
  b.at({ x: x1, z: 2, ry: -Math.PI / 2 }, () => blindArches(b, 7, 7, floor));
  b.at(mid, floor + 0.5, -23.2, () => loggia(b, 9.4, 5.6));
  if (b.lod < 2) for (const [x, z] of [[x0 + 2, -14], [x1 - 2, -6], [x0 + 2, 6], [x1 - 2, 14], [x0 + 2, 22]] as const) chimney(b, x, top + 0.6, z, 3);
}

/** Wall towards the square with the gate; a covered gallery runs along its top. */
function frontRange(b: ModelBuilderApi, parts: Parts): void {
  const x0 = 0.4, x1 = 39.2, w = x1 - x0, h = 7.4, deep = 4.2, gate = 4.6, side = (w - gate) / 2;
  parts.at(b, { x: (x0 + x1) / 2, z: -23.2 }, () => {
    for (const s of [1, -1]) b.at(s * (gate + side) / 2, 0, 0, () => {
      b.mat(ROUGH, '#c8bca4').box(side, h, deep, { z: deep / 2, skip: 'b' }).collideBox(side, h, deep, { z: deep / 2 });
      blindArches(b, 3, side / 3.05, h - 0.8);
    });
    parts.at(b, { x: 0, z: -0.9 }, () => portal(b, { w: gate, h: h + 1.2, d: deep + 0.9, open: true, crest: false, stone: 'limestone-pale', anchor: 'door.main' }, parts));
    b.mat('marble-grey').solid(() => b.at({ z: 0.6 }, () => b.stairs(2.6, YARD / 17, 0.3, 17)));
    if (b.lod < 2) parts.at(b, { x: 0, y: h, z: 0.4 }, () => arcade(b, { bays: 11, bay: w / 11, columnH: 1.7, top: 3.2, depth: 0.45, tieRods: false, capital: 'lozenge' }, parts));
    else b.mat('limestone-pale').box(w, 3.2, 0.5, { y: h, z: 0.4 });
    b.mat('wood-dark').box(w, 0.12, deep, { y: h + 3.1, z: deep / 2 });
    b.mat('roof-tile-old').roof('shed', w, deep, 1.1, { y: h + 3.2, z: deep / 2, overhang: 0.4 });
    if (b.lod < 2) b.mat(BANDED, BAND_TINT).box(w, 3.2, 0.3, { y: h, z: deep - 0.2 });
    if (b.detail) {
      b.sign('TÜRK VE İSLAM ESERLERİ MÜZESİ', 7.4, 0.62, { x: -9.4, y: 5.9, z: -0.78, background: '#23373a', color: '#e8d9ae' });
      for (const [x, color] of [[-4.2, '#7a2430'], [4.2, '#1f4a57']] as const) b.mat('fabric', color).box(1.1, 4.4, 0.05, { x, y: 1.9, z: -1.05 });
    }
  });
}

/** Rooms of the museum behind the court: arcades in two storeys under a row of small domes. */
function backRange(b: ModelBuilderApi, parts: Parts): void {
  const x0 = 0.4, x1 = 39.2, w = x1 - x0, top = 12.4;
  block(b, parts, { x0, x1, z0: 18.6, z1: 27.5, h: top, stone: BANDED, tint: BAND_TINT, rows: (l, k) => (k === 2 ? twoRows(7.2, 9.8)(l) : [{ kind: 'grille', w: 1.1, h: 1.7, y: 4.2, count: 8 }, { kind: 'grille', w: 1.1, h: 1.7, y: 8.6, count: 8 }]) });
  parts.at(b, { x: (x0 + x1) / 2, y: YARD, z: 15.9 }, () => {
    b.mat('plaza-stone').box(w, 0.25, 2.9, { y: 4.5, z: 1.4 });
    if (b.lod === 2) return;
    arcade(b, { bays: 8, bay: w / 8, columnH: 2.5, top: 4.5, depth: 0.55, tieRods: false }, parts);
    parts.at(b, { x: 0, y: 4.75, z: 0 }, () => arcade(b, { bays: 8, bay: w / 8, columnH: 2, top: 4, depth: 0.5, tieRods: false }, parts));
    b.mat('lead').roof('shed', w, 3, 0.6, { y: 8.75, z: 1.4, overhang: 0.3 });
  });
  for (let i = 0; i < 8; i++) parts.at(b, { x: x0 + (w / 8) * (i + 0.5), y: top + 0.2, z: 23.2 }, () => parts.add('cell', { x: 0, z: 0 }, (p) => littleDome(p, 1.95, { drum: 0.5 })));
}

/** The two courts at the north-east end. */
function northEast(b: ModelBuilderApi, parts: Parts): void {
  block(b, parts, { x0: -31.6, x1: 0.4, z0: -23.2, z1: 3, h: 12.6, stone: BANDED, tint: BAND_TINT, roof: 3.6, rows: twoRows(5.6, 9.4) });
  block(b, parts, { x0: -27.3, x1: 0.4, z0: 3, z1: 27.5, h: 13.4, stone: BANDED, tint: BAND_TINT, rows: twoRows(7, 10.4) });
  for (const x of [-21, -13.4, -5.8]) for (const z of [9.4, 20.6]) parts.at(b, { x, y: 13.6, z }, () => parts.add('room', { x: 0, z: 0 }, (p) => littleDome(p, 3.1, { drum: 0.9, alem: true })));
  // Cells round the smaller court: four wings.
  const wing = { h: 10.4, stone: BANDED, tint: BAND_TINT, rows: twoRows(4.4, 7.4) };
  block(b, parts, { ...wing, x0: -72, x1: -33.7, z0: -23, z1: -10.8 });
  block(b, parts, { ...wing, x0: -72, x1: -58.2, z0: -10.8, z1: 5.7 });
  block(b, parts, { ...wing, x0: -46.2, x1: -33.7, z0: -10.8, z1: 5.7 });
  block(b, parts, { ...wing, x0: -58.2, x1: -46.2, z0: 1.4, z1: 5.7 });
  const cell = (x: number, z: number): void => parts.at(b, { x, y: 10.6, z }, () => parts.add('cell', { x: 0, z: 0 }, (p) => littleDome(p, 1.95, { drum: 0.5 })));
  for (let i = 0; i < 7; i++) { cell(-68.6 + i * 5.3, -19.4); cell(-68.6 + i * 5.3, -14); }
  for (const x of [-68.6, -63, -42, -37]) for (const z of [-6.4, 0.6]) cell(x, z);
  if (b.lod < 2) for (const [x, z, y] of [[-26, -12, 14.4], [-8, -12, 14.4], [-26, -6, 14.4], [-1.6, 15, 13.4], [-26, 15, 13.4]] as const) chimney(b, x, y, z);
}

export default {
  build(b) {
    const parts = new Parts();
    // The masonry goes on below the square, because the ground falls towards the south-west.
    b.mat(ROUGH, '#b8ab93').box(17.9, 1.6, 50, { x: 48.1, y: -1.6, z: 2.4, skip: 'tb' });
    hall(b, parts);
    frontRange(b, parts);
    backRange(b, parts);
    northEast(b, parts);
    parts.flush(b);
    for (const x of [-20, 8, 31, 48]) b.light([x, 0.6, -29], { color: '#ffce93', intensity: 620, range: 26, when: 'night', direction: [0, 0.75, 0.65], angle: 0.85 });
    b.light([20, YARD + 3, 6], { color: '#ffd9a0', intensity: 220, range: 20, when: 'night' });
    b.anchor('photo.1', [30, 0, -44], Math.PI).anchor('lean.1', [6, 0, -24.4], 0).anchor('lean.2', [35, 0, -24.4], 0);
  },
} satisfies LandmarkBuilder;
