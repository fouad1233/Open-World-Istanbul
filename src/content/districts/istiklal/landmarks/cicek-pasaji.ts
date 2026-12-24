import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import {
  balconyOn, dice, flowerPot, glassArcadeRoof, medallion, onSite, pilaster, row, shade, shopfront, stringCourse, wallsOn, type Opening, type Site, type WindowOptions,
} from '@kit/houses/index.ts';
import { attic, palazzo } from './parts/palazzo.ts';

const CREAM = '#dfd0b0', STONE = '#efe6d1', IRON = '#23382f', ROOF = 12.6;

/** Street front (25 m, not quite square to the plot) and, behind it, the two blocks on both sides of the arcade. */
const FRONT: Vec2[] = [[10.88, -23.95], [-14.02, -21.59], [-13.17, -12.63], [11.73, -14.99]];
/** East and north block: side arm, rotunda, arcade, then the outer walls. */
const EAST: Vec2[] = [[15.3, 11.8], [2.6, 11.8], [0, 14.4], [-5, 14.4], [-7.6, 11.8], [-7.6, 6.4], [-5, 3.8], [-5, -13.4], [-13.2, -12.7], [-14.11, 21.32], [16.51, 21.32]];
/** West block between arcade, side arm and the fish market. */
const WEST: Vec2[] = [[1, -14], [1, 3.8], [3, 6.4], [14.6, 6.4], [12, -14.9]];
const NAMES = ['KEYİF MEYHANESİ', 'ASMALI KÖŞE', 'KADEH', 'GECE MAVİSİ', 'SEFA MEYHANE', 'ESKİ PLAK', 'MEZE & MUHABBET', 'YAKAMOZ', 'DEMLİK', 'SON KUŞLAR'];

const court: WindowOptions = { w: 1.05, h: 2.1, shape: 'round', bars: 'cross', trim: 'board', trimColor: STONE, frame: '#f4efe2' };

/**
 * Çiçek Pasajı, the Cité de Péra of 1876 (architect Kleanthis Zannos): three storeys of flats over an L-shaped glass-roofed arcade.
 * Origin: middle of the map footprint. -Z looks to İstiklal, +X to the fish market (Sahne Sokak), where the side arm comes out.
 * Plan from the map outline and its rotunda; heights from the number of storeys and photographs.
 */
