import type { Vec2, Vec3 } from '@contracts';
import { CABLE_CABIN, cableCabin } from '../rail/cablecar.ts';
import { Names } from '../rail/names.ts';
import { turnstiles } from '../waterfront/pier-parts.ts';
import { type B, arc, bar, beam, copies, fit, glassPane, platformBench, plate, spread } from './parts.ts';
import { railTrack } from './railway.ts';
import { TRANSIT, nameBoard } from './symbol.ts';
import { tunnelMouth } from './underground.ts';

export interface FunicularStationOptions {
  name?: string;
  /** Rise per metre towards +Z, as given to the cars of `@kit/rail`. */
  slope?: number;
  length?: number;
  /** Landings of the stepped platform. */
  steps?: number;
  color?: string;
  tile?: string;
  /** `tunnel` = closed vault with the mouth at +Z, `open` = without walls and roof. */
  roof?: 'tunnel' | 'open';
}

/** Station of a cable railway as a set: sloping track in the middle (rail at y = 0 in the middle of the hall), stepped platforms on both sides, tiled vault, tunnel uphill at +Z, exit at the foot. */
export function funicularStation(b: B, o: FunicularStationOptions = {}): void {
  const { name = 'YOKUŞBAŞI', slope = 0.13, length = 24, steps = 6, color = '#8c2f2b', tile = 'tile-white', roof = 'tunnel' } = o;
  const hl = length / 2, edge = 1.42, w = 2.8, wall = edge + w, tilt = Math.atan(slope), run = length / steps, over = 0.86, top = over + 2.5, lift = (z: number): number => z * slope;
  b.at({ rx: -tilt }, (c) => { railTrack(c, { length: length / Math.cos(tilt), bed: 'slab' }); if (c.lod < 2) c.mat('steel').box(0.06, 0.05, length, { y: 0.02 }); });
  for (const s of [-1, 1]) {
    for (let i = 0; i < steps; i++) {
      const z = -hl + (i + 0.5) * run, y = lift(z) + over;
      b.mat('terrazzo', '#cfcac0').box(w, y + hl * slope + 0.6, run, { x: s * (edge + w / 2), y: -hl * slope - 0.6, z, skip: 'b' }).collideBox(w, 2, run, { x: s * (edge + w / 2), y: y - 2, z });
      if (b.lod === 2) continue;
      b.mat('line-yellow', '#dcae35').box(0.3, 0.014, run, { x: s * (edge + 0.35), y, z, skip: 'b' });
      // Two steps lead up to the next landing.
      if (i < steps - 1) b.mat('granite', '#8d8a84').box(w, (slope * run) / 2, 0.36, { x: s * (edge + w / 2), y, z: z + run / 2 - 0.18 }).mat('line-yellow').box(w, 0.012, 0.05, { x: s * (edge + w / 2), y: y + (slope * run) / 2, z: z + run / 2 - 0.34, skip: 'b' });
      if (b.detail && i % 2 === 1) b.at({ x: s * (wall - 0.4), y, z, ry: (s * Math.PI) / 2 }, (c) => platformBench(c, { w: 1.7, mat: 'wood-light', back: false }));
      b.anchor(`platform.${s < 0 ? 1 : 2}.${i + 1}`, [s * (edge + 1), y, z], (s * Math.PI) / 2);
    }
    if (roof === 'open') continue;
    const at = (y: number, z: number): Vec3 => [s * wall, y + lift(z), z];
    const strip = (y0: number, y1: number, m: string, t?: string): void => { b.mat(m, t); if (s > 0) b.quad(at(y0, -hl), at(y0, hl), at(y1, hl), at(y1, -hl)); else b.quad(at(y0, hl), at(y0, -hl), at(y1, -hl), at(y1, hl)); };
    strip(-0.6, over + 1.9, tile); strip(over + 1.9, over + 2.2, 'metal-painted', color); strip(over + 2.2, top, tile);
    b.collideBox(0.3, 9, length, { x: s * (wall + 0.15), y: -2 });
    if (b.lod < 2) for (const z of [-hl * 0.55, hl * 0.4]) b.at({ x: s * (wall - 0.03), y: lift(z) + over + 1.35, z, ry: (s * Math.PI) / 2 }, (c) => nameBoard(c, name, { color, h: 0.42 }));
  }
  if (roof === 'open') return;
  const n = [14, 7, 4][b.lod]!, curve = Array.from({ length: n + 1 }, (_, i): Vec2 => { const a = (Math.PI * i) / n; return [wall * Math.cos(a), top + 1.7 * Math.sin(a)]; });
  b.mat('stucco-white', '#e6e1d4');
  for (let i = 0; i < n; i++) { const [p, q] = [curve[i]!, curve[i + 1]!]; b.quad([p[0], p[1] + lift(hl), hl], [q[0], q[1] + lift(hl), hl], [q[0], q[1] - lift(hl), -hl], [p[0], p[1] - lift(hl), -hl]); }
  const face: Vec2[] = [[-wall, -0.7], [wall, -0.7], ...curve], r = 2.05;
  b.at({ y: lift(hl), z: hl }, (c) => { c.mat(tile); plate(c, face, 0.3, { z: 0.3, holes: [arc(r, -1.05, Math.PI + 1.05, 18, 0, 1.75)] }); c.at({ rx: -tilt, y: 0 }, (d) => tunnelMouth(d, { r })); });
  b.at({ y: -lift(hl), z: -hl, ry: Math.PI }, (c) => {
    c.mat(tile);
    plate(c, face, 0.3, { z: 0.3, holes: [[[-wall + 0.4, over - 0.1], [-edge - 0.3, over - 0.1], [-edge - 0.3, over + 2.3], [-wall + 0.4, over + 2.3]], [[edge + 0.3, over - 0.1], [wall - 0.4, over - 0.1], [wall - 0.4, over + 2.3], [edge + 0.3, over + 2.3]]] });
    c.collideBox(edge * 2, 4, 0.3, { z: 0.15 });
    if (c.lod < 2) { c.at({ y: 0.6, z: -0.5 }, (d) => { d.mat('line-yellow').box(1.8, 0.35, 0.3).mat('rubber').cylinder(0.2, 0.3, { x: -0.6, y: 0, z: -0.3, segments: 8 }).cylinder(0.2, 0.3, { x: 0.6, y: 0, z: -0.3, segments: 8 }); }); for (const x of [-1, 1]) c.sign('ÇIKIŞ', 1.1, 0.3, { x: x * (edge + w / 2), y: over + 2.4, z: -0.03, background: '#1d6b45', color: '#ffffff', glow: 1 }); }
  });
  if (b.detail) for (const z of fit(length, 6, 3)) for (const s of [-1, 1]) { b.mat('lamp', '#ffe2b0').sphere(0.2, { x: s * (wall - 0.55), y: lift(z) + top + 0.35, z, segments: 10 }); if (s > 0) b.light([0, lift(z) + top + 0.5, z], { color: '#ffe2b4', intensity: 90, range: 11, when: 'always' }); }
}

