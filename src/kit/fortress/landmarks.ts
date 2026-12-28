import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { turkishFlag } from '../props/street/flags.ts';
import { polygonOutline } from '../ottoman/shapes.ts';
import { drawWall, type WallOpening } from './masonry.ts';
import { PlanLine } from './plan-line.ts';
import { masonry } from './styles.ts';

const outline3 = (o: readonly Vec2[], y = 0): Vec3[] => o.map(([x, z]) => [x, y, z]);

/** Round tower with a gallery and a pointed roof. */
export interface GenoeseTowerOptions {
  /** Tip of the roof without the finial. Default 62.6 m. */
  h?: number;
  /** Radius at the foot. Default 8.22 m. */
  r?: number;
  /** Arched windows of the storey below the gallery. Default 14. */
  arches?: number;
  /** Stairs and doorway at the front. Default true. */
  entrance?: boolean;
  lights?: boolean;
}

/** Tower of the Galata type: grey rubble shaft, arched storey, gallery with iron railing at 51.65 m, drum of windows, conical lead roof and gilded finial. */
export function genoeseTower(b: ModelBuilderApi, o: GenoeseTowerOptions = {}): void {
  const { h = 62.6, r = 8.22, arches = 14, entrance = true, lights = true } = o, k = h / 62.6, deck = 51.65 * k, eaves = 55.2 * k, sides = b.lod === 2 ? 16 : b.lod === 1 ? 28 : 42, style = masonry('genoese');
  const line = new PlanLine(outline3(polygonOutline(sides, r)), true), openings: WallOpening[] = [], full = line.length, storey = 43.2 * k;
  for (let i = 0; i < arches; i++) openings.push({ s: ((i + 0.5) / arches) * full, y: storey, w: 1.75, h: 4.1, depth: 0.9, ring: 0.45 });
  // Small windows spiral up along the inner stairs; the higher floors have pairs. The front is a quarter of the way round.
  for (const [i, [f, y, w, wh]] of ([[0.25, 13, 1.1, 2], [0.5, 9, 0.6, 1.3], [0.75, 13.5, 0.6, 1.3], [0.02, 16, 0.6, 1.3], [0.25, 22, 1.1, 2], [0.42, 20, 0.7, 1.4], [0.62, 23, 1.1, 2], [0.86, 21, 0.7, 1.4], [0.25, 31, 1.2, 2.2], [0.08, 29, 0.7, 1.4], [0.5, 31, 1.2, 2.2], [0.75, 31, 1.2, 2.2], [0.36, 37, 1, 1.8], [0.14, 37, 1, 1.8], [0.62, 37, 1, 1.8], [0.88, 37, 1, 1.8]] as const).entries()) openings.push({ s: f * full + (i % 2) * 0.01, y: y * k, w, h: wh, depth: 0.9, ring: 0.35 });
  if (entrance) openings.push({ s: full * 0.25 + 0.005, y: 2.4, w: 2, h: 3.4, depth: 1.2, ring: 0 });
  b.at(0, 0, 0, () => {
    drawWall(b, { line, top: () => deck - 1.6, style, thickness: 2, batter: 0.004, openings, worn: 0.18, footing: 1, seed: 62, cell: 1.6, hollow: true });
    const R = r - 0.2, ring = (y: number, p: readonly Vec2[], tint = '#b1a58f'): void => {
      if (b.lod < 2) b.mat('limestone', tint).lathe(p.map(([x, q]): Vec2 => [R + x, y + q]), { segments: 42 });
    };
    // Splayed foot, string courses, corbelled gallery.
    b.mat('limestone', '#9c907a').uvScale(1.2).lathe([[r + 0.75, -1], [r + 0.7, 0.9], [r + 0.08, 2.2]], { segments: 42 }).uvScale(1);
    for (const y of [18, 41.8]) ring(y * k, [[-0.1, 0], [0.16, 0.1], [0.24, 0.32], [0.24, 0.5], [-0.1, 0.62]]);
    if (b.detail) b.mat('limestone', '#a89c86').ring(48, R - 0.05, () => void b.box(0.42, 0.75, 0.62, { y: deck - 2.35, z: -0.2, taper: [1, 1.1] }));
    b.mat('limestone', '#b1a58f').lathe([[R - 0.1, deck - 1.7], [R + 0.35, deck - 1.6], [R + 0.72, deck - 0.75], [R + 0.95, deck - 0.4], [R + 0.95, deck], [0, deck]], { segments: 42 });
    if (b.lod < 2) b.mat('iron-black', '#3a3d3f').balustrade(outline3(polygonOutline(24, R + 0.78), deck), { style: 'bars', h: 1.15, post: 2.2, step: 0.14, closed: true });
    // Drum of the top floor: glazed arches between plastered piers.
    const drum = r * 0.8, n = 14, high = eaves - deck, side = (2 * Math.PI * drum) / n;
    b.mat('stucco-white', '#c9bfa9');
    if (b.lod === 2) b.cylinder(drum, high, { y: deck, segments: 24, caps: false });
    else b.ring(n, drum * Math.cos(Math.PI / n), () => void b.wall(side + 0.05, high, 0.4, [{ x: side / 2, y: 0.45, w: side * 0.56, h: high - 0.95, shape: 'round', window: { panes: [2, 3], glass: 'glass-lit', frame: 'wood-dark', surround: b.detail ? 0.1 : 0, sill: false } }], { y: deck }));
    b.mat('wood-dark', '#4b3b2e').lathe([[drum, eaves - 0.35], [drum + 0.75, eaves - 0.05], [drum + 0.75, eaves + 0.1]], { segments: 42 });
    b.mat('lead-dark').lathe([[drum + 0.8, eaves], [drum + 0.8, eaves + 0.15], [drum * 0.52, eaves + (h - eaves) * 0.49], [0.12, h]], { segments: 42 });
    if (b.detail) for (let i = 0; i < 28; i++) b.at({ ry: (i / 28) * Math.PI * 2 }, () => void b.tube([[0, eaves + 0.2, -drum - 0.74], [0, eaves + (h - eaves) * 0.49 + 0.03, -drum * 0.52 - 0.03], [0, h - 0.4, -0.3]], 0.035, { segments: 4 }));
    b.mat('gold').lathe([[0.16, h - 0.2], [0.42, h + 0.5], [0.12, h + 1], [0.28, h + 1.5], [0.07, h + 1.9], [0.04, h + 3.6], [0, h + 3.7]], { segments: 12 });
    b.collideCylinder(r, deck, {}).collideCylinder(r + 0.7, 1.8);
    if (entrance) {
      b.at(0, 0, -r - 0.05, () => {
        if (b.lod < 2) {
          b.mat('marble', '#cdc6b6');
          for (const x of [-1, 1]) b.box(0.4, 3.6, 0.7, { x: x * 1.2, y: 2.4, z: 0.1 });
          b.box(3.2, 0.5, 0.8, { y: 5.9, z: 0.1 });
          b.mat('marble', '#e2dccd').box(2.4, 0.9, 0.12, { y: 6.6, z: -0.12 });
          b.at(0, 2.4, 0.35, () => void b.mat('wood-dark').door(1.98, 3.3, { style: 'panel', leaves: 2 }));
        }
        b.mat('limestone', '#b8ae9b').box(4.4, 2.4, 2.4, { z: -1.1, skip: 'b' }).collideBox(4.4, 2.4, 2.4, { z: -1.1 });
        b.at(0, 0, -2.3 - 14 * 0.32, () => void b.solid(() => void b.stairs(3.4, 2.4 / 14, 0.32, 14, { solid: true })));
        if (b.detail) b.mat('iron-black').mirrorX(() => void b.balustrade([[2.1, 2.4, 0], [2.1, 2.4, -2.2]], { style: 'bars', h: 1 }));
        b.anchor('door.main', [0, 0, -7.5]);
      });
    }
    b.anchor('gallery', [0, deck, -r - 0.3]);
    if (lights) {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; b.light([Math.cos(a) * (r + 5), 0.6, Math.sin(a) * (r + 5)], { color: '#ffcf96', intensity: 900, range: 48, direction: [-Math.cos(a) * 0.3, 0.95, -Math.sin(a) * 0.3], angle: 0.8, when: 'night' }); }
      b.light([0, deck + 1.6, -r - 0.2], { color: '#ffd7a0', intensity: 160, range: 16, when: 'night' }).light([0, deck + 1.6, r + 0.2], { color: '#ffd7a0', intensity: 160, range: 16, when: 'night' });
    }
  });
}