export default {
  build(b) {
    onSite(b, (s) => {
      const rich: WindowOptions = { w: 1.2, h: 2.5, shape: 'round', bars: 'cross', trim: 'keystone', trimColor: STONE, frame: '#5a3c2a' };
      palazzo(s, {
        plan: FRONT, fronts: [0], axes: 7, seed: 1876, color: CREAM, stone: STONE,
        storeys: [
          { h: 6.9, shops: ['ŞEKERCİ LEYLAK', '', 'İNCİ KÖŞE', 'PLAKÇI NEDİM'], span: 2, rustic: true, mezzanine: { window: { w: 1.2, h: 1.5, trim: 'board', trimColor: STONE, bars: 'casement' }, sill: 4.5 } },
          { h: 4, window: rich, sill: 0.45, balcony: 'each' },
          { h: 3.8, window: { ...rich, h: 2.3, shape: 'segmental', trim: 'pediment' }, sill: 0.6, balcony: [0, 3, 6], garlands: true },
          { h: 3.4, window: { ...rich, h: 2, shape: 'rect', trim: 'hood' }, sill: 0.65 },
        ],
        order: { from: 1, to: 4, fluted: true }, gate: { axis: 3, w: 2.9, h: 5.9 }, cornice: { h: 0.95, out: 0.85 }, mansard: 2.6,
        crown: () => {
          attic(b, { w: 5.2, h: 4.4, color: CREAM, stone: STONE, text: 'CITE DE PERA', size: 0.42 });
          if (b.lod === 2) return;
          b.at({ y: 2.9, z: -0.12, rx: -Math.PI / 2 }, () => b.mat('limestone-pale', STONE).cylinder(0.78, 0.14).mat('marble', '#f6f2e6').cylinder(0.64, 0.2));
          b.mat('iron-black').box(0.06, 0.5, 0.03, { y: 2.88, z: -0.35 }).at({ y: 2.9, z: -0.36, rz: 1.1 }, () => b.box(0.06, 0.36, 0.03));
        },
      });
      // The name over the arch, between two garlands.
      b.at({ x: -1.57, z: -22.77, ry: 0.0944 }, () => {
        b.sign('ÇİÇEK PASAJI', 3.3, 0.62, { y: 6.02, z: -0.3, background: '#1f3a2e', color: '#f1d58a', font: 'serif', glow: 1 });
        if (b.lod < 2) b.mat('iron-black', '#3a3226').box(3.5, 0.8, 0.1, { y: 5.93, z: -0.22 });
        if (b.detail) for (const q of [1, -1]) b.at(q * 1.75, 3.2, -0.25, () => { b.mat('iron-black').tube([[0, 0.5, 0.2], [0, 0.6, -0.3], [0, 0.25, -0.42]], 0.025); b.mat('lamp').sphere(0.17, { y: 0, z: -0.42, segments: 10 }); });
      });
      wing(s, EAST, 7, [10], [8, 9], 4);
      wing(s, WEST, 3, [3], [], 0);
      sidePortal(s);
      roof(b);
      if (b.detail) tables(b);
    });
    b.mat('marble', '#d9d2c2');
    if (b.lod < 2) {
      b.box(6, 0.05, 19, { x: -2, z: -4.6, skip: 'b' }).box(12.5, 0.05, 5.4, { x: 9, z: 9.1, skip: 'b' }).cylinder(5.65, 0.05, { x: -2.3, z: 9.1, segments: 8, flat: true });
    }
    if (b.detail) {
      b.mat('marble-red');
      for (let i = 0; i < 11; i++) b.box(0.6, 0.02, 0.6, { x: -2, y: 0.05, z: -13 + i * 1.6, ry: Math.PI / 4, skip: 'b' });
      b.cylinder(1.6, 0.02, { x: -2.3, y: 0.05, z: 9.1, segments: 8 }).mat('marble', '#4a4642').cylinder(1.1, 0.03, { x: -2.3, y: 0.05, z: 9.1, segments: 8 });
    }
    for (const [x, z] of [[-2, -10], [-2, -4], [-2, 2], [-2.3, 9], [6, 9], [12, 9]] as const) b.light([x, 5.2, z], { color: '#ffcf8c', intensity: 110, range: 13 });
    b.anchor('stage.1', [-2.3, 0, 10.2], 0).anchor('photo.1', [-2, 0, -11], Math.PI).anchor('photo.2', [-1, 0, -36], Math.PI).anchor('door.main', [-1.5, 0, -24.5], Math.PI);
  },
} satisfies LandmarkBuilder;

