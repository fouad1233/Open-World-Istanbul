import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { PARK_GREEN, far, leg, pick, plate, rod } from './shapes.ts';

export interface BenchOptions {
  /** Length, metres. */
  w?: number;
  color?: string;
  frame?: string;
}

/** Slats of a seat: `[z, y, tilt]` of every slat, long side along x. */
function slats(b: ModelBuilderApi, w: number, at: ReadonlyArray<readonly [z: number, y: number, tilt: number]>, size: Vec2 = [0.085, 0.032]): void {
  for (const [z, y, tilt] of at) b.at({ y, z, rx: tilt }, (c) => c.box(w, size[1], size[0], { y: -size[1] / 2, bevel: c.detail ? 0.006 : 0 }));
}
const SEAT: ReadonlyArray<readonly [number, number, number]> = [[-0.21, 0.43, 0.12], [-0.11, 0.42, 0], [-0.01, 0.415, 0], [0.09, 0.42, 0]];
const BACK: ReadonlyArray<readonly [number, number, number]> = [[0.2, 0.56, -1.36], [0.222, 0.67, -1.36], [0.245, 0.78, -1.36]];
const low = (b: ModelBuilderApi, w: number, d: number, mat: string, tint?: string, back = true): boolean => {
  if (b.lod === 0) return false;
  b.mat(mat, tint).box(w, 0.06, d, { y: 0.38 });
  if (back) b.at({ y: 0.45, z: d / 2 - 0.05, rx: 0.2 }, (c) => c.box(w, 0.38, 0.04));
  if (b.lod === 1) for (const x of [-1, 1]) b.box(0.06, 0.38, d * 0.8, { x: x * (w / 2 - 0.15), skip: 'bt' });
  return true;
};

/** Classic park bench: cast-iron scroll sides, wooden slats. */
export function ironBench(b: ModelBuilderApi, o: BenchOptions = {}): void {
  const { w = 1.8, color = '#8a5a34', frame = '#1f2624' } = o;
  b.collideBox(w, 0.45, 0.55).collideBox(w, 0.42, 0.12, { y: 0.45, z: 0.24 });
  if (low(b, w, 0.55, 'wood-dark', color)) return;
  b.mat('wood-dark', color);
  slats(b, w, SEAT);
  slats(b, w, BACK);
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) b.at(x, 0, 0, (c) => {
    c.mat('iron-black', frame);
    rod(c, [[0, 0.01, -0.3], [0, 0.12, -0.24], [0, 0.4, -0.26]], 0.02); rod(c, [[0, 0.01, 0.3], [0, 0.14, 0.2], [0, 0.4, 0.14], [0, 0.84, 0.285]], 0.02);
    rod(c, [[0, 0.38, -0.27], [0, 0.37, 0.14]], 0.018); rod(c, [[0, 0.4, -0.26], [0, 0.6, -0.26], [0, 0.64, -0.2], [0, 0.62, 0], [0, 0.66, 0.2]], 0.018);
    rod(c, [[0, 0.12, -0.24], [0, 0.22, -0.06], [0, 0.14, 0.2]], 0.013, 5);
    for (const z of [-0.3, 0.3]) c.box(0.07, 0.02, 0.09, { z });
  });
}

/** Bench of the Bosphorus shore: massive wooden planks on two concrete feet. */
export function shoreBench(b: ModelBuilderApi, o: BenchOptions = {}): void {
  const { w = 2, color = '#a5734a', frame = '#c4c0b6' } = o;
  b.collideBox(w, 0.45, 0.6).collideBox(w, 0.42, 0.12, { y: 0.45, z: 0.27 });
  if (low(b, w, 0.6, 'wood-dark', color)) return;
  b.mat('concrete', frame);
  const side: Vec2[] = [[-0.27, 0], [0.27, 0], [0.36, 0.84], [0.27, 0.86], [0.17, 0.4], [-0.27, 0.36]];
  for (const x of [-w / 2 + 0.24, w / 2 - 0.24]) b.at({ x, ry: Math.PI / 2 }, (c) => plate(c, side, -0.06, 0.12));
  b.mat('wood-dark', color);
  slats(b, w, [[-0.2, 0.43, 0.06], [-0.055, 0.42, 0.06], [0.09, 0.41, 0.06]], [0.13, 0.045]);
  slats(b, w, [[0.2, 0.58, -1.37], [0.235, 0.74, -1.37]], [0.13, 0.04]);
}

