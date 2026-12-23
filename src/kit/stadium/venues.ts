/** Places of an evening out: open-air theatre, concert stage, festival tents, wedding hall, cinema and theatre fronts, zoo and aquarium gates. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { beam, slab } from './draw.ts';
import { onWall } from './facades.ts';
import { fairLights } from './funfair.ts';
import { at, ringPlan } from './plan.ts';

/** Square truss between two points: four chords and zig-zag bracing. */
export function truss(b: ModelBuilderApi, from: Vec3, to: Vec3, size = 0.4): void {
  if (b.lod === 2) { beam(b, from, to, size / 2); return; }
  const len = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const upright = Math.abs(to[1] - from[1]) > len * 0.9;
  const dx = (to[0] - from[0]) / len, dz = (to[2] - from[2]) / len;
  const u: Vec3 = upright ? [size / 2, 0, 0] : [0, size / 2, 0];
  const v: Vec3 = upright ? [0, 0, size / 2] : [(-dz * size) / 2, 0, (dx * size) / 2];
  const p = (t: number, i: number, j: number): Vec3 => [0, 1, 2].map((k) => from[k]! + (to[k]! - from[k]!) * t + u[k]! * i + v[k]! * j) as unknown as Vec3;
  b.mat('steel', '#c9ced2');
  for (const i of [-1, 1]) for (const j of [-1, 1]) beam(b, p(0, i, j), p(1, i, j), 0.035);
  if (!b.detail) return;
  const n = Math.max(1, Math.round(len / (size * 2.5)));
  for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
    beam(b, p(k / n, s, -1), p((k + 1) / n, s, 1), 0.018);
    beam(b, p(k / n, -1, s), p((k + 1) / n, 1, s), 0.018);
  }
}

/** Concert stage with truss roof, line arrays, screens and coloured spots; the audience stands at -Z. */
export function concertStage(b: ModelBuilderApi, opts: { w?: number; d?: number; act?: string } = {}): void {
  const { w = 18, d = 10, act = 'YAZ KONSERLERİ' } = opts, hw = w / 2, hd = d / 2, floor = 1.6, top = 9.5;
  b.mat('black').box(w, floor, d, { skip: 'b' }).collideBox(w, floor, d);
  b.mat('wood-dark').box(w + 0.2, 0.12, d + 0.2, { y: floor });
  for (const x of [-hw, hw]) for (const z of [-hd, hd]) truss(b, [x, floor, z], [x, top, z], 0.5);
  for (const z of [-hd, hd]) truss(b, [-hw, top, z], [hw, top, z], 0.5);
  for (const x of [-hw, hw]) truss(b, [x, top, -hd], [x, top, hd], 0.5);
  b.mat('plastic', '#1d1f26').roof('shed', w + 1, d + 1, 1.2, { y: top + 0.3, thickness: 0.08 });
  b.mat('black').quad([hw, floor, hd], [-hw, floor, hd], [-hw, top, hd], [hw, top, hd]);
  b.anchor('stage', [0, floor + 0.12, 0]).anchor('audience', [0, 0, -hd - 8], Math.PI);
  if (b.lod === 2) return;
  b.sign(act, w * 0.6, 2.4, { y: floor + 3.4, z: hd - 0.1, background: '#2a0f4a', color: '#ffd23a', glow: 1 });
  for (const s of [-1, 1]) {
    // Loudspeakers hang in a curve beside the stage, a screen stands next to them.
    for (let i = 0; i < 6; i++) b.mat('black').box(1.1, 0.5, 0.8, { x: s * (hw + 1.4), y: top - 1.2 - i * 0.55, z: -hd + 0.2 - i * i * 0.02, bevel: 0.05 });
    truss(b, [s * (hw + 1.4), 0, -hd], [s * (hw + 1.4), top, -hd], 0.4);
    b.mat('black').box(3.4, 5, 0.3, { x: s * (hw + 4.2), y: 2.5, z: -hd + 0.4 });
    b.sign('CANLI', 3.1, 4.6, { x: s * (hw + 4.2), y: 2.7, z: -hd + 0.2, background: s > 0 ? '#7a1fa0' : '#0b6fa8', color: '#ffffff', glow: 1 });
    for (const x of [1.5, 4, 6.5]) b.mat('black').box(1, 0.9, 1, { x: s * x, y: 0, z: -hd - 0.6, bevel: 0.1 });
  }
  const colours = ['led-red', 'led-blue', 'led-amber', 'led-green'];
  for (let i = 0; i < 12; i++) {
    const x = -hw + 0.9 + (i * (w - 1.8)) / 11;
    b.mat('black').box(0.35, 0.45, 0.35, { x, y: top - 0.75, z: -hd });
    b.mat(colours[i % 4]!).box(0.24, 0.06, 0.24, { x, y: top - 0.81, z: -hd });
  }
  ['#ff3a6a', '#3a8cff', '#ffb02e'].forEach((color, i) => b.light([(i - 1) * w * 0.3, top - 1, -hd], { color, intensity: 350, range: 20, when: 'night', direction: [0, -0.8, 0.6], angle: 0.8 }));
  if (!b.detail) return;
  // The band's place: drum riser, drums, microphones.
  b.mat('black').box(3.4, 0.4, 2.6, { y: floor + 0.12, z: 2 });
  for (const [x, z, r] of [[0, 1.7, 0.45], [-0.7, 2.2, 0.28], [0.7, 2.2, 0.32], [1.1, 1.6, 0.25]] as const) b.mat('paint', '#b3202c').cylinder(r, 0.5, { x, y: floor + 0.55, z, segments: 10 });
  for (const x of [-4, 0, 4]) b.mat('steel').cylinder(0.02, 1.5, { x, y: floor + 0.12, z: -2.5, segments: 4 }).mat('black').sphere(0.07, { x, y: floor + 1.65, z: -2.5, segments: 6 });
}

