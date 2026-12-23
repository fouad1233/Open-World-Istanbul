import type { ModelBuilderApi } from '@contracts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { classicColumn, ORDERS, orderPilaster } from './columns.ts';
import { atticWall, entablature, pediment, scrollConsole } from './entablature.ts';
import { palaceBlock, storeyFeet, type PalaceStorey } from './front.ts';
import { templePortico } from './portico.ts';
import { sunburst } from './relief.ts';
import { grandStairs } from './stairs.ts';
import { lay, MASONRY, type Masonry } from './stone.ts';

/** Main door of a public building. */
export interface PalaceDoorOptions {
  w?: number;
  h?: number;
  /** `portal` with half columns and a gable, `plain` with a cornice on consoles. */
  style?: 'portal' | 'plain';
  stone?: Masonry;
}

/** Main door of a bank, museum or embassy: glazed iron leaves, half columns and gable; back on z = 0, sill at y = 0. */
export function palaceDoor(b: ModelBuilderApi, o: PalaceDoorOptions = {}): void {
  const w = o.w ?? 2.4, h = o.h ?? 4, s = o.stone ?? MASONRY.karakoy;
  if (b.lod === 2) return;
  lay(b, s.trim);
  b.door(w, h, { style: 'iron', leaves: 2, fanlight: h * 0.24, leaf: 'wood-dark', surround: 0.24, trim: s.trim.mat, z: -0.12 });
  if (!b.detail) return;
  if (o.style === 'plain') {
    for (const x of [1, -1]) b.at(x * (w / 2 + 0.3), h - 0.35, 0, () => scrollConsole(b, { h: 0.6, out: 0.5, stone: s.trim }));
    return void b.at(0, h + 0.25, 0, () => entablature(b, { w: w + 1.1, h: 0.4, out: 0.6, kind: 'course', stone: s.trim }));
  }
  const x = w / 2 + 0.62, r = (h + 0.35) / ORDERS.ionic.height / 2;
  for (const k of [1, -1]) b.at(k * x, 0, -0.02, () => classicColumn(b, { h: h + 0.35, r, order: 'ionic', engaged: true, shaft: s.shaft, trim: s.trim }));
  b.at(0, h + 0.35, 0, () => {
    const half = x + r * 1.4;
    lay(b, s.trim).box(half * 2, 0.75, r * 1.6, { z: -r * 0.8, skip: 'k' });
    entablature(b, { plan: [[half, 0], [half, -r * 1.6], [-half, -r * 1.6], [-half, 0]], closed: false, h: 0.75, stone: s.trim });
    b.at(0, 0.75, -r * 1.6, () => pediment(b, { w: half * 2 + 0.5, depth: r * 1.6, stone: s.trim, wall: s.trim }));
  });
}

/** Iron and glass canopy over a hotel or theatre door, hung from the wall on rods; back on z = 0, lower edge at y = 0. */
export function glassCanopy(b: ModelBuilderApi, o: { w?: number; d?: number } = {}): void {
  const w = o.w ?? 6, d = o.d ?? 2.6, n = Math.round(w / 0.75), y = 0.5;
  if (b.lod === 2) return;
  b.mat('glass', '#cfdcd8').quad([w / 2, y, 0], [-w / 2, y, 0], [-w / 2, 0.05, -d], [w / 2, 0.05, -d]).quad([w / 2, 0.05, -d], [-w / 2, 0.05, -d], [-w / 2, y, 0], [w / 2, y, 0]);
  b.mat('iron-black', '#22332c').box(w, 0.2, 0.06, { y: -0.08, z: -d });
  for (const x of [1, -1]) b.tube([[(x * w) / 2, 0.02, -d], [(x * w) / 2, y, 0]], 0.04, { segments: 4 });
  if (!b.detail) return;
  for (let i = 0; i <= n; i++) b.tube([[(i / n - 0.5) * w, 0.04, -d], [(i / n - 0.5) * w, y, 0]], 0.018, { segments: 3 });
  for (const x of [w * 0.33, -w * 0.33]) b.tube([[x, 0.05, -d], [x, 2.3, 0]], 0.02, { segments: 4 });
  b.mat('gold').along([[w / 2, -0.12, -d], [-w / 2, -0.12, -d]], 0.3, () => b.cone(0.05, 0.14, { segments: 4 }), { ends: true });
  b.light([0, -0.2, -d / 2], { color: '#ffd9a0', intensity: 130, range: 10, when: 'night' });
}