/** Plain municipal bench without a back: steel frame, green or wooden planks. */
export function flatBench(b: ModelBuilderApi, o: BenchOptions = {}): void {
  const { w = 1.6, color = '#9a6b41', frame = '#3b4045' } = o;
  b.collideBox(w, 0.45, 0.42);
  if (low(b, w, 0.42, 'wood-dark', color, false)) return;
  b.mat('wood-dark', color);
  slats(b, w, [-0.16, -0.055, 0.055, 0.16].map((z) => [z, 0.45, 0] as const), [0.095, 0.04]);
  b.mat('metal-painted', frame);
  for (const x of [-w / 2 + 0.16, w / 2 - 0.16]) { b.box(0.06, 0.03, 0.4, { x, y: 0.38 }); leg(b, x, -0.16, 0.38, 0.05); leg(b, x, 0.16, 0.38, 0.05); b.box(0.06, 0.03, 0.4, { x }); }
}

/** Marble slab on two blocks: courtyards of mosques, old squares. */
export function stoneBench(b: ModelBuilderApi, o: BenchOptions & { mat?: string } = {}): void {
  const { w = 1.7, mat = 'marble', color } = o;
  b.collideBox(w, 0.45, 0.5);
  if (far(b, mat, color, w, 0.45, 0.5)) return;
  b.mat(mat, color).box(w, 0.12, 0.5, { y: 0.33, bevel: b.detail ? 0.02 : 0 });
  for (const x of [-w / 2 + 0.28, w / 2 - 0.28]) b.box(0.2, 0.33, 0.4, { x, skip: 'tb', taper: [1, 0.9] });
}

/** Round bench about a tree: wooden slats on a steel ring, inner radius 0.6 m. */
export function treeBench(b: ModelBuilderApi, o: { r?: number; color?: string } = {}): void {
  const { r = 1.1, color = '#8f6239' } = o, sides = 8;
  b.ring(sides, r - 0.21, (c) => c.collideBox(0.82 * r, 0.45, 0.42));
  if (b.lod === 2) return void b.mat('wood-dark', color).ring(sides, r - 0.21, (c) => c.box(0.82 * r, 0.08, 0.42, { y: 0.37 }));
  b.ring(sides, 0, (c) => {
    const k = Math.tan(Math.PI / sides);
    c.mat('wood-dark', color);
    for (let i = 0; i < (b.detail ? 4 : 1); i++) {
      const [near, wide] = b.detail ? [r - 0.1 * i, 0.09] : [r, 0.42], back = near - wide, y = 0.45;
      c.extrude([[near * k - 0.004, -near], [back * k - 0.004, -back], [-back * k + 0.004, -back], [-near * k + 0.004, -near]], 0.035, { y: y - 0.035 });
    }
    c.mat('metal-painted', '#2b3033').box(0.045, 0.41, 0.045, { z: -r + 0.08, skip: 'tb' });
    if (c.detail) c.box(0.045, 0.41, 0.045, { z: -r + 0.36, skip: 'tb' }).box(0.045, 0.04, 0.36, { y: 0.37, z: -r + 0.21 });
  });
}

/** Low wall of light concrete with a wooden seat on it, as on the rebuilt squares of Taksim and Beşiktaş. */
export function plazaBench(b: ModelBuilderApi, o: BenchOptions = {}): void {
  const { w = 3, color = '#a5764c', frame = '#d2cec4' } = o;
  b.collideBox(w, 0.46, 0.62);
  if (far(b, 'concrete', frame, w, 0.46, 0.62)) return;
  b.mat('concrete', frame).box(w, 0.36, 0.6, { y: 0.05, bevel: b.detail ? 0.015 : 0 }).mat('black').box(w - 0.1, 0.05, 0.5, { skip: 'tb' });
  b.mat('wood-dark', color);
  if (!b.detail) return void b.box(w * 0.72, 0.05, 0.58, { y: 0.41, x: w * 0.1, skip: 'b' });
  slats(b, w * 0.72, [-0.24, -0.12, 0, 0.12, 0.24].map((z) => [z, 0.465, 0] as const), [0.105, 0.045]);
}

