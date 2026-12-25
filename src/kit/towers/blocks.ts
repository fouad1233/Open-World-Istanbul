import type { ModelBuilderApi, Vec3 } from '@contracts';
import { FACADES, skin, type FacadeSpec, type Floor } from './facades.ts';
import { groundHall } from './lobby.ts';
import { lid } from './crowns.ts';
import { rectPlan, teePlan } from './plans.ts';
import { helipad, roofPlant } from './roof.ts';
import { belt, rear, Sheet, Shell } from './shell.ts';
import { collidePrism, tower, type TowerResult } from './tower.ts';

export interface HotelSpec {
  w?: number;
  d?: number;
  floors?: number;
  name?: string;
  /** Colour of the letters. */
  light?: string;
  /** Colour of walls and gables. */
  color?: string;
  balconies?: boolean;
}

/** Hotel slab: rows of equal rooms, blind stone gables, drive-in canopy with flags and light letters on the roof. */
export function hotelSlab(b: ModelBuilderApi, o: HotelSpec = {}): TowerResult {
  const { w = 58, d = 18, floors = 18, name = 'OTEL LODOS', light = '#ffcf7a', color = '#ddd3c0', balconies = true } = o;
  const rooms: FacadeSpec = balconies
    ? { ...FACADES.residence, pane: 1.8, belts: { h: 0.35, d: 0.2, mat: 'stucco-white', tint: color }, uprights: { every: 2, w: 0.3, d: 0.2, mat: 'stucco-white', tint: color }, balconies: { depth: 1.3, rhythm: [1, 0], rail: 'glass', mat: 'stucco-white', tint: color }, rooms: [2, 2] }
    : { ...FACADES.punched, uprights: { every: 1, w: 0.6, d: 0.2, mat: 'travertine', tint: color }, belts: { h: 1.1, d: 0.2, mat: 'travertine', tint: color } };
  const gable: FacadeSpec = { ...FACADES.blank, closed: { mat: 'travertine', tint: color } };
  const t = tower(b, { plan: rectPlan(w, d), floors, floorHeight: 3.3, facade: rooms, sides: { left: gable, right: gable }, crown: 'flat', mechanical: [], lobby: { h: 6.5, core: 0.4, wallTint: '#b98f5e', canopy: false, wall: 'wood-light' } });
  // Partitions between the balconies.
  if (balconies && b.lod === 0) {
    const n = Math.round(w / 1.8 / 2), places = Array.from({ length: n + 1 }, (_, i) => [-1, 1].map((side) => ({ x: (i / n - 0.5) * (w - 0.3), z: side * (d / 2 + 0.65) }))).flat();
    b.mat('stucco-white', color).instances(places, () => b.box(0.14, floors * 3.3, 1.25, { y: 6.5 }));
  }
  if (b.lod < 2) {
    b.at(0, 0, -d / 2, () => driveCanopy(b));
    b.mat('steel').box(w * 0.62, 0.25, 0.25, { y: t.roof + 1.8, z: 0.75 - d / 2 }).repeat(6, [w * 0.12, 0, 0], () => b.box(0.14, 1.9, 0.14, { x: -w * 0.3, y: t.roof, z: 0.8 - d / 2 }));
    b.at(0, t.roof + 2, -d / 2 + 0.9, () => b.mat('lamp', light).text(name, 3.4, { depth: 0.35 }));
  }
  return t;
}

/** Broad canopy on two rows of columns for cars and taxis, with lamps and three flagpoles; the wall is at z = 0. */
export function driveCanopy(b: ModelBuilderApi, o: { w?: number; d?: number; h?: number } = {}): void {
  const { w = 18, d = 9, h = 4.6 } = o;
  b.mat('metal-painted', '#c9b38a').box(w, 0.7, d, { y: h, z: -d / 2, bevel: 0.06 });
  b.mat('travertine', '#d8cdb8');
  for (const x of [-w * 0.38, w * 0.38]) b.box(0.8, h, 0.8, { x, z: -d + 1.1 }).collideBox(0.8, h, 0.8, { x, z: -d + 1.1 });
  if (!b.detail) return;
  b.mat('lamp', '#ffe3b0').repeat(5, [w / 5, 0, 0], () => b.repeat(3, [0, 0, -d / 3], () => b.cylinder(0.14, 0.03, { x: w / 10 - w / 2, y: h - 0.03, z: -d / 6, segments: 8 })));
  b.light([0, h - 0.4, -d / 2], { color: '#ffdca0', intensity: 260, range: 18, when: 'night' });
  for (let i = 0; i < 3; i++) b.at(w * 0.62 + i * 1.7, 0, -d + 1, () => {
    b.mat('steel').cylinder(0.05, 9, { segments: 6 }).mat('fabric', ['#c8202a', '#f1efe8', '#2d5a86'][i]).at({ x: -0.75, y: 7.6 }, () => b.card(1.5, 1, { wave: 0.12 }));
  });
}

