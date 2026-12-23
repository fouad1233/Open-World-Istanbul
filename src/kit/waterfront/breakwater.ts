import type { ModelBuilderApi, Vec3 } from '@contracts';
import { moleLight } from './lighthouse.ts';
import { many, shoreBoxes, shoreLine, type Shore } from './shore.ts';
import { quayWall } from './quay.ts';

/** One boulder of about 1 m, flat-sided, foot at y = -0.3; four shapes by `shape`. */
export function boulder(b: ModelBuilderApi, o: { size?: number; shape?: number; color?: string } = {}): void {
  const { size = 1, shape = 0, color = '#8f8878' } = o, n = b.detail ? 8 : 5, rings = b.detail ? 4 : 3, p: number[] = [], tri: number[] = [];
  p.push(0, -0.36, 0);
  for (let k = 0; k < rings; k++) for (let i = 0; i < n; i++) {
    // A rounded block, not a ball: quarried stone has faces.
    const v = ((k + 0.75) / (rings + 0.5)) * Math.PI, a = ((i + 0.3 * Math.sin(shape * 2 + i)) / n) * Math.PI * 2, d = [Math.sin(v) * Math.cos(a), -Math.cos(v), Math.sin(v) * Math.sin(a)] as const;
    const r = (0.44 / (d[0] ** 4 + d[1] ** 4 + d[2] ** 4) ** 0.25) * (1 + 0.09 * Math.sin(i * 2.4 + k * 1.9 + shape * 2.1));
    p.push(d[0] * r * 1.2, d[1] * r * 0.82, d[2] * r);
  }
  p.push(0, 0.35, 0);
  const at = (k: number, i: number): number => 1 + k * n + (i % n), top = 1 + rings * n;
  for (let i = 0; i < n; i++) { tri.push(0, at(0, i), at(0, i + 1), top, at(rings - 1, i + 1), at(rings - 1, i)); for (let k = 1; k < rings; k++) tri.push(at(k - 1, i), at(k, i + 1), at(k - 1, i + 1), at(k - 1, i), at(k, i), at(k, i + 1)); }
  b.mat('rock', color).at({ s: size }, (c) => c.mesh(p, tri, { smooth: false }));
}

/** Concrete tetrapod, `size` = height in metres, centre at the origin. */
export function tetrapod(b: ModelBuilderApi, o: { size?: number; color?: string } = {}): void {
  const { size = 1.8, color = '#aaa79c' } = o, l = size * 0.62, r = size * 0.21, n = b.detail ? 9 : 5;
  b.mat('concrete', color);
  const leg = (c: ModelBuilderApi): void => void c.cylinder(r * 1.12, l * 0.94, { segments: n, top: r * 0.78, caps: false }).cylinder(r * 0.78, l * 0.06, { y: l * 0.94, segments: n, top: r * 0.62 });
  b.at({ y: 0 }, leg);
  for (let i = 0; i < 3; i++) b.at({ ry: (i * Math.PI * 2) / 3 }, (c) => c.at({ rx: 1.911 }, leg));
}

export interface ArmourOptions {
  kind?: 'rock' | 'tetrapod' | 'both';
  /** Height of the crest above the water and depth below it. */
  sea?: number;
  depth?: number;
  /** Metres out per metre down. */
  slope?: number;
  /** Size of one stone or tetrapod. */
  size?: number;
  color?: string;
}