/** Plastic seats on a steel beam: bus stations, piers. */
export function seatRow(b: ModelBuilderApi, o: { seats?: number; color?: string } = {}): void {
  const { seats = 3, color = '#23577f' } = o, w = seats * 0.54;
  b.collideBox(w, 0.45, 0.5);
  if (far(b, 'plastic', color, w, 0.4, 0.45, 0.4)) return;
  b.mat('steel').box(w, 0.05, 0.06, { y: 0.36, z: 0.04 });
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) b.box(0.05, 0.36, 0.06, { x, z: 0.04, skip: 'tb' }).box(0.05, 0.03, 0.5, { x });
  b.mat('plastic', color).repeat(seats, [0.54, 0, 0], (c) => c.at({ x: -w / 2 + 0.27 }, (d) => {
    d.box(0.47, 0.035, 0.44, { y: 0.42, z: -0.03, bevel: b.detail ? 0.012 : 0 });
    d.at({ y: 0.45, z: 0.19, rx: 0.16 }, (e) => e.box(0.47, 0.4, 0.03, { bevel: b.detail ? 0.012 : 0 }));
  }));
}

/** Sitting places along a bench: people look to -Z, the hips stand 0.45 m high. */
const seated = (n: number, step: number, z = -0.05, y = 0.45): PropDef['spots'] => Array.from({ length: n }, (_, i) => ({ position: [(i - (n - 1) / 2) * step, y, z] as Vec3, yaw: 0, pose: 'sit' as const, kind: 'seat' }));

export const SEATS: PropSet = {
  'bench-iron': { about: 'park bench with cast-iron sides, 1.8 m', build: (b) => ironBench(b), spots: seated(3, 0.56), breaksAt: 7, mass: 65, tags: ['seat', 'park'] },
  'bench-iron-green': { about: 'park bench painted municipal green, 1.8 m', build: (b) => ironBench(b, { color: '#2f6b4c', frame: PARK_GREEN }), spots: seated(3, 0.56), breaksAt: 7, mass: 65, tags: ['seat', 'park'] },
  'bench-shore': { about: 'bench of the Bosphorus shore on concrete feet, 2 m', build: (b) => shoreBench(b), spots: seated(3, 0.6), breaksAt: 11, mass: 190, tags: ['seat', 'coast'] },
  'bench-painted': { about: 'planks painted red, blue or green on concrete feet, 1.9 m; the neighbourhood bench', build: (b, { seed }) => shoreBench(b, { w: 1.9, color: pick(['#8f2f2b', '#2b4a86', '#2f6b4c'], seed) }), spots: seated(3, 0.58), breaksAt: 11, mass: 180, tags: ['seat'] },
  'bench-flat': { about: 'bench without a back, 1.6 m', build: (b) => flatBench(b), spots: seated(2, 0.7, 0), breaksAt: 6, mass: 45, tags: ['seat'] },
  'bench-stone': { about: 'marble bench of courtyards, 1.7 m', build: (b) => stoneBench(b), spots: seated(2, 0.75, 0), breaksAt: 15, mass: 320, tags: ['seat', 'historic'] },
  'bench-tree': { about: 'round bench about a tree, 2.2 m across, open in the middle', build: (b) => treeBench(b), spots: Array.from({ length: 6 }, (_, i) => { const a = (i * Math.PI) / 3; return { position: [-0.92 * Math.sin(a), 0.45, -0.92 * Math.cos(a)] as Vec3, yaw: a, pose: 'sit' as const, kind: 'seat' }; }), breaksAt: 12, mass: 160, tags: ['seat', 'park'] },
  'bench-plaza': { about: 'concrete wall with a wooden seat, 3 m', build: (b) => plazaBench(b), spots: seated(4, 0.6, 0, 0.47), tags: ['seat', 'square'] },
  'seat-row': { about: 'three plastic seats on a beam', build: (b) => seatRow(b), spots: seated(3, 0.54, -0.05, 0.46), breaksAt: 7, mass: 40, tags: ['seat', 'transit'] },
};
