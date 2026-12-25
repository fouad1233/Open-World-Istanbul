/** The football pitch and what stands round it: lines, goals with nets, corner flags, boards, dugouts, players' tunnel, scoreboard. */
import type { ModelBuilderApi } from '@contracts';
import { arc, band, beam, frameLines, line, slab } from './draw.ts';

export interface PitchOptions {
  /** Along x, goals at both ends. */
  length?: number;
  width?: number;
}

/** Invented sponsors of the boards round a pitch. */
export const SPONSORS = ['LODOS ENERJİ', 'ÇINAR BANK', 'MARTI HAVAYOLLARI', 'PUSULA MOBİL', 'KIYI ÇAY', 'BOĞAZ SİGORTA', 'YAKAMOZ SU', 'FENER MARKET'];

/** Net of thin threads over a w x h rectangle standing on y = 0 in the x-y plane, seen from both sides. */
export function net(b: ModelBuilderApi, w: number, h: number, step = 0.3): void {
  if (!b.detail) return;
  const t = 0.008;
  b.mat('plastic', '#e8e8e4');
  const strip = (x0: number, y0: number, x1: number, y1: number, dx: number, dy: number): void => {
    b.quad([x0 - dx, y0 - dy, 0], [x1 - dx, y1 - dy, 0], [x1 + dx, y1 + dy, 0], [x0 + dx, y0 + dy, 0]);
    b.quad([x0 + dx, y0 + dy, 0], [x1 + dx, y1 + dy, 0], [x1 - dx, y1 - dy, 0], [x0 - dx, y0 - dy, 0]);
  };
  const nx = Math.max(1, Math.round(w / step)), ny = Math.max(1, Math.round(h / step));
  for (let i = 0; i <= nx; i++) { const x = -w / 2 + (w * i) / nx; strip(x, 0, x, h, t, 0); }
  for (let j = 1; j <= ny; j++) { const y = (h * j) / ny; strip(-w / 2, y, w / 2, y, 0, t); }
}

/** Goal with net; the mouth looks to -Z, the goal line is at z = 0. Football 7.32 x 2.44, halı saha 5 x 2. */
export function goal(b: ModelBuilderApi, w = 7.32, h = 2.44, depth = 2): void {
  if (b.lod === 2) return;
  b.mat('white');
  for (const sx of [-1, 1]) {
    b.cylinder(0.06, h, { x: (sx * w) / 2, segments: 8 }).collideCylinder(0.07, h, { x: (sx * w) / 2 });
    beam(b, [(sx * w) / 2, h, 0], [(sx * w) / 2, h, depth * 0.45], 0.035);
    beam(b, [(sx * w) / 2, h, depth * 0.45], [(sx * w) / 2, 0, depth], 0.035);
  }
  beam(b, [-w / 2, h, 0], [w / 2, h, 0], 0.06);
  beam(b, [-w / 2, 0.05, depth], [w / 2, 0.05, depth], 0.035);
  const slant = Math.hypot(depth * 0.55, h);
  b.at({ z: depth, rx: -Math.atan2(depth * 0.55, h) }, () => net(b, w, slant));
  b.at({ y: h, rx: Math.PI / 2 }, () => net(b, w, depth * 0.45));
  for (const sx of [-1, 1]) b.at({ x: (sx * w) / 2, z: depth * 0.36, ry: Math.PI / 2 }, () => net(b, depth * 0.7, h));
}

/** Striped grass with all lines, both goals and the corner flags, centred; the long side runs along x. */
export function footballPitch(b: ModelBuilderApi, opts: PitchOptions = {}): void {
  const { length = 105, width = 68 } = opts;
  const hl = length / 2, hw = width / 2;
  const stripes = b.lod === 2 ? 1 : 14, sw = (length + 6) / stripes;
  for (let i = 0; i < stripes; i++) {
    b.mat('grass', i % 2 ? '#4f8a30' : '#62a03a');
    slab(b, -hl - 3 + i * sw, -hw - 2.5, -hl - 3 + (i + 1) * sw, hw + 2.5, 0.03);
  }
  b.anchor('pitch.centre', [0, 0, 0]);
  if (b.lod === 2) return;
  b.mat('line-white');
  const y = 0.05;
  frameLines(b, 0, 0, length, width);
  line(b, 0, -hw, 0, hw, 0.12, y);
  arc(b, 0, 0, 9.15, 0, Math.PI * 2);
  band(b, 0, 0, 0, 0.18, 0, Math.PI * 2, 12);
  for (const s of [-1, 1]) {
    for (const [deep, wide] of [[16.5, 40.32], [5.5, 18.32]] as const) {
      line(b, s * (hl - deep), -wide / 2, s * (hl - deep), wide / 2, 0.12, y);
      for (const z of [-wide / 2, wide / 2]) line(b, s * hl, z, s * (hl - deep), z, 0.12, y);
    }
    band(b, s * (hl - 11), 0, 0, 0.15, 0, Math.PI * 2, 8);
    const half = Math.acos(5.5 / 9.15);
    arc(b, s * (hl - 11), 0, 9.15, s > 0 ? Math.PI - half : -half, s > 0 ? Math.PI + half : half, 0.12, 16);
    for (const t of [-1, 1]) {
      const toward = Math.atan2(t, -s);
      arc(b, s * hl, t * hw, 1, toward - Math.PI / 4, toward + Math.PI / 4, 0.12, 6);
    }
    b.at({ x: s * hl, ry: (s * Math.PI) / 2 }, () => goal(b));
    b.anchor(s > 0 ? 'goal.east' : 'goal.west', [s * hl, 0, 0], (s * Math.PI) / 2);
  }
  if (!b.detail) return;
  for (const [x, z] of [[-hl, -hw], [-hl, hw], [hl, -hw], [hl, hw]] as const) {
    b.mat('white').cylinder(0.025, 1.5, { x, z, segments: 6 });
    b.mat('line-yellow').quad([x, 1.15, z], [x + 0.45, 1.3, z], [x, 1.45, z], [x, 1.45, z]);
    b.quad([x, 1.45, z], [x + 0.45, 1.3, z], [x, 1.15, z], [x, 1.15, z]);
  }
}