/** White festival marquee with a pointed roof; `stall` adds a counter and a name. */
export function festivalTent(b: ModelBuilderApi, opts: { size?: number; colour?: string; label?: string } = {}): void {
  const { size = 5, colour = '#f2f0ea', label } = opts, h = size * 0.5, hs = size / 2;
  b.mat('canvas-awning', colour).roof('pyramid', size, size, h * 0.9, { y: h, overhang: 0.2 });
  for (const s of [-1, 1]) b.collideBox(0.15, h, size, { x: s * hs });
  b.quad([hs, 0, hs], [-hs, 0, hs], [-hs, h, hs], [hs, h, hs]).quad([-hs, 0, hs], [hs, 0, hs], [hs, h, hs], [-hs, h, hs]);
  if (b.lod === 2) return;
  b.mat('steel');
  for (const x of [-hs, hs]) for (const z of [-hs, hs]) b.cylinder(0.05, h, { x, z, segments: 6 });
  if (!label) return;
  b.mat('wood-light').box(size - 0.4, 1, 0.6, { z: -hs + 0.4 }).collideBox(size - 0.4, 1, 0.6, { z: -hs + 0.4 });
  b.sign(label, size - 0.6, 0.6, { y: h - 0.55, z: -hs - 0.05, background: '#8c1f1f', color: '#ffffff', glow: 0.6 });
  fairLights(b, [-hs, h, -hs - 0.15], [hs, h, -hs - 0.15], { sag: 0.25, step: 0.5 });
  b.anchor('counter', [0, 0, -hs - 0.6], Math.PI);
}

