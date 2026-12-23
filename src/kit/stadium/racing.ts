/** Horse and motor racing: grandstand, horse track, kerbs, tyre walls, barriers, pit building, start gantry, marshals' posts. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { band, beam, fence, line, slab } from './draw.ts';
import { SPONSORS } from './pitch.ts';

export interface GrandstandOptions {
  length?: number;
  rows?: number;
  colour?: string;
  roof?: boolean;
}

/** Straight stand facing -Z, first row at z = 0, climbing towards +z. */
export function grandstand(b: ModelBuilderApi, opts: GrandstandOptions = {}): void {
  const { length = 40, rows = 10, colour = '#b3202c', roof = true } = opts, rise = 0.45, depth = rows * 0.8;
  const top = 1 + rows * rise, hl = length / 2;
  const quad = (z0: number, y0: number, z1: number, y1: number): void => { b.quad([-hl, y0, z0], [-hl, y1, z1], [hl, y1, z1], [hl, y0, z0]); };
  b.collideBox(length, 1.4, 0.4, { z: 0.2 }).collideBox(length, top, 0.6, { z: depth + 0.3 });
  b.collide({ shape: 'mesh', positions: Float32Array.from([-hl, 1, 0, -hl, top, depth, hl, top, depth, hl, 1, 0]), indices: Uint32Array.from([0, 1, 2, 0, 2, 3]) });
  b.mat('concrete', '#c6c3ba'); quad(0, 0, 0, 1);
  if (b.lod > 0) { b.mat('plastic', colour); quad(0, 1, depth, top); }
  else {
    for (let k = 0; k < rows; k++) {
      const z = k * 0.8, y = 1 + k * rise;
      b.mat('concrete', '#9d9a92'); quad(z, y, z, y + rise); quad(z, y + rise, z + 0.8, y + rise);
      b.mat('plastic', k % 4 === 3 ? '#e9e9e6' : colour); quad(z + 0.42, y + rise, z + 0.5, y + rise + 0.42); quad(z + 0.5, y + rise + 0.42, z + 0.72, y + rise + 0.42);
    }
  }
  b.mat('concrete', '#b9b6ae'); quad(depth, top, depth + 0.6, top); quad(depth + 0.6, top, depth + 0.6, 0);
  for (const s of [-1, 1]) {
    const x = s * hl, side: Vec3[] = [[x, 0, 0], [x, 1, 0], [x, top, depth], [x, top, depth + 0.6], [x, 0, depth + 0.6]];
    b.polygon(s < 0 ? side.reverse() : side);
  }
  b.anchor('stand.front', [0, 0, -1.5], Math.PI);
  if (!roof) return;
  const n = Math.max(2, Math.round(length / 10));
  b.mat('steel', '#e6e8e8');
  if (b.lod < 2) for (let i = 0; i <= n; i++) {
    const x = -hl + (length * i) / n;
    b.cylinder(0.16, top + 4.2, { x, z: depth + 0.4, segments: 8 });
    beam(b, [x, top + 4.2, depth + 0.4], [x, top + 3.4, 0.8], 0.1);
    beam(b, [x, top + 2.4, depth + 0.4], [x, top + 3.6, depth * 0.4], 0.07);
  }
  b.mat('corrugated', '#dfe3e5'); quad(0.4, top + 3.5, depth + 1.2, top + 4.4); quad(depth + 1.2, top + 4.3, 0.4, top + 3.4);
}

/** Red and white kerb along a path on the ground, `w` wide, lying to the right of the way. */
export function kerb(b: ModelBuilderApi, path: readonly Vec3[], opts: { w?: number; block?: number } = {}): void {
  const { w = 1, block = 1.5 } = opts;
  if (b.lod === 2) return;
  let n = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const p = path[i]!, q = path[i + 1]!, len = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const count = Math.max(1, Math.round(len / block)), rx = (-(q[2] - p[2]) / len) * w, rz = ((q[0] - p[0]) / len) * w;
    for (let k = 0; k < count; k++, n++) {
      const at = (u: number, side: number, y: number): Vec3 => [p[0] + (q[0] - p[0]) * u + rx * side, p[1] + y, p[2] + (q[2] - p[2]) * u + rz * side];
      const u0 = k / count, u1 = (k + 1) / count;
      b.mat(n % 2 ? 'line-white' : 'plastic', n % 2 ? undefined : '#d5241f');
      b.quad(at(u0, 0, 0.03), at(u1, 0, 0.03), at(u1, 0.5, 0.09), at(u0, 0.5, 0.09));
      b.quad(at(u0, 0.5, 0.09), at(u1, 0.5, 0.09), at(u1, 1, 0.03), at(u0, 1, 0.03));
    }
  }
}

export type BarrierKind = 'concrete' | 'water' | 'tyres' | 'fence';