/** A run of lit advertising boards from (ax, az) to (bx, bz), readable from the right of the way seen from above. */
export function adBoards(b: ModelBuilderApi, ax: number, az: number, bx: number, bz: number, opts: { from?: number; panel?: number } = {}): void {
  const { from = 0, panel = 8 } = opts;
  const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / panel)), w = len / n;
  const grounds = ['#0e3a8c', '#c22231', '#0f6b45', '#1a1c22', '#e2a312'];
  b.at({ x: (ax + bx) / 2, z: (az + bz) / 2, ry: Math.atan2(-(bz - az), bx - ax) }, () => {
    b.mat('black').box(len, 0.95, 0.2, { z: 0.12, skip: 'b' }).collideBox(len, 0.95, 0.3, { z: 0.1 });
    if (b.lod === 2) return;
    for (let i = 0; i < n; i++) {
      const k = from + i;
      b.sign(SPONSORS[k % SPONSORS.length]!, w - 0.2, 0.75, { x: -len / 2 + (i + 0.5) * w, y: 0.12, z: 0, background: grounds[k % grounds.length], color: '#ffffff', glow: 0.8 });
    }
  });
}

/** Covered bench of a team, open to -Z. */
export function dugout(b: ModelBuilderApi, opts: { colour?: string; seats?: number; id?: string } = {}): void {
  const { colour = '#b3202c', seats = 8, id = 'bench' } = opts, w = seats * 0.7;
  if (b.lod === 2) return;
  b.mat('concrete').box(w + 0.3, 0.15, 1.6, { skip: 'b' });
  b.mat('glass').box(w + 0.2, 1.7, 0.06, { y: 0.15, z: 0.72 });
  b.mat('metal-painted', colour).at({ y: 1.85, z: 0.15, rx: 0.14 }, () => b.box(w + 0.4, 0.08, 1.45));
  b.collideBox(w, 1.9, 0.2, { z: 0.72 });
  for (const sx of [-1, 1]) b.box(0.08, 1.7, 1.4, { x: (sx * w) / 2, y: 0.15, z: 0.05 });
  if (!b.detail) return;
  for (let i = 0; i < seats; i++) {
    const x = -w / 2 + 0.35 + i * 0.7;
    b.mat('leather', colour).box(0.5, 0.12, 0.5, { x, y: 0.55, z: 0.3 }).box(0.5, 0.6, 0.1, { x, y: 0.67, z: 0.55 });
    b.anchor(`${id}.${i}`, [x, 0.6, 0.25]);
  }
}

/** Extendable players' tunnel: a ribbed canopy from the stand (+Z end) towards the pitch (-Z). */
export function playersTunnel(b: ModelBuilderApi, opts: { length?: number; colour?: string } = {}): void {
  const { length = 6, colour = '#b3202c' } = opts;
  if (b.lod === 2) return;
  const n = b.detail ? 8 : 4;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI;
    const p = (a: number, z: number): [number, number, number] => [Math.cos(a) * 1.6, Math.sin(a) * 1.3 + 1.2, z];
    b.mat('plastic', i % 2 ? '#f0f0ee' : colour);
    b.quad(p(a0, -length / 2), p(a1, -length / 2), p(a1, length / 2), p(a0, length / 2));
    b.quad(p(a0, length / 2), p(a1, length / 2), p(a1, -length / 2), p(a0, -length / 2));
  }
  b.mat('plastic', colour);
  for (const sx of [-1, 1]) {
    b.box(0.1, 1.2, length, { x: sx * 1.6, skip: 'b' }).collideBox(0.2, 2.2, length, { x: sx * 1.65 });
  }
}

export interface ScoreboardOptions {
  home?: string;
  away?: string;
  score?: string;
  w?: number;
}

/** Big screen showing to -Z, bottom edge at y = 0. */
export function scoreboard(b: ModelBuilderApi, opts: ScoreboardOptions = {}): void {
  const { home = 'EV SAHİBİ', away = 'KONUK', score = '0 - 0', w = 16 } = opts, h = w * 0.42;
  b.mat('black').box(w + 0.6, h + 0.6, 0.7, { y: -0.3, z: 0.4 });
  if (b.lod === 2) return;
  b.sign(score, w * 0.5, h * 0.55, { y: h * 0.4, z: 0, background: '#07090d', color: '#ffd23a', glow: 1 });
  b.sign(home, w * 0.46, h * 0.28, { x: w * 0.27, y: h * 0.05, z: 0, background: '#07090d', color: '#ffffff', glow: 1 });
  b.sign(away, w * 0.46, h * 0.28, { x: -w * 0.27, y: h * 0.05, z: 0, background: '#07090d', color: '#ffffff', glow: 1 });
}