export interface CableStationOptions {
  name?: string;
  /** Distance of the two rope lanes; also the bull wheel. */
  gauge?: number;
  length?: number;
  w?: number;
  color?: string;
  /** Cabins standing in the station; their nodes and seats are called `cabin.1.…`. */
  cabins?: number;
}

/** Station of a cable car: platform hall open to -Z, where the ropes leave, bull wheel under the roof, ticket gates at the back, cabins at the platform. Anchors `rope.up`, `rope.down`. */
export function cableCarStation(b: B, o: CableStationOptions = {}): void {
  const { name = 'TELEFERİK', gauge = 5.2, length = 19, w = 13, color = '#c8202c', cabins = 2 } = o, hl = length / 2, rope = CABLE_CABIN.rope, h = rope + 2, x0 = gauge / 2, turn = hl - 7;
  b.mat('concrete', '#b5b1a7').box(w, 0.6, length, { y: -0.6 }).collideBox(w, 0.6, length, { y: -0.6 });
  // Roof lifted towards the valley.
  b.mat('metal-painted', '#e4e6e3');
  beam(b, [[-hl - 2.6, h + 1.7], [hl + 0.6, h], [hl + 0.6, h + 0.35], [-hl - 2.6, h + 2.05]].map(([y, z]) => [y!, z!] as Vec2), w + 1.6);
  b.mat('metal-painted', color);
  beam(b, [[-hl - 2.66, h + 1.55], [-hl - 2.6, h + 1.55], [-hl - 2.6, h + 2.2], [-hl - 2.66, h + 2.2]], w + 1.7);
  b.mat('travertine', '#cfc4ae').box(w, h, 0.4, { z: hl - 0.2 }).collideBox(w, h, 0.4, { z: hl - 0.2 });
  for (const s of [-1, 1]) {
    b.collideBox(0.25, h, length * 0.72, { x: s * (w / 2 - 0.15), z: length * 0.12 });
    if (b.lod === 2) { b.mat('window').box(0.2, h, length * 0.72, { x: s * (w / 2 - 0.15), z: length * 0.12 }); continue; }
    b.at({ x: s * (w / 2 - 0.15), z: length * 0.12, ry: (-s * Math.PI) / 2 }, (c) => { for (const x of spread(5, length * 0.144)) { glassPane(c, length * 0.144 - 0.14, h - 1, { x, y: 0.7 }); c.mat('metal-painted', '#4d565c').box(0.14, h + 0.2, 0.2, { x: x - length * 0.072 }); } c.mat('travertine', '#cfc4ae').box(length * 0.72, 0.7, 0.3); });
    b.mat('metal-painted', '#4d565c').box(0.35, h + 1.5, 0.35, { x: s * (w / 2 - 0.2), z: -hl + 0.6 });
  }
  if (b.lod === 2) return;
  // Bull wheel, guide rail and drive.
  b.at(0, rope, turn, (c) => {
    c.mat('metal-painted', '#e2b32c').torus(x0 - 0.05, 0.12, { segments: c.detail ? 32 : 14 }).cylinder(0.4, 0.5, { y: -0.25, segments: 12 });
    for (let i = 0; i < 6; i++) c.at({ ry: (i * Math.PI) / 3 }, (d) => d.box(0.14, 0.12, x0 - 0.2, { y: -0.06, z: -(x0 - 0.2) / 2 }));
    c.mat('metal-painted', '#5b666d').box(1.6, 1, 2.4, { y: 0.5, bevel: c.detail ? 0.05 : 0 }).box(0.4, h - rope, 0.4, { y: 0.6 });
  });
  for (const s of [-1, 1]) {
    b.mat('metal-painted', '#5b666d').box(0.22, 0.3, turn + hl + 1, { x: s * x0, y: rope + 0.22, z: (turn - hl - 1) / 2 }).mat('steel').tube([[s * x0, rope, turn], [s * x0, rope, -hl - 2.6]], 0.025, { segments: 5 });
    for (const z of [-hl + 1, -hl / 3, turn]) b.mat('metal-painted', '#5b666d').box(0.14, h - rope + 0.6, 0.14, { x: s * x0, y: rope + 0.5, z });
    b.mat('line-yellow').box(0.25, 0.012, turn + hl - 1.6, { x: s * (x0 - 1.3), z: (turn - hl + 1.6) / 2, skip: 'b' });
    b.mat('steel').balustrade([[s * (x0 + 1.35), 0, -hl + 0.4], [s * (w / 2 - 0.3), 0, -hl + 0.4]], { h: 1.1, style: 'glass' });
  }
  b.at(0, 0, -hl + 0.5, (c) => { c.mat('steel').balustrade([[x0 - 1.35, 0, 0], [-x0 + 1.35, 0, 0]], { h: 1.1, style: 'glass' }).collideBox(gauge - 2.7, 1.2, 0.15); c.at({ y: h + 0.55, z: -2.95, ry: 0 }, (d) => { d.sign(name, Math.min(w - 2, name.length * 0.85), 0.62, { y: 0.98, z: -0.24, background: color, color: '#ffffff', glow: 1 }); }); });
  for (let i = 0; i < cabins; i++) b.at({ x: i % 2 ? x0 : -x0, y: -CABLE_CABIN.floor * 0.6, z: -hl + 5 + Math.floor(i / 2) * 3.4, ry: i % 2 ? Math.PI : 0 }, (c) => cableCabin(c, { accent: color, number: String(7 + i * 4), names: new Names(`cabin.${i + 1}.`) }));
  b.at({ z: hl - 1.7, ry: 0 }, (c) => turnstiles(c, { count: 3, color, anchors: true }));
  if (b.detail) for (const z of [-hl * 0.5, hl * 0.35]) { b.mat('lamp').box(3, 0.06, 0.3, { y: h - 0.1, z }).mat('steel'); for (const x of [-1.2, 1.2]) b.box(0.03, 1.55 * (0.5 - z / length) + 0.35, 0.03, { x, y: h - 0.06, z }); b.light([0, h - 0.6, z], { color: '#fff0d8', intensity: 150, range: 14, when: 'night' }); }
  b.anchor('rope.up', [-x0, rope, -hl - 2.6]).anchor('rope.down', [x0, rope, -hl - 2.6], Math.PI).anchor('door.main', [0, 0, hl - 0.6], Math.PI);
}