/** Barrier of a street race or a track along a path: concrete blocks, filled plastic, tyre stacks or crowd fences; with collision. */
export function raceBarrier(b: ModelBuilderApi, path: readonly Vec3[], opts: { kind?: BarrierKind; sponsors?: boolean } = {}): void {
  const { kind = 'concrete', sponsors = false } = opts;
  const unit = kind === 'tyres' ? 0.7 : 2;
  let n = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const p = path[i]!, q = path[i + 1]!, len = Math.hypot(q[0] - p[0], q[2] - p[2]);
    b.at({ x: (p[0] + q[0]) / 2, y: p[1], z: (p[2] + q[2]) / 2, ry: Math.atan2(-(q[2] - p[2]), q[0] - p[0]) }, () => {
      const h = kind === 'fence' ? 1.1 : kind === 'tyres' ? 0.9 : 1;
      b.collideBox(len, h, 0.6);
      if (b.lod === 2) return;
      const count = Math.max(1, Math.round(len / unit)), w = len / count;
      for (let k = 0; k < count; k++, n++) {
        const x = -len / 2 + (k + 0.5) * w;
        if (kind === 'concrete') b.mat('concrete', '#c9c6bd').box(w - 0.04, 0.3, 0.62, { x, skip: 'b' }).box(w - 0.04, 0.7, 0.4, { x, y: 0.3, taper: [1, 0.45], skip: 'b' });
        else if (kind === 'water') b.mat('plastic', n % 2 ? '#e8e6e0' : '#e2561c').box(w - 0.08, 0.95, 0.5, { x, taper: [0.94, 0.5], skip: 'b' });
        else if (kind === 'tyres') {
          for (let y = 0; y < (b.detail ? 3 : 1); y++) b.mat(y === 1 && n % 3 === 0 ? 'plastic' : 'rubber', y === 1 && n % 3 === 0 ? '#e8e6e0' : undefined).cylinder(w / 2, b.detail ? 0.29 : 0.9, { x, y: y * 0.3, segments: 9 });
        } else {
          b.mat('steel').box(w - 0.1, 0.05, 0.05, { x, y: 1.05 }).box(w - 0.1, 0.05, 0.05, { x, y: 0.2 });
          if (b.detail) for (let v = 0; v < 12; v++) b.box(0.025, 0.85, 0.025, { x: x - w / 2 + 0.1 + (v * (w - 0.2)) / 11, y: 0.22, skip: 'tb' });
          for (const e of [-1, 1]) b.box(0.05, 1.05, 0.05, { x: x + e * (w / 2 - 0.06) }).box(0.08, 0.05, 0.6, { x: x + e * (w / 2 - 0.06) });
        }
      }
      if (sponsors && b.lod === 0 && len > 4) b.sign(SPONSORS[i % SPONSORS.length]!, Math.min(6, len - 0.4), 0.55, { y: 0.35, z: -0.34, background: '#0e3a8c', color: '#ffffff', glow: 0.5 });
    });
  }
}

/** Marshals' post: raised cabin with a flag and an orange roof; the track is at -Z. */
export function marshalPost(b: ModelBuilderApi): void {
  b.collideBox(2.4, 1, 1.8);
  b.mat('concrete').box(2.4, 1, 1.8, { skip: 'b' });
  if (b.lod === 2) return;
  b.mat('steel');
  for (const x of [-1.1, 1.1]) for (const z of [-0.8, 0.8]) b.box(0.08, 2.1, 0.08, { x, y: 1, z });
  b.mat('plastic', '#ef7b21').box(2.7, 0.15, 2.1, { y: 3.1 }).box(2.4, 0.9, 0.05, { y: 1, z: 0.88 });
  b.mat('steel').box(2.4, 0.06, 0.06, { y: 2, z: -0.88 });
  b.mat('fabric', '#e2b32c').at({ x: 1.6, y: 2.2, z: -0.8 }, () => b.card(0.8, 0.6, { wave: 0.1 }));
  b.anchor('npc.marshal', [0, 1, 0]);
}

/** Gantry over the start line with five pairs of red lamps; spans `width` along x, drivers come from +z. */
export function startGantry(b: ModelBuilderApi, opts: { width?: number; label?: string } = {}): void {
  const { width = 16, label = 'BAŞLANGIÇ  •  BİTİŞ' } = opts, hw = width / 2;
  b.mat('steel');
  for (const s of [-1, 1]) {
    for (const z of [-0.3, 0.3]) b.box(0.18, 6.6, 0.18, { x: s * hw, z });
    b.collideBox(0.4, 6.6, 0.8, { x: s * hw });
  }
  for (const y of [5.4, 6.5]) for (const z of [-0.3, 0.3]) beam(b, [-hw, y, z], [hw, y, z], 0.09);
  if (b.detail) for (let x = -hw; x < hw - 0.1; x += width / 16) beam(b, [x, 5.4, 0.3], [x + width / 16, 6.5, 0.3], 0.04);
  if (b.lod === 2) return;
  b.sign(label, width * 0.6, 0.9, { y: 5.5, z: 0.42, ry: Math.PI, background: '#14161a', color: '#ffffff', glow: 1 });
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.9;
    b.mat('black').box(0.55, 1.05, 0.3, { x, y: 4.25, z: 0.1 }).mat('led-red');
    for (const y of [4.38, 4.85]) b.box(0.28, 0.28, 0.06, { x, y, z: 0.28 });
  }
  b.anchor('start.line', [0, 0, 0]);
}