/** Building of the business quarter. */
export interface BankHouseOptions {
  w?: number;
  d?: number;
  /** Storeys between the ground floor and the attic. */
  floors?: number;
  bays?: number;
  /** Order that runs through the middle storeys. */
  giant?: 'column' | 'pilaster' | 'none';
  /** Raised middle with a sun in relief. */
  crest?: boolean;
  stone?: Masonry;
}

/** Monumental bank of Bankalar Caddesi: rusticated arches at the street, giant order through the storeys above, attic and balustrade. Centred, front at z = -d / 2. */
export function bankHouse(b: ModelBuilderApi, o: BankHouseOptions = {}, shared?: Parts): void {
  const w = o.w ?? 34, d = o.d ?? 24, n = o.floors ?? 3, bays = o.bays ?? Math.round(w / 4.2) | 1, stone = o.stone ?? MASONRY.karakoy, giant = o.giant ?? 'column', bay = w / bays;
  const kinds = ['pediment', 'hood', 'plain', 'arched'] as const;
  const storeys: PalaceStorey[] = [
    { h: 6.2, sill: 0.9, course: 0.8, rustic: true, window: { kind: 'arched', w: 2, h: 3.8 } },
    ...Array.from({ length: n }, (_, i): PalaceStorey => ({ h: 4.5, sill: 1, course: i === n - 1 ? 1.5 : 0, grand: i === n - 1, window: { kind: kinds[Math.min(i, 2)]!, w: 1.5, h: i === n - 1 ? 1.9 : 2.6, balcony: i === 0 } })),
    { h: 3.2, sill: 0.7, course: 0.6, window: { kind: 'plain', w: 1.3, h: 1.6 } },
  ];
  const feet = storeyFeet(storeys), mid = Math.floor(bays / 2), high = feet[n + 1]! - feet[1]! - 1.5;
  withParts(b, shared, (parts) => {
    palaceBlock(b, { w, d, storeys, stone, front: { bays, window: (k, i, q) => (k === 0 && i === mid ? null : q) }, crown: 'balustrade', crownHeight: 1.1, urns: 2, roofHeight: 2.4 }, parts);
    parts.at(b, { x: 0, z: -d / 2 }, () => {
      b.at(0, 0, -0.08, () => palaceDoor(b, { w: 2.2, h: 3.7, stone }));
      if (giant !== 'none' && b.lod < 2) for (let i = 1; i < bays; i++) {
        const x = w / 2 - i * bay, r = high / 20;
        parts.add(`giant${giant}${high.toFixed(2)}${stone.shaft.tint}`, { x, y: feet[1]!, z: 0 }, () => (giant === 'column' ? classicColumn(b, { h: high, r, order: 'corinthian', engaged: true, shaft: stone.trim, trim: stone.trim }) : orderPilaster(b, { h: high, w: r * 1.9, order: 'corinthian', stone: stone.trim })));
      }
      if (o.crest !== false && b.lod < 2) b.at(0, feet[n + 2]!, 0.1, () => {
        const cw = bay * 1.7;
        lay(b, stone.wall).box(cw, 2.6, 0.8, { z: 0.3, skip: 'b' });
        b.at(0, 2.6, -0.1, () => pediment(b, { w: cw + 0.3, kind: 'segment', depth: 0.8, stone: stone.trim, wall: stone.wall }));
        b.at(0, 1.4, -0.1, () => sunburst(b, { r: 0.75, sprays: true, stone: stone.trim }));
      });
      for (const x of [1, -1]) b.light([x * w * 0.3, 0.6, -3], { color: '#ffd9a3', intensity: 420, range: 24, when: 'night', direction: [0, 0.95, 0.35], angle: 0.9 });
    });
    b.anchor('door.main', [0, 0, -d / 2 - 1]);
  });
}