/** Slope of boulders or tetrapods in front of an edge, from its crest (y = 0) down into the sea. */
export function rockArmour(b: ModelBuilderApi, line: Shore = 24, o: ArmourOptions = {}): void {
  const { kind = 'rock', sea = 2, depth = 1.6, slope = 1.4, size = kind === 'rock' ? 1.5 : 2, color = '#8f8878' } = o, edge = shoreLine(line), h = sea + depth, out = h * slope;
  b.mat('rock', '#5d584d'); edge.sweep(b, [[0, -h], [out, -h], [0.4, -0.35], [0, -0.35]]);
  shoreBoxes(b, edge, [0, out * 0.35], [-h, -h * 0.15]); shoreBoxes(b, edge, [out * 0.35, out * 0.7], [-h, -h * 0.5]);
  if (b.lod === 2) return;
  const big = b.lod === 1 ? 1.7 : 1, step = size * big * 0.86, rows = Math.max(2, Math.round((out + 0.6) / (step * 0.85))), along = Math.max(2, Math.round(edge.length / step));
  const stones: Array<{ x: number; y: number; z: number; ry: number; s: number }>[] = [[], [], [], [], []];
  for (let k = 0; k < rows; k++) for (let i = 0; i < along; i++) {
    const t = (k + b.random(0.1, 0.7)) / rows, p = edge.at(((i + (k % 2) * 0.5 + b.random(0.2, 0.8)) / (along + 0.5)) * edge.length, t * out + 0.2, -t * h + b.random(-0.15, 0.2) * size);
    const tetra = kind === 'tetrapod' || (kind === 'both' && t > 0.35);
    stones[tetra ? 4 : Math.floor(b.random(0, 3.99))]!.push({ x: p[0], y: p[1], z: p[2], ry: b.random(0, 6.28), s: (tetra ? b.random(0.94, 1.06) : b.random(0.7, 1.25)) * big });
  }
  const tilt = [[0.3, 0.2], [1.2, 0.4], [-0.6, 0.9]] as const;
  if (b.lod === 0) {
    stones.slice(0, 4).forEach((list, shape) => { if (list.length) b.instances(list, (c) => boulder(c, { size, shape, color: ['#8f8878', '#9b9382', '#837d70', '#a29a87'][shape] })); });
    tilt.forEach(([rx, rz], i) => { const list = stones[4]!.filter((_, k) => k % 3 === i); if (list.length) b.instances(list, (c) => c.at({ rx, rz }, (e) => tetrapod(e, { size }))); });
  } else stones.forEach((list, shape) => { for (const p of list) b.at(p, (c) => (shape < 4 ? boulder(c, { size, shape, color }) : c.at({ rx: tilt[0][0], rz: tilt[0][1] }, (e) => tetrapod(e, { size })))); });
}

export interface BreakwaterOptions extends ArmourOptions {
  /** Width of the walkway on top. */
  width?: number;
  /** Height of the parapet at the sea side; 0 = none. */
  wall?: number;
  /** Harbour light at the end of the line. */
  light?: 'red' | 'green' | 'none';
}

/** Breakwater along a line (sea on the right, harbour on the left): walkway, wave wall, armour, quay on the lee side, light at the end. */
export function breakwater(b: ModelBuilderApi, line: Shore = 60, o: BreakwaterOptions = {}): void {
  const { width = 5, wall = 1.1, light = 'red', sea = 2.2 } = o, edge = shoreLine(line), back = edge.path({ x: -width }).reverse();
  b.mat('concrete', '#b1ada2'); edge.sweep(b, [[-width, -0.5], [0, -0.5], [0, 0], [-width, 0]]);
  shoreBoxes(b, edge, [-width, 0], [-sea - 1, 0]);
  if (wall) { b.mat('concrete', '#a5a196'); edge.sweep(b, [[-0.9, 0], [0, 0], [0, wall], [-0.55, wall]]); shoreBoxes(b, edge, [-0.8, 0], [0, wall]); }
  rockArmour(b, edge, { ...o, sea });
  quayWall(b, back, { style: 'concrete', sea, depth: 2, bollards: 10, ladders: 30, width: 0.8, bollard: 'horn' });
  if (b.detail) { b.mat('concrete', '#8b877d'); many(b, edge.places(6, { x: -width / 2, y: 0.002, ends: false }), (c) => c.box(width - 1.2, 0.006, 0.04), 1); }
  // Round head with armour all round.
  const end = edge.length, r = width / 2 + 0.6, c0 = edge.at(end, -width / 2), yaw = edge.yaw(end);
  b.at({ x: c0[0], y: c0[1], z: c0[2], ry: yaw }, (c) => {
    c.mat('concrete', '#b1ada2').cylinder(r, sea + 1.5, { y: -sea - 1.5, segments: b.detail ? 24 : 8 }).collideCylinder(r, sea + 1.5, { y: -sea - 1.5 });
    const arc: Vec3[] = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI; return [Math.cos(a) * r, 0, -Math.sin(a) * r]; });
    c.at({}, (e) => rockArmour(e, arc, { ...o, sea, size: o.size }));
    if (light !== 'none') moleLight(c, { color: light });
  });
}

/** Rocks lying loose along a natural shore, about `count` in a band `w` x `d`. */
export function shoreRocks(b: ModelBuilderApi, o: { w?: number; d?: number; count?: number; size?: number } = {}): void {
  const { w = 16, d = 4, count = 34, size = 1.1 } = o;
  if (b.lod === 2) return;
  for (let i = 0; i < count; i++) { const s = size * b.random(0.4, 1.4); b.at({ x: b.random(-w / 2, w / 2), y: s * 0.1, z: b.random(-d / 2, d / 2), ry: b.random(0, 6) }, (c) => { boulder(c, { size: s, shape: i % 4, color: i % 3 ? '#8a8474' : '#75705f' }); if (s > 0.9) c.collide({ shape: 'sphere', center: [0, 0, 0], radius: s * 0.5 }); }); }
}