/** Tubular support of a cable car: cross arm with roller batteries on both lanes, ladder. The rope lies at `h`. */
export function cableMast(b: B, o: { h?: number; gauge?: number; rollers?: number; color?: string } = {}): void {
  const { h = 16, gauge = 5.2, rollers = 4, color = '#7f8b90' } = o, x0 = gauge / 2;
  b.mat('concrete').box(2.2, 0.6, 2.2).mat('metal-painted', color).cylinder(0.55, h + 0.4, { top: 0.34, segments: 14 }).collideCylinder(0.7, h);
  b.box(gauge + 1, 0.42, 0.4, { y: h + 0.3 });
  if (b.lod === 2) return;
  for (const s of [-1, 1]) b.at(s * x0, h - 0.1, 0, (c) => {
    const l = rollers * 0.5;
    c.mat('metal-painted', '#4d565c').box(0.12, 0.2, l + 0.4, { x: s * 0.12, y: -0.16 }).box(0.14, 0.7, 0.14, { x: s * 0.12 });
    for (const z of spread(rollers, 0.5)) c.at({ y: -0.1, z, rz: Math.PI / 2 }, (d) => d.mat('rubber').cylinder(0.17, 0.09, { y: -0.045, segments: 10 }));
    if (c.detail) c.mat('metal-plate', '#8d979b').box(0.6, 0.04, l + 1.2, { x: s * 0.75, y: 0.35 }).mat('steel').balustrade([[s * 1.05, 0.39, s * (l / 2 + 0.6)], [s * 1.05, 0.39, -s * (l / 2 + 0.6)]], { h: 0.9, post: 1.2, step: 0.6 });
  });
  if (b.detail) { b.mat('steel').box(0.04, h, 0.04, { x: -0.2, z: 0.78 }).box(0.04, h, 0.04, { x: 0.2, z: 0.78 }); copies(b, Array.from({ length: Math.floor((h - 0.4) / 0.32) }, (_, i) => ({ x: 0, y: 0.4 + i * 0.32, z: 0.78 })), (c) => c.mat('steel').box(0.4, 0.03, 0.03, { skip: 'lr' })); }
  b.anchor('rope.up', [-x0, h, 0]).anchor('rope.down', [x0, h, 0]);
}