/** Open-air theatre: stone rows in a half circle round a stage, like Harbiye on a summer night. Audience faces the stage at -Z. */
export function openAirTheatre(b: ModelBuilderApi, opts: { rows?: number; r?: number; act?: string } = {}): void {
  const { rows = 16, r = 12, act = 'AÇIK HAVA SAHNESİ' } = opts, n = b.lod === 0 ? 24 : b.lod === 1 ? 12 : 6;
  const p = (i: number, radius: number, y: number): Vec3 => {
    const a = Math.PI + (i / n) * Math.PI;
    return [Math.cos(a) * radius, y, -Math.sin(a) * radius];
  };
  const strip = (i: number, r0: number, y0: number, r1: number, y1: number): void => { b.quad(p(i, r0, y0), p(i, r1, y1), p(i + 1, r1, y1), p(i + 1, r0, y0)); };
  b.solid((c) => {
    for (let i = 0; i < n; i++) {
      const aisle = c.lod === 0 && i % 6 === 3;
      if (c.lod > 0) { c.mat('limestone'); strip(i, r, 0.4, r + rows * 0.85, 0.4 + rows * 0.45); strip(i, r, 0, r, 0.4); continue; }
      for (let k = 0; k < rows; k++) {
        const d = r + k * 0.85, y = k * 0.45;
        c.mat('limestone', aisle ? '#e6ddc8' : k % 2 ? '#cbbf9f' : '#d6caac');
        strip(i, d, y, d, y + 0.45);
        strip(i, d, y + 0.45, d + 0.85, y + 0.45);
      }
    }
  });
  const end = r + rows * 0.85, top = rows * 0.45;
  b.mat('ashlar-rough');
  for (let i = 0; i < n; i++) { strip(i, end, top, end + 1, top); strip(i, end + 1, top, end + 1, 0); }
  for (const i of [0, n]) {
    const side: Vec3[] = [p(i, r, 0), p(i, end + 1, 0), p(i, end + 1, top), p(i, end, top), p(i, r, 0.4)];
    b.polygon(i === 0 ? side : side.reverse());
  }
  b.mat('wood-deck').box(r * 1.5, 1.1, 6, { z: -4, skip: 'b' }).collideBox(r * 1.5, 1.1, 6, { z: -4 });
  b.anchor('stage', [0, 1.1, -3]);
  if (b.lod === 2) return;
  b.mat('concrete-dark').box(r * 1.5, 5, 0.6, { y: 1.1, z: -7.3 });
  b.sign(act, r, 1.1, { y: 4.6, z: -6.95, ry: Math.PI, background: '#1a1d26', color: '#ffd23a', glow: 1 });
  for (const x of [-r * 0.75, r * 0.75]) { truss(b, [x, 0, -1], [x, 8, -1], 0.4); truss(b, [x, 0, -7], [x, 8, -7], 0.4); }
  truss(b, [-r * 0.75, 8, -1], [r * 0.75, 8, -1], 0.4);
  truss(b, [-r * 0.75, 8, -7], [r * 0.75, 8, -7], 0.4);
  ['#ff5a8a', '#ffd08a', '#5a9cff'].forEach((color, i) => b.light([(i - 1) * r * 0.5, 7.6, -1], { color, intensity: 260, range: 16, when: 'night', direction: [0, -0.8, -0.5], angle: 0.9 }));
}

/** Wedding hall (düğün salonu): pillared front, tall lit windows, neon name and a garland of bulbs. */
export function weddingHall(b: ModelBuilderApi, opts: { w?: number; d?: number; name?: string } = {}): void {
  const { w = 20, d = 14, name = 'ELİT DÜĞÜN SALONU' } = opts, h = 8.5;
  b.mat('stucco-white', '#f6e9e4').box(w, h, d, { skip: 'b' }).collideBox(w, h, d);
  b.mat('stucco-white').box(w + 0.6, 0.6, d + 0.6, { y: h }).box(w + 0.3, 0.3, d + 0.3, { y: 4.2 });
  if (b.lod === 2) return;
  const n = 5, bay = w / n, z = -d / 2;
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * bay;
    b.mat('glass-lit').quad([x + bay * 0.3, 4.8, z - 0.02], [x - bay * 0.3, 4.8, z - 0.02], [x - bay * 0.3, 7.6, z - 0.02], [x + bay * 0.3, 7.6, z - 0.02]);
    if (i === 2) b.at({ x, z }, () => b.door(2.6, 3.4, { style: 'glass', leaves: 2, frame: 'gold' }));
    else b.at({ x, z }, () => b.window(bay * 0.6, 2.6, { y: 0.8, shape: 'round', glass: 'glass-lit' }));
  }
  b.mat('marble');
  for (let i = 0; i <= n; i++) b.cylinder(0.24, 4.2, { x: -w / 2 + i * bay, z: z - 1.4, segments: 10 });
  b.box(w + 1, 0.35, 2.2, { y: 4.2, z: z - 0.9 });
  b.mat('carpet', '#a8182a');
  slab(b, -1.6, z - 6, 1.6, z, 0.03);
  b.sign(name, w * 0.75, 1.3, { y: h - 0.9 + 0.75, z: z - 0.35, background: '#3a0f26', color: '#ff9ac4', glow: 1 });
  fairLights(b, [-w / 2, 4.2, z - 2.05], [0, 4.2, z - 2.05], { sag: 0.4, step: 0.45 });
  fairLights(b, [0, 4.2, z - 2.05], [w / 2, 4.2, z - 2.05], { sag: 0.4, step: 0.45 });
  b.anchor('door.main', [0, 0, z - 2], Math.PI);
  b.light([0, 3.8, z - 2.5], { color: '#ffb0c8', intensity: 100, range: 14, when: 'night' });
}