export interface OfficeSpec {
  w?: number;
  d?: number;
  floors?: number;
  name?: string;
  /** Colour of the mosaic parapets. */
  color?: string;
  /** Names on the shops of the ground floor; an empty list leaves the plain hall. */
  shops?: readonly string[];
}

/** Office block of the 1970s: colonnade with shops, mosaic parapets, concrete ribs, blind stair tower and air conditioners below the windows. */
export function officeBlock70s(b: ModelBuilderApi, o: OfficeSpec = {}): TowerResult {
  const { w = 32, d = 16, floors = 9, name = 'YENİYOL İŞHANI', color = '#8fa3a0', shops = ['KIRTASİYE', 'LOKANTA', 'ECZANE', 'FOTOKOPİ', 'ÇİÇEKÇİ'] } = o, h = 4.2, fh = 3.3, roof = h + floors * fh;
  const facade: FacadeSpec = { ...FACADES.ribs, belts: { ...FACADES.ribs.belts, tint: color } }, gable: FacadeSpec = { ...FACADES.blank, closed: { mat: 'facade-mosaic', tint: color } };
  const t = tower(b, { plan: rectPlan(w, d), floors, floorHeight: fh, facade, sides: { left: gable, right: gable }, crown: 'flat', mechanical: [], lobby: { h, canopy: false, core: 0.6, wall: 'terrazzo', trim: '#8d8a80' } });
  const paints = ['#1f4d3a', '#8c1f1f', '#e8e4d8', '#1d3557', '#c98a1c'], each = w / Math.max(1, shops.length);
  shops.forEach((text, i) => b.sign(text, each - 1, 0.8, { x: w / 2 - (i + 0.5) * each, y: h - 0.95, z: -d / 2 - 0.22, background: paints[i % 5], color: i % 5 === 2 ? '#1c1c1c' : '#ffffff', glow: 0.9 }));
  b.at(w / 2 - 3, 0, d / 2 + 1.6, () => {
    b.mat('concrete', '#cbc6b8').box(5, roof + 4, 3.6, { skip: 'b' });
    b.mat('window').box(1.2, roof - 4, 0.1, { y: 4, z: 1.82 });
    b.collideBox(5, roof + 4, 3.6);
  });
  if (b.detail) {
    const places: Array<{ x: number; y: number; z: number }> = [];
    for (let i = 0; i < floors * 3; i++) places.push({ x: (Math.floor(b.random(0, w / 1.2)) + 0.5) * 1.2 - w / 2, y: h + Math.floor(b.random(0, floors)) * fh + 0.25, z: -d / 2 - 0.32 });
    b.instances(places, () => b.mat('metal-painted', '#d9dad5').box(0.85, 0.6, 0.34).mat('black').at({ x: 0.14, y: 0.3, z: -0.175, rx: -Math.PI / 2 }, () => b.cylinder(0.22, 0.01, { segments: 8 })));
  }
  if (b.lod < 2) b.at(0, roof + 1.35, -d / 2 - 0.02, () => b.mat('steel').box(name.length * 1.15, 0.1, 0.12, { z: 0.06 }).at(0, 0.09, 0.05, () => b.mat('metal-painted', '#a3261f').text(name, 1.5, { depth: 0.2 })));
  return t;
}

export interface HospitalSpec {
  w?: number;
  d?: number;
  floors?: number;
  name?: string;
  color?: string;
}