/** Embassy palace of Pera: three storeys of coloured plaster and white stone, columned porch with terrace, gable over the middle, low tiled roof. Centred, front at z = -d / 2. */
export function embassy(b: ModelBuilderApi, o: { w?: number; d?: number; stone?: Masonry } = {}, shared?: Parts): void {
  const w = o.w ?? 42, d = o.d ?? 24, stone = o.stone ?? MASONRY.embassy, bays = Math.round(w / 4) | 1, bay = w / bays;
  const storeys: PalaceStorey[] = [
    { h: 5, sill: 1, course: 0.6, rustic: true, window: { kind: 'arched', w: 1.5, h: 2.8 } },
    { h: 5.8, sill: 1, course: 0.5, window: { kind: 'pediment', w: 1.5, h: 2.9, apron: 0.7 } },
    { h: 4.8, sill: 0.9, course: 1.2, grand: true, window: { kind: 'hood', w: 1.4, h: 2.1 } }];
  const feet = storeyFeet(storeys);
  withParts(b, shared, (parts) => {
    palaceBlock(b, { w, d, storeys, stone, front: { bays, window: (k, i, q) => (k === 0 && i === (bays - 1) / 2 ? null : q) }, crown: 'plain', roofMaterial: 'roof-tile-marseille', roofHeight: 3.4 }, parts);
    parts.at(b, { x: 0, z: -d / 2 }, () => {
      const k = 3;
      b.at(0, 0.3, 0, () => palaceDoor(b, { w: 2, h: 3.2, style: 'plain', stone }));
      parts.at(b, { x: 0, z: -3.4 }, () => { templePortico(b, { w: bay * k, d: 3.4, columns: 4, h: 3.75, floor: 0.3, entablature: 0.75, order: 'ionic', gable: 'terrace', coupled: true, stone }, parts); grandStairs(b, { w: bay * k, h: 0.3, open: true, stone: stone.trim }); });
      if (b.lod < 2) for (const x of [1.5, 0.5, -0.5, -1.5]) parts.add('embassy-giant', { x: x * bay, y: feet[1]!, z: 0 }, () => orderPilaster(b, { h: feet[3]! - feet[1]! - 1.2, w: 0.75, order: 'corinthian', stone: stone.trim }));
      b.at(0, feet[3]!, -0.15, () => pediment(b, { w: bay * k + 1.6, depth: 4, relief: true, stone: stone.trim, wall: stone.wall }));
      b.anchor('door.main', [0, 0, -5]);
    });
  });
}