export interface FrontOptions {
  w?: number;
  name?: string;
  /** Titles on the poster frames: invented films or plays. */
  titles?: readonly string[];
}

/** Ground floor front of a cinema or theatre, on the face z = 0: canopy with bulbs, lit name, posters and doors. */
function showFront(b: ModelBuilderApi, w: number, name: string, titles: readonly string[], ground: string, ink: string): void {
  b.mat('metal-painted', ground).box(w, 1.1, 1.5, { y: 3.5, z: -0.75 });
  if (b.lod === 2) return;
  b.sign(name, w - 0.6, 0.85, { y: 3.62, z: -1.52, background: ground, color: ink, glow: 1 });
  if (b.detail) {
    b.mat('lamp');
    for (let x = -w / 2 + 0.2; x < w / 2; x += 0.35) b.box(0.1, 0.1, 0.1, { x, y: 3.42, z: -1.45, skip: 't' });
  }
  const doors = Math.max(2, Math.floor(w / 5));
  for (let i = 0; i < doors; i++) b.at({ x: (i - (doors - 1) / 2) * 1.8 }, () => b.door(1.7, 2.8, { style: 'glass', leaves: 2, frame: 'brass' }));
  const room = w / 2 - (doors * 1.8) / 2;
  titles.slice(0, 4).forEach((t, i) => {
    const s = i % 2 ? 1 : -1, x = s * ((doors * 1.8) / 2 + (room * (Math.floor(i / 2) + 0.5)) / 2);
    b.mat('brass').box(Math.min(1.5, room / 2 - 0.1), 2.2, 0.08, { x, y: 0.7, z: -0.02 });
    b.sign(t, Math.min(1.35, room / 2 - 0.25), 2.05, { x, y: 0.77, z: -0.08, background: ['#7a1024', '#10365c', '#1d4a2a', '#4a2a5c'][i % 4]!, color: '#ffe9b0', glow: 0.7 });
  });
  b.light([0, 3.1, -1.8], { color: '#ffd9a0', intensity: 80, range: 10, when: 'night' });
}

/** Cinema front to put before a building: canopy, neon name, four posters, ticket doors. */
export function cinemaFront(b: ModelBuilderApi, opts: FrontOptions = {}): void {
  const { w = 14, name = 'ATLAS PASAJ SİNEMASI', titles = ['SON VAPUR', 'BOĞAZDA GECE', 'KEDİLERİN ŞEHRİ', 'LODOS'] } = opts;
  b.mat('stucco-white', '#2c2f3a').box(w, 9, 0.4, { z: 0.21 }).collideBox(w, 9, 0.4, { z: 0.21 });
  showFront(b, w, name, titles, '#8c1220', '#fff1c0');
  if (b.lod === 2) return;
  b.mat('neon', '#ff3a6a').box(0.12, 4, 0.12, { x: -w / 2 + 0.5, y: 4.8, z: -0.1 }).box(0.12, 4, 0.12, { x: w / 2 - 0.5, y: 4.8, z: -0.1 });
  b.sign('SİNEMA', w * 0.55, 2, { y: 5.8, z: -0.02, background: '#14161f', color: '#5ce1ff', glow: 1 });
}

/** Theatre front in stone: pilasters, pediment, name and play bills. */
export function theatreFront(b: ModelBuilderApi, opts: FrontOptions = {}): void {
  const { w = 16, name = 'ŞEHİR SAHNESİ', titles = ['KEL MAHMUT', 'BİR YAZ GECESİ', 'SARIYER MASALI', 'İKİ DİRHEM'] } = opts, z = -0.2;
  b.mat('limestone', '#d9cbaa').box(w, 9, 0.4, { z: 0.21 }).collideBox(w, 9, 0.4, { z: 0.21 });
  b.mat('limestone-pale').box(w + 0.6, 0.6, 1, { y: 9, z: 0 }).roof('gable', 1, w + 0.6, 2.4, { y: 9.6, ry: Math.PI / 2 });
  showFront(b, w, name, titles, '#3a2a14', '#f4d58a');
  if (b.lod === 2) return;
  for (let i = 0; i <= 6; i++) b.mat('limestone-pale').box(0.5, 4.3, 0.3, { x: -w / 2 + 0.25 + (i * (w - 0.5)) / 6, y: 4.6, z });
  for (let i = 0; i < 6; i++) b.at({ x: -w / 2 + 0.25 + ((i + 0.5) * (w - 0.5)) / 6, z: 0 }, () => b.window(1.3, 2.8, { y: 5.3, shape: 'round', glass: 'glass-lit' }));
}