/** Pit building: open garages towards -Z, glazed lounge on top, roof terrace. */
export function pitBuilding(b: ModelBuilderApi, opts: { bays?: number; name?: string } = {}): void {
  const { bays = 8, name = 'BOĞAZ YARIŞ PARKI' } = opts, bw = 6, w = bays * bw, d = 12;
  b.collideBox(w, 8.6, d - 3, { z: 1.5 });
  b.mat('concrete', '#d9d7d0').box(w, 4.2, d - 3, { z: 1.5, skip: 'b' });
  b.mat('window').box(w, 3.4, d - 2, { y: 4.2, z: 0.5 });
  b.mat('stucco-white').box(w + 1, 0.5, d + 2, { y: 7.6, z: -0.5 }).box(w + 0.4, 0.35, d, { y: 4.2 });
  if (b.lod === 2) return;
  for (let i = 0; i < bays; i++) {
    const x = -w / 2 + (i + 0.5) * bw;
    b.mat('black').quad([x + 2.4, 0, -3.02], [x - 2.4, 0, -3.02], [x - 2.4, 3.4, -3.02], [x + 2.4, 3.4, -3.02]);
    b.sign(`${i + 1}`, 1, 0.6, { x, y: 3.5, z: -3.05, background: '#d5241f', color: '#ffffff', glow: 1 });
    b.mat('concrete', '#c9c6bd').box(0.4, 4.2, 3, { x: x - bw / 2, z: -4.5 });
    b.anchor(`pit.${i}`, [x, 0, -7]);
  }
  b.box(0.4, 4.2, 3, { x: w / 2, z: -4.5 });
  b.sign(name, Math.min(w * 0.6, 22), 1.3, { y: 8.2, z: -7.55, background: '#14161a', color: '#ffd23a', glow: 1 });
}

/** Horse racing course: sand and turf oval with white rails, finishing post and the stand on the -Z straight. */
export function horseTrack(b: ModelBuilderApi, opts: { straight?: number; radius?: number; width?: number; stand?: number } = {}): void {
  const { straight = 300, radius = 90, width = 22, stand = 90 } = opts, half = straight / 2, inner = radius - width, turf = inner + width * 0.55;
  const ring = (r0: number, r1: number, y: number): void => {
    for (const s of [-1, 1]) {
      slab(b, -half, s > 0 ? r0 : -r1, half, s > 0 ? r1 : -r0, y);
      band(b, s * half, 0, r0, r1, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5, 36, y);
    }
  };
  b.mat('sand', '#c9a878'); ring(turf, radius, 0.03);
  b.mat('grass', '#5c9a38'); ring(inner, turf, 0.035);
  b.mat('grass', '#6f9a48'); slab(b, -half, -inner, half, inner, 0.015);
  for (const s of [-1, 1]) band(b, s * half, 0, 0, inner, s > 0 ? -Math.PI / 2 : Math.PI / 2, s > 0 ? Math.PI / 2 : Math.PI * 1.5, 36, 0.015);
  if (b.lod === 2) return;
  for (const r of [inner, radius]) {
    const path: Vec3[] = [];
    for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + (i / 24) * Math.PI; path.push([half + Math.cos(a) * r, 1.1, -Math.sin(a) * r]); }
    for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 + (i / 24) * Math.PI; path.push([-half + Math.cos(a) * r, 1.1, -Math.sin(a) * r]); }
    b.mat('white').tube(path, 0.07, { closed: true, segments: 4 });
    if (b.detail) b.along(path, 4, (c) => c.box(0.08, 1.1, 0.08, { y: -1.1, skip: 'tb' }), { closed: true });
  }
  b.mat('line-white'); line(b, half * 0.5, -radius, half * 0.5, -inner, 0.3, 0.05);
  b.mat('plastic', '#d5241f').cylinder(0.12, 4, { x: half * 0.5, z: -inner + 1, segments: 8 }).sphere(0.45, { x: half * 0.5, y: 4, z: -inner + 1, segments: 10 });
  if (stand > 0) b.at({ z: -radius - 6, ry: Math.PI }, () => grandstand(b, { length: stand, rows: 16, colour: '#14532d' }));
  fence(b, -half, -radius - 2, half, -radius - 2, { h: 1.2, mesh: 0, post: 6 });
}