/** City hospital: broad treatment block with lit emergency entrance for ambulances, bed tower with ribbon windows, helipad and signs. */
export function hospitalBlock(b: ModelBuilderApi, o: HospitalSpec = {}): void {
  const { w = 84, d = 46, floors = 12, name = 'ŞEHİR HASTANESİ', color = '#e9eae6' } = o, hall = 5, fh = 4, low = hall + 3 * fh;
  const base = new Shell(() => rectPlan(w, d), 0), belts = { h: 1.7, d: 0.25, mat: 'metal-painted', tint: color };
  const bands: FacadeSpec = { ...FACADES.bands, belts, rooms: [1, 4], night: 0.38 };
  groundHall(b, base.plan, { h: hall, core: 0.72, wall: 'stucco-white', wallTint: '#eef0ec', canopy: true });
  skin(b, base, [0, 1, 2].map((i): Floor => ({ y0: hall + i * fh, y1: hall + (i + 1) * fh })), bands);
  const edge = new Sheet();
  for (const f of base.faces) {
    belt(edge, base, f, low, 1.2, 0.25, { inner: -0.3 });
    rear(edge, base, f, low, () => low + 1.2, -0.3);
  }
  b.mat('metal-painted', color);
  edge.draw(b);
  b.mat('roof-felt');
  lid(b, base, low);
  collidePrism(b, base, hall, low);

  b.at(0, low, d * 0.08, () => {
    const t = new Shell(() => teePlan(w * 0.72, d * 0.72, 15), 0), roof = floors * 3.6;
    skin(b, t, Array.from({ length: floors }, (_, i): Floor => ({ y0: i * 3.6, y1: (i + 1) * 3.6 })), { ...bands, belts: { ...belts, h: 1.45 } });
    b.mat('roof-felt');
    lid(b, t, roof);
    const rim = new Sheet();
    for (const f of t.faces) {
      belt(rim, t, f, roof, 1.3, 0.25, { inner: -0.3 });
      rear(rim, t, f, roof, () => roof + 1.3, -0.3);
    }
    b.mat('metal-painted', color);
    rim.draw(b);
    collidePrism(b, t, 0, roof);
    b.at(0, roof, d * 0.14, () => helipad(b, { r: Math.min(10, w * 0.12) }));
    roofPlant(b, rectPlan(w * 0.5, 13).map(([x, z]) => [x, z - d * 0.36 + 7.5]), roof);
    if (b.lod === 2) return;
    // An H, not a red cross or crescent: those emblems are protected.
    b.sign('H', 3.4, 3.4, { x: w * 0.3, y: roof - 4.6, z: -d * 0.36 - 0.3, background: '#1f5fae', color: '#ffffff', glow: 1 });
    b.at(-w * 0.04, roof + 1.5, -d * 0.36, () => b.mat('lamp', '#4f9fe0').text(name, 2.6, { depth: 0.3 }));
  });

  // Emergency entrance at the +X end of the front.
  if (b.lod === 2) return;
  b.at(w / 2 - 12, 0, -d / 2, () => {
    b.mat('metal-painted', '#c02620').box(15, 0.9, 8, { y: 4, z: -4 });
    for (const x of [-6.4, 6.4]) b.mat('steel').cylinder(0.22, 4, { x, z: -7.2, segments: 10 }).collideCylinder(0.22, 4, { x, z: -7.2 });
    b.sign('ACİL', 5, 0.8, { y: 4.05, z: -8.02, background: '#c02620', color: '#ffffff', glow: 1 });
    b.mat('line-yellow').repeat(4, [3.4, 0, 0], () => b.box(0.14, 0.012, 7, { x: -5.1, z: -4 }));
    b.light([0, 3.6, -4], { color: '#f2f7ff', intensity: 260, range: 16, when: 'night' }).anchor('door.emergency', [0, 0, -2]).anchor('park.ambulance', [2, 0, -5], 0);
  });
}

/** Skyline of plain neighbours for the far ends of a business district: one closed prism per block. `at` = x, z, width, depth, height. */
export function backdropBlocks(b: ModelBuilderApi, at: ReadonlyArray<readonly [x: number, z: number, w: number, d: number, h: number]>, facade: FacadeSpec = FACADES.unitised): void {
  for (const [x, z, w, d, h] of at) b.at(x, 0, z, () => {
    const n = Math.max(1, Math.round(h / 3.9)), s = new Shell(() => rectPlan(w, d), 0);
    skin(b, s, Array.from({ length: n }, (_, i): Floor => ({ y0: (i * h) / n, y1: ((i + 1) * h) / n })), facade);
    b.mat('roof-felt').polygon(s.ring(h).map(([px, pz]): Vec3 => [px, h, pz]));
    b.collideBox(w, h, d);
  });
}