/** Tower on an islet. */
export interface IsletTowerOptions {
  /** Height from the quay to the flagpole foot. Default 23 m. */
  h?: number;
  /** Quay with rocks around it. Default true. */
  islet?: boolean;
  /** Top of the quay above the water (y = 0). Default 1.7 m. */
  quay?: number;
  flag?: boolean;
}

/** Tower of the Maiden's Tower type: quay on rocks in the sea, low fort with round-arched windows, square stone tower, gallery, glazed pavilion, lead dome with flag. Sea level at y = 0. */
export function isletTower(b: ModelBuilderApi, o: IsletTowerOptions = {}): void {
  const { h = 23, islet = true, quay = 1.7, flag = true } = o, stone = '#cfc6b2', w = 7.6, shaft = h * 0.62;
  b.at(0, 0, 0, () => {
    if (islet) {
      const edge: Vec2[] = [[21, 9], [22, -7], [17, -11], [-9, -12], [-15, -8], [-16, 6], [-11, 11], [14, 12]];
      b.mat('limestone', '#a39a88').uvScale(0.6).extrude(edge, quay + 3, { y: -3, caps: 'none' }).uvScale(1);
      b.mat('paving-slab', '#b9b2a4').polygon(edge.map(([x, z]): Vec3 => [x, quay, z]));
      b.collide({ shape: 'hull', points: Float32Array.from(edge.flatMap(([x, z]) => [x, -3, z, x, quay, z])) });
      if (b.lod < 2) {
        b.mat('limestone-smooth', '#c8c0b0').sweep([[-0.5, 0], [0.12, 0], [0.12, 0.22], [-0.5, 0.22]], outline3(edge, quay - 0.02), { closed: true });
        const rocks = Array.from({ length: b.lod === 0 ? 70 : 24 }, (_, i) => {
          const q = edge[i % 8]!, p = edge[(i + 1) % 8]!, f = b.random(), out = b.random(0.6, 3), nx = p[1] - q[1], nz = -(p[0] - q[0]), l = Math.hypot(nx, nz);
          return { x: q[0] + (p[0] - q[0]) * f - (nx / l) * out, z: q[1] + (p[1] - q[1]) * f - (nz / l) * out, y: -1.2 - out * 0.18, ry: b.random(0, 6), s: b.random(0.7, 1.7) };
        });
        b.instances(rocks, (c) => void c.mat('rock', '#7a7468').uvScale(1.5).at({ rz: 0.2, s: [1.2, 0.9, 0.9] }, () => void c.sphere(0.9, { segments: 6, flat: true })));
      }
      if (b.detail) for (const x of [-12, -4, 6, 14]) b.mat('iron-black').at(x, quay + 0.2, -10.2, () => void b.lathe([[0.2, 0], [0.13, 0.08], [0.13, 0.35], [0.24, 0.42], [0.2, 0.52], [0, 0.55]], { segments: 10 }));
      b.anchor('pier', [2, quay, -11]);
    }
    b.at(0, quay, 0, () => {
      // Low fort: thick walls, arched windows, flat lead roof behind a parapet.
      const fort = (x: number, z: number, fw: number, fd: number, fh: number, n: readonly [number, number]): void => void b.at(x, 0, z, () => {
        for (const [ry, l, dist, count] of [[0, fw, fd / 2, n[0]], [Math.PI, fw, fd / 2, n[0]], [Math.PI / 2, fd, fw / 2, n[1]], [-Math.PI / 2, fd, fw / 2, n[1]]] as const) b.at({ ry }, () => void b.mat('limestone', stone).uvScale(1.2).wall(l, fh, 0.7, b.lod === 2 ? [] : Array.from({ length: count }, (_, i) => ({ x: ((i + 0.5) * l) / count, y: 1.1, w: 1.15, h: 2.1, shape: 'round' as const, window: { panes: [2, 3] as Vec2, glass: 'glass-lit', frame: 'white', surround: b.detail ? 0.16 : 0, trim: 'limestone-pale' } })), { z: -dist }));
        b.mat('lead', '#8f999f').box(fw - 0.8, 0.3, fd - 0.8, { y: fh - 0.6, skip: 'b' });
        if (b.lod < 2) b.mat('limestone-pale', '#d8d0be').sweep([[-0.75, 0], [0.12, 0], [0.18, 0.18], [0.05, 0.3], [-0.75, 0.3]], [[fw / 2, fh - 0.05, fd / 2], [fw / 2, fh - 0.05, -fd / 2], [-fw / 2, fh - 0.05, -fd / 2], [-fw / 2, fh - 0.05, fd / 2]], { closed: true });
        b.collideBox(fw, fh, fd);
      });
      fort(7.5, 0.5, 17, 11, 4.9, [6, 4]);
      fort(-6.4, 1.5, 7, 8.5, 4.2, [2, 3]);
      // Shaft of the tower with corner quoins.
      b.at(-1.5, 0, 0, () => {
        const line = new PlanLine(outline3([[w / 2, w / 2], [w / 2, -w / 2], [-w / 2, -w / 2], [-w / 2, w / 2]]), true), style = { ...masonry('restored'), courses: [{ h: 2.2, mat: 'limestone', tints: ['#c9c0ab', '#c2b8a3', '#cfc6b3'], uv: 1.2 }], blocks: ['#d2cab8', '#b9af9b'], far: { h: 1, mat: 'limestone', tints: ['#c8bfab'] }, arch: { h: 1, mat: 'limestone-pale', tints: ['#ddd6c6'] } };
        const windows: WallOpening[] = [0, 1, 2, 3].flatMap((i) => [6.6, 10.4].map((y): WallOpening => ({ s: (i + 0.5) * w, y, w: 1, h: 1.9, depth: 0.35, ring: 0.25 })));
        drawWall(b, { line, top: () => shaft, style, thickness: 0.8, batter: 0.006, openings: windows, worn: 0, seed: 23, hollow: true });
        b.collideBox(w, shaft, w);
        if (b.lod < 2) for (const p of windows) b.mat('glass-lit').at(line.frame(p.s, p.y, -0.3 - 0.006 * p.y), () => void b.box(0.98, 1.4, 0.05, { skip: 'k' }));
        // Gallery on corbels.
        b.mat('limestone-pale', '#d9d1bf').box(w + 0.4, 0.4, w + 0.4, { y: shaft - 0.4, taper: 1.12 }).box(w + 1.5, 0.28, w + 1.5, { y: shaft });
        if (b.lod < 2) b.mat('white').balustrade(outline3(polygonOutline(4, w / 2 + 0.6), shaft + 0.28), { style: 'bars', h: 1.05, post: 1.7, step: 0.15, closed: true });
        const pr = 2.75, ph = 3.5, y = shaft + 0.28;
        if (b.lod === 2) b.mat('stucco-white').cylinder(pr, ph, { y, segments: 8 });
        else b.ring(8, pr, () => {
          const s = 2 * pr * Math.tan(Math.PI / 8);
          b.mat('stucco-white', '#ece7db').wall(s + 0.02, ph, 0.3, [{ x: s / 2, y: 0.4, w: s * 0.6, h: 2.5, shape: 'round', window: { panes: [2, 3], glass: 'glass-lit', frame: 'white', surround: b.detail ? 0.09 : 0, sill: false } }], { y });
        });
        b.at(0, y + ph, 0, () => {
          b.mat('white').lathe([[pr, -0.25], [pr + 0.75, 0.05], [pr + 0.75, 0.2]], { segments: 24 });
          b.mat('lead').lathe([[pr + 0.8, 0.1], [pr + 0.7, 0.3], [pr * 0.95, 0.75], [pr * 0.86, 1.5], [pr * 0.62, 2.25], [pr * 0.28, 2.8], [0.3, 3.1], [0.22, 3.5]], { segments: 24 });
          b.mat('white').lathe([[0.42, 3.4], [0.42, 3.55], [0.09, 3.7], [0.07, 9.4], [0, 9.5]], { segments: 10 });
          if (flag) b.at({ x: 0.08, y: 9.3 }, () => turkishFlag(b, 1.7));
          b.mat('led-white').at(0, 3.5, 0, () => void b.sphere(0.16, { segments: 8 }));
        });
        for (const [x, z] of [[-6, -7], [6, -7], [-6, 8], [6, 8]] as const) b.light([x, 0.5, z], { color: '#ffd7a6', intensity: 420, range: 30, when: 'night' });
        b.light([0, y + 2, 0], { color: '#ffd9a8', intensity: 120, range: 14, when: 'night' });
      });
    });
  });
}