/** One block: the first `inner` walls look into the arcade, `street` walls carry shops, `plain` ones a few windows. */
function wing(s: Site, plan: readonly Vec2[], inner: number, street: readonly number[], plain: readonly number[], names: number): void {
  const { b } = s, rng = dice(b, 40 + inner);
  const axes = (length: number): number => Math.max(1, Math.round(length / 3.9));
  const levels = [4.2, 3.6, 3.3, 3.1];
  let y = 0;
  levels.forEach((h, k) => {
    b.at({ y }, () => wallsOn(s, plan, { h, mat: 'plaster', color: k ? CREAM : STONE }, rng, (e, i): Opening[] => {
      const n = axes(e.length);
      const x = (a: number): number => e.length / 2 - ((a + 0.5) * e.length) / n;
      if (i < inner || street.includes(i)) return Array.from({ length: n }, (_, a) => (k === 0
        ? { x: x(a), y: 0.02, hole: { w: Math.min(2.9, e.length / n - 0.6), h: 3.3 } }
        : { x: x(a), y: 0.65, window: k === 1 ? court : { ...court, h: 1.9, shape: 'segmental' } }));
      return plain.includes(i) && k ? row(Math.round(e.length / 4), e.length, 0.8, { w: 1, h: 1.7, trim: 'sill', bars: 'cross' }) : [];
    }));
    y += h;
  });
  let shop = names;
  plan.forEach((p, i) => {
    const q = plan[(i + 1) % plan.length]!, [dx, dz] = [q[0] - p[0], q[1] - p[1]], length = Math.hypot(dx, dz), n = axes(length);
    const open = i < inner || street.includes(i);
    b.at({ x: (p[0] + q[0]) / 2, z: (p[1] + q[1]) / 2, ry: Math.atan2(dz, -dx) }, () => {
      b.collideBox(length, 14, 0.8, { z: 0.4 });
      if (!open || b.lod === 2) return;
      for (let a = 0; a < n; a++) {
        const x = length / 2 - ((a + 0.5) * length) / n, w = Math.min(2.9, length / n - 0.6);
        b.at(x, 0, 0, () => shopfront(b, { w, h: 3.3, sign: NAMES[shop++ % NAMES.length], style: 'timber', color: ['#5b2420', '#24402f', '#4b2f22'][a % 3], seed: 70 + shop, awning: i < inner && length > 8 && a % 2 ? '#9c2a26' : undefined }));
        if (i < inner) balconyOn(s, { x, y: 4.2 + 0.4 }, { w: 1.7, depth: 0.55, railing: 'bars', railColor: IRON, slabColor: STONE });
        if (b.detail && i < inner) for (const t of [-0.45, 0.45]) s.part('pot', a % 3, { x: x + t, y: 4.85, z: -0.35 }, (c) => flowerPot(c, { s: 0.9, flower: ['#c8322e', '#e08ab0', '#f0c040'][a % 3]! }));
      }
      for (let a = 0; a <= n; a++) b.at(Math.max(-length / 2 + 0.2, Math.min(length / 2 - 0.2, length / 2 - (a * length) / n)), 0, 0, () => pilaster(b, { h: ROOF - 0.5, w: 0.34, out: 0.13, color: STONE }));
      for (const h of [3.95, 7.6, 10.95]) b.at(0, h, 0, () => stringCourse(b, { w: length, h: 0.26, out: 0.2, color: STONE }));
    });
  });
  b.mat('roof-felt').extrude(plan, 0.12, { y: y - 0.02 });
}

/** Arch of the side arm towards the fish market. */
function sidePortal(s: Site): void {
  const { b } = s;
  b.at({ x: 14.95, z: 9.1, ry: -Math.PI / 2 + 0.124 }, () => {
    wallsOn(s, [[2.75, 0], [-2.75, 0]], { h: 14.2, mat: 'plaster', color: CREAM }, dice(b, 3), () => [
      { x: 0, y: 0, hole: { w: 3.6, h: 5.4, shape: 'round' } }, { x: 0, y: 7.6, window: { ...court, w: 2.4, h: 3, bars: 'grid' } }], false);
    if (b.lod === 2) return;
    b.at(0, 5.7, -0.1, () => medallion(b, { r: 0.4, color: STONE }));
    b.sign('ÇİÇEK PASAJI', 2.6, 0.5, { y: 6.4, z: -0.08, background: '#1f3a2e', color: '#f1d58a', font: 'serif', glow: 1 });
    b.at(0, 13.9, 0, () => stringCourse(b, { w: 5.5, h: 0.4, out: 0.3, color: STONE }));
  });
}

/** Glass on iron arches over both arms, a glass dome with a lantern over the rotunda. */
function roof(b: ModelBuilderApi): void {
  b.at(-2, ROOF, -4.9, () => glassArcadeRoof(b, { w: 6, length: 18, color: IRON }));
  b.at({ x: 8.9, y: ROOF, z: 9.1, ry: Math.PI / 2 }, () => glassArcadeRoof(b, { w: 5.4, length: 12, color: IRON }));
  b.at(-2.3, ROOF + 0.4, 9.1, () => {
    const r = 5.9, rise = 3.2;
    b.mat(b.lod === 2 ? 'window' : 'glass', b.lod === 2 ? '#5f7a80' : undefined).at({ ry: Math.PI / 8 }, () => b.dome(r, { rise, segments: 8, flat: true }));
    if (b.lod === 2) return;
    b.mat('iron-black', IRON);
    b.ring(8, 0, () => b.tube(Array.from({ length: 6 }, (_, i): [number, number, number] => { const a = (i * Math.PI) / 11; return [0, rise * Math.sin(a) + 0.03, -r * Math.cos(a)]; }), 0.05, { segments: 4 }), { start: Math.PI / 8 });
    b.cylinder(r + 0.15, 0.18, { y: -0.12, segments: 8, flat: true, caps: false }).cylinder(0.75, 0.9, { y: rise * 0.93, segments: 8, flat: true });
    b.mat('lead', shade('#6d7680', 1)).cone(0.95, 0.9, { y: rise * 0.93 + 0.9, segments: 8 });
  });
}