/** Zoo or aquarium entrance: two towers, a signboard between them, booths and turnstiles under it. */
export function zooEntrance(b: ModelBuilderApi, opts: { kind?: 'zoo' | 'aquarium'; name?: string } = {}): void {
  const { kind = 'zoo' } = opts, sea = kind === 'aquarium';
  const name = opts.name ?? (sea ? 'DERİN MAVİ AKVARYUM' : 'ORMAN PARK HAYVANAT BAHÇESİ'), w = 16;
  for (const s of [-1, 1]) {
    const x = s * (w / 2);
    if (sea) b.mat('curtain-wall').cylinder(2, 6.5, { x, segments: 16 }).mat('stucco-white').dome(2.1, { x, y: 6.5, rise: 1 });
    else b.mat('rubble-wall').box(3.2, 6, 3.2, { x, taper: 0.85 }).mat('wood-weathered').roof('pyramid', 3.4, 3.4, 2, { x, y: 6, overhang: 0.3 });
    b.collideBox(3.2, 6, 3.2, { x });
  }
  b.mat(sea ? 'metal-painted' : 'wood-dark', sea ? '#0e4f7a' : undefined).box(w - 3, 1.9, 0.6, { y: 4 });
  if (b.lod === 2) return;
  b.sign(name, w - 4, 1.4, { y: 4.25, z: -0.33, background: sea ? '#0e4f7a' : '#3d5a24', color: sea ? '#bdf0ff' : '#ffe9a0', glow: 1 });
  b.sign(name, w - 4, 1.4, { y: 4.25, z: 0.33, ry: Math.PI, background: sea ? '#0e4f7a' : '#3d5a24', color: '#ffffff', glow: 1 });
  b.mat('steel');
  for (let x = -5.6; x <= 5.7; x += 1.6) b.box(0.3, 1.05, 0.9, { x }).collideBox(0.3, 2, 0.9, { x });
  if (sea) {
    // Fish leaping over the sign.
    for (const [x, y, s] of [[-3, 7, 1], [1, 7.6, 1.4], [4, 6.8, 0.8]] as const) {
      b.mat('paint', '#2f9ad0').at({ x, y, s }, () => b.sphere(0.6, { squash: 0.55 }).tri([0.5, 0.3, 0], [1.3, 0.9, 0], [1.3, -0.2, 0]).tri([1.3, -0.2, 0], [1.3, 0.9, 0], [0.5, 0.3, 0]));
    }
  } else {
    // Two giraffes look over the sign.
    for (const x of [-3, 3]) {
      b.mat('paint', '#d9a23a').at({ x, y: 5.9, z: 0, rz: x > 0 ? 0.25 : -0.25 }, () => b.box(0.35, 2.2, 0.3).box(0.9, 0.45, 0.35, { y: 2.1, x: x > 0 ? -0.25 : 0.25, round: 0.15 }).box(0.08, 0.35, 0.08, { y: 2.5 }));
    }
  }
  b.anchor('door.main', [0, 0, -3], Math.PI);
}

/** Amphitheatre-like ring of paving round a square stage, for squares and parks. */
export function bandstand(b: ModelBuilderApi, opts: { r?: number } = {}): void {
  const { r = 4 } = opts, ring = ringPlan(r, r, r - 0.01, { blockLength: 0, cornerCuts: 3 });
  b.mat('plaza-stone').cylinder(r, 0.6, { segments: 16 }).collideCylinder(r, 0.6);
  b.mat('copper-green').dome(r + 0.5, { y: 3.8, rise: 1.6, segments: 16 });
  if (b.lod === 2) return;
  for (const s of ring.segments) {
    const q = at(ring.r, s.a, -0.3, 0);
    b.mat('iron-black').cylinder(0.08, 3.3, { x: q[0], y: 0.6, z: q[2], segments: 6 });
    onWall(b, ring, s, 0.3, (len) => b.mat('iron-black').box(len, 0.25, 0.12, { y: 3.65 }));
  }
}