/** The two ropes between supports, points in the current frame; `sag` at the middle of each span. */
export function ropeSpan(b: B, points: readonly Vec3[], o: { gauge?: number; sag?: number } = {}): void {
  const { gauge = 5.2, sag = 1.2 } = o;
  b.mat('steel', '#3c4145');
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1]!, q = points[i]!, l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1, nx = ((q[2] - p[2]) / l) * (gauge / 2), nz = (-(q[0] - p[0]) / l) * (gauge / 2);
    for (const s of [-1, 1]) b.cable([p[0] + s * nx, p[1], p[2] + s * nz], [q[0] + s * nx, q[1], q[2] + s * nz], sag, 0.03, [16, 8, 3][b.lod]!);
  }
}

/** Street front of an underground funicular: brick and stone gable with a great arched opening, canopy lamps and name, wall face at z = 0. */
export function funicularEntrance(b: B, o: { name?: string; w?: number; h?: number; color?: string } = {}): void {
  const { name = 'TÜNEL', w = 11, h = 7.4, color = TRANSIT.tram } = o, r = w * 0.27;
  b.mat('brick-old', '#a5604a').wall(w, h, 0.6, [{ x: w / 2, y: 0, w: 2 * r, h: h * 0.74, shape: 'round' }, { x: w * 0.12, y: 1.2, w: 1.1, h: 2.6, shape: 'round', window: { panes: [2, 3], surround: 0.14 } }, { x: w * 0.88, y: 1.2, w: 1.1, h: 2.6, shape: 'round', window: { panes: [2, 3], surround: 0.14 } }], { glass: 'none', frame: 'none', reveal: 0.5 });
  b.mat('limestone-smooth', '#d8cdb6').box(w + 0.5, 0.45, 1, { y: h, z: 0.2 }).box(w, 0.7, 0.75, { z: 0.28, x: 0, y: -0.001, skip: 'b' }).collideBox(w / 2 - r, h, 0.6, { x: (w / 2 + r) / 2, z: 0.3 }).collideBox(w / 2 - r, h, 0.6, { x: -(w / 2 + r) / 2, z: 0.3 });
  bar(b, [[-w * 0.3, h + 0.45], [w * 0.3, h + 0.45], [w * 0.2, h + 1.5], [0, h + 2], [-w * 0.2, h + 1.5]], 0.6, { z: 0.3 });
  if (b.lod === 2) return;
  for (const x of [-w / 2 + 0.3, -r - 0.35, r + 0.35, w / 2 - 0.3]) b.mat('limestone-smooth', '#d8cdb6').box(0.6, h, 0.16, { x, z: -0.08, skip: 'k' });
  plate(b, [...arc(r + 0.5, 0, Math.PI, 20, 0, h * 0.74 - r), ...arc(r, 0, Math.PI, 20, 0, h * 0.74 - r).reverse()], 0.16);
  b.mat('glass', '#a9c4c9').box(2 * r, h * 0.74 - r - 2.7 + r * 0.8, 0.05, { y: 2.75, z: 0.35 }).mat('iron-black').box(2 * r, 0.16, 0.14, { y: 2.65, z: 0.35 });
  if (b.detail) for (const x of spread(5, (2 * r) / 5)) b.box(0.06, h * 0.74 - 2.7 - Math.abs(x) * 0.35, 0.08, { x, y: 2.75, z: 0.33 });
  b.sign(name, Math.min(w * 0.5, name.length * 0.62), 0.66, { y: h * 0.74 + 0.72, z: -0.1, background: color, color: '#ffffff', glow: 1 });
  for (const x of [-r - 0.35, r + 0.35]) { b.mat('iron-black').box(0.06, 0.06, 0.5, { x, y: 3.4, z: -0.35 }).mat('lamp').sphere(0.18, { x, y: 3.05, z: -0.6, segments: 10 }); if (b.detail) b.light([x, 3.1, -0.9], { color: '#ffd9a0', intensity: 50, range: 8, when: 'night' }); }
  b.anchor('door.main', [0, 0, -1]);
}