/** Tables with white cloths along the walls, chairs, glasses; lamps and strings of bulbs above them. */
function tables(b: ModelBuilderApi): void {
  const spots: Array<{ x: number; z: number; ry: number }> = [];
  for (let z = -12.2; z < 3; z += 2.5) spots.push({ x: -3.95, z, ry: 0 }, { x: -0.05, z, ry: 0 });
  for (let x = 4.4; x < 13; x += 2.5) spots.push({ x, z: 7.35, ry: Math.PI / 2 }, { x, z: 10.85, ry: Math.PI / 2 });
  for (const a of [2.4, 3.9, 5.5]) spots.push({ x: -2.3 + 3.7 * Math.sin(a), z: 9.1 + 3.7 * Math.cos(a), ry: a });
  b.instances(spots, (c) => {
    c.mat('fabric', '#f3efe6').box(0.86, 0.3, 0.86, { y: 0.46, bevel: 0.02 }).mat('wood-dark', '#4b2f22').box(0.1, 0.46, 0.1).box(0.6, 0.05, 0.6);
    c.mat('glass').cylinder(0.035, 0.13, { x: 0.2, y: 0.76, z: 0.15, segments: 6 }).cylinder(0.035, 0.13, { x: -0.2, y: 0.76, z: -0.15, segments: 6 }).cylinder(0.04, 0.28, { x: 0.05, y: 0.76, segments: 6 });
    c.mat('marble', '#f7f4ec');
    for (const [x, z] of [[0.24, -0.1], [-0.24, 0.1], [0, 0.28], [0, -0.28]] as const) c.cylinder(0.1, 0.025, { x, y: 0.76, z, segments: 6, top: 0.13 });
    c.mat('wood-dark', '#5a3826');
    for (const q of [1, -1]) c.at({ z: q * 0.78, ry: q > 0 ? 0 : Math.PI }, () => {
      c.box(0.42, 0.05, 0.42, { y: 0.43 }).box(0.42, 0.1, 0.04, { y: 0.82, z: 0.19 }).box(0.3, 0.05, 0.03, { y: 0.62, z: 0.19 });
      for (const [x, z] of [[0.18, 0.19], [-0.18, 0.19]] as const) c.box(0.04, 0.92, 0.04, { x, z });
      for (const [x, z] of [[0.18, -0.18], [-0.18, -0.18]] as const) c.box(0.04, 0.43, 0.04, { x, z });
    });
  });
  spots.forEach((p, i) => {
    const [c, z] = [Math.cos(p.ry), Math.sin(p.ry)];
    b.anchor(`sit.${i * 2 + 1}`, [p.x + z * 0.75, 0.47, p.z + c * 0.75], p.ry).anchor(`sit.${i * 2 + 2}`, [p.x - z * 0.75, 0.47, p.z - c * 0.75], p.ry + Math.PI);
  });
  for (let z = -11; z < 1; z += 3.6) {
    b.mat('iron-black').box(0.02, 6.6, 0.02, { x: -2, y: 7.2, z }).mat('lamp').sphere(0.24, { x: -2, y: 6.75, z, segments: 12 });
    b.mat('iron-black').cable([-5, 6.6, z + 1.8], [1, 6.6, z + 1.8], 0.45, 0.015).mat('lamp');
    for (let i = 1; i < 8; i++) { const t = i / 8; b.sphere(0.06, { x: -5 + 6 * t, y: 6.5 - 1.8 * t * (1 - t), z: z + 1.8, segments: 6 }); }
  }
}