/** Grand hotel of the 1890s (Pera Palace type): projecting middle and corners, balconies, iron and glass canopy, closed attic. Centred, front at z = -d / 2. */
export function grandHotel(b: ModelBuilderApi, o: { w?: number; d?: number; floors?: number; stone?: Masonry } = {}, shared?: Parts): void {
  const w = o.w ?? 46, d = o.d ?? 26, n = o.floors ?? 4, stone = o.stone ?? HOTEL, out = 1.3, cw = w * 0.2;
  const make = (kind: 'pediment' | 'hood', balcony: boolean): PalaceStorey[] => [
    { h: 5.2, sill: 0.9, course: 0.7, rustic: true, window: { kind: 'arched', w: 1.7, h: 3.2 } },
    ...Array.from({ length: n }, (_, i): PalaceStorey => ({ h: 4, sill: 0.8, course: i === n - 1 ? 1.1 : 0.35, grand: i === n - 1, window: { kind: i === n - 1 ? 'arched' : i === 0 ? kind : 'plain', w: 1.35, h: i === n - 1 ? 2 : 2.3, balcony: balcony && i < n - 1 } })),
    { h: 3, sill: 0.6, course: 0.5, window: { kind: 'plain', w: 1.2, h: 1.5 } }];
  withParts(b, shared, (parts) => {
    const top = storeyFeet(make('hood', false))[n + 2]!;
    palaceBlock(b, { w, d, storeys: make('hood', false), stone, front: { bays: Math.round(w / 3.3) }, crown: 'balustrade', crownHeight: 1, urns: 0, roofHeight: 3 }, parts);
    for (const x of [w / 2 - cw / 2 + 0.4, 0, -w / 2 + cw / 2 - 0.4]) parts.at(b, { x, z: -d / 2 + 2 - out }, () => {
      const middle = x === 0;
      palaceBlock(b, { w: cw, d: 4, storeys: make('pediment', true), stone, front: { bays: 3, window: (k, i, q) => (middle && k === 0 && i === 1 ? null : q) }, left: { bays: 1, window: () => null }, right: { bays: 1, window: () => null }, back: false, crown: 'plain', roof: 'none' }, parts);
      parts.at(b, { x: 0, y: top, z: -2 }, () => { atticWall(b, { w: cw, h: 2, d: 4, bays: 3, stone: stone.trim, wall: stone.wall }); b.mat('lead').roof('hip', cw, 4, 2.2, { y: 2, z: 2, overhang: 0.15 }); if (middle) b.at(0, 1.98, -0.05, () => pediment(b, { w: cw * 0.6, kind: 'segment', depth: 0.6, stone: stone.trim, wall: stone.wall })); });
      if (middle) { b.at(0, 0, -2, () => palaceDoor(b, { w: 2.4, h: 3.2, style: 'plain', stone })); b.at(0, 4.2, -2.05, () => glassCanopy(b, { w: cw * 0.8 })); }
    });
    b.anchor('door.main', [0, 0, -d / 2 - out - 1]);
  });
}
const HOTEL: Masonry = { ...MASONRY.embassy, wall: { mat: 'plaster', tint: '#d9dcc4' }, joinery: '#4d5b46' };

/** Museum in the neoclassical manner of the Archaeological Museums: long pilastered front with two temple porticoes over wide stairs. Centred, front at z = -d / 2. */
export function museum(b: ModelBuilderApi, o: { w?: number; d?: number; porticoes?: number; stone?: Masonry } = {}, shared?: Parts): void {
  const w = o.w ?? 82, d = o.d ?? 18, n = o.porticoes ?? 2, stone = o.stone ?? MUSEUM, bays = Math.round(w / 4.1);
  const storeys: PalaceStorey[] = [{ h: 1.7, window: null, course: 0.35, rustic: true }, { h: 6.2, sill: 1.1, course: 0.6, between: 'pilaster', order: 'doric', window: { kind: 'hood', w: 1.9, h: 3.4 } }, { h: 5.6, sill: 0.9, course: 1.3, grand: true, between: 'pilaster', order: 'corinthian', window: { kind: 'plain', w: 1.9, h: 2.7 } }];
  const top = storeyFeet(storeys)[3]!, pw = 11.5;
  withParts(b, shared, (parts) => {
    palaceBlock(b, { w, d, storeys, stone, front: { bays }, crown: 'plain', roofMaterial: 'roof-tile-marseille', roofHeight: 2.6 }, parts);
    for (let i = 0; i < n; i++) parts.at(b, { x: ((n - 1) / 2 - i) * (w / n), z: -d / 2 - 4.2 }, () => {
      // Tall porch over both storeys: four columns, frieze, gable with a sun in relief.
      templePortico(b, { w: pw - 1.6, d: 4.2, columns: 4, h: top - 1.7 - 1.35, floor: 1.7, entablature: 1.5, order: 'corinthian', gable: 'temple', stone }, parts);
      grandStairs(b, { w: pw - 2, h: 1.7, stone: stone.trim });
      parts.at(b, { x: 0, y: 1.7, z: 4.2 }, () => palaceDoor(b, { w: 2.2, h: 4.2, stone }));
      b.anchor('door.main', [0, 0, -6]);
    });
  });
}
const MUSEUM: Masonry = { ...MASONRY.karakoy, wall: { mat: 'plaster', tint: '#dccba9' }, trim: { mat: 'limestone-smooth', tint: '#e9dfc9' }, shaft: { mat: 'limestone-smooth', tint: '#e9dfc9' } };
