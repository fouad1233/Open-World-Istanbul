import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import type { PropSet } from '../types.ts';
import { circle, curve, far, rod } from './shapes.ts';

const BRONZE = '#6e5a3c', VERDIGRIS = '#5f8573';
type Slice = readonly [y: number, rx: number, rz: number, x?: number, z?: number];

/** Body of oval slices from bottom to top: coats, chests, heads. */
function oval(b: ModelBuilderApi, slices: readonly Slice[], n = b.detail ? 12 : 6): void {
  b.at({ rx: -Math.PI / 2 }, (c) => c.loft(slices.map(([y, rx, rz, x = 0, z = 0]) => ({ z: y, outline: Array.from({ length: n }, (_, i): Vec2 => { const a = (i / n) * Math.PI * 2; return [x + rx * Math.cos(a), -z + rz * Math.sin(a)]; }) })), { smooth: true, between: n > 8 ? 1 : 0 }));
}

/** Pedestal of a monument with plinth, cornice and an inscription. */
export function pedestal(b: ModelBuilderApi, o: { w?: number; h?: number; mat?: string; text?: string; steps?: number } = {}): void {
  const { w = 1.1, h = 1.6, mat = 'marble-grey', text = '', steps = 1 } = o, bevel = b.detail ? 0.025 : 0;
  b.collideBox(w * 1.35, h, w * 1.35);
  if (far(b, mat, undefined, w * 1.1, h, w * 1.1)) return;
  b.mat(mat);
  for (let i = 0; i < steps; i++) b.box(w * 1.35 + (steps - 1 - i) * 0.6, 0.16, w * 1.35 + (steps - 1 - i) * 0.6, { y: i * 0.16, bevel });
  const y = steps * 0.16;
  b.box(w * 1.14, 0.16, w * 1.14, { y, bevel }).box(w, h - y - 0.3, w, { y: y + 0.16, taper: 0.94 }).box(w * 1.12, 0.14, w * 1.12, { y: h - 0.14, bevel });
  if (text) b.sign(text, w * 0.8, w * 0.36, { y: h * 0.5, z: -w * 0.492, background: '#5a4a35', color: '#e8d08a', font: 'serif', glow: 0 });
}

/** Head with neck, hair and nose, chin at y = 0, looking to -Z, about 0.3 m high. */
function head(b: ModelBuilderApi, beard = false): void {
  oval(b, [[-0.16, 0.085, 0.08, 0, 0.02], [-0.08, 0.055, 0.058, 0, 0.018], [0, 0.056, 0.062, 0, 0.01], [0.015, 0.05, 0.085, 0, -0.012], [0.08, 0.085, 0.105], [0.17, 0.095, 0.12], [0.25, 0.085, 0.108, 0, 0.005], [0.3, 0.04, 0.05, 0, 0.01]]);
  if (!b.detail) return;
  b.tri([0.018, 0.09, -0.1], [-0.018, 0.09, -0.1], [0, 0.1, -0.142]).tri([0.018, 0.09, -0.1], [0, 0.1, -0.142], [0, 0.165, -0.108]).tri([0, 0.1, -0.142], [-0.018, 0.09, -0.1], [0, 0.165, -0.108]);
  b.mirrorX((c) => c.box(0.02, 0.06, 0.035, { x: 0.094, y: 0.1, z: 0.01 }));
  oval(b, [[0.17, 0.1, 0.1, 0, 0.032], [0.25, 0.095, 0.105, 0, 0.022], [0.31, 0.055, 0.06, 0, 0.02]]);
  if (beard) oval(b, [[-0.07, 0.03, 0.03, 0, -0.07], [0, 0.065, 0.05, 0, -0.05], [0.055, 0.075, 0.06, 0, -0.045]], 8);
}

/** Sleeve from shoulder over elbow to wrist with a hand at the end. */
function arm(b: ModelBuilderApi, [p, q, r]: readonly [Vec3, Vec3, Vec3]): void {
  const n = b.detail ? 9 : 5, ball = ([x, y, z]: Vec3, k: number): void => void b.sphere(k, { x, y: y - k, z, segments: n });
  b.tube([p, q], 0.062, { segments: n }).tube([q, r], 0.054, { segments: n });
  ball([p[0], p[1] - 0.012, p[2]], 0.068); ball(q, 0.059); ball([r[0] + (r[0] - q[0]) * 0.2, r[1] + (r[1] - q[1]) * 0.2, r[2] + (r[2] - q[2]) * 0.2], 0.048);
}

/** Bronze figure in a long coat, a book in the hand: poet, architect or statesman of nobody in particular. 2.3 m. */
export function statueFigure(b: ModelBuilderApi, o: { patina?: number; pose?: 'book' | 'point' } = {}): void {
  const { patina = 0, pose = 'book' } = o;
  b.mat('copper-green', patina > 0.5 ? VERDIGRIS : BRONZE);
  if (b.lod === 2) return void b.box(0.6, 2.3, 0.4);
  b.at({ s: 1.28 }, (c) => {
    for (const x of [-0.11, 0.11]) { oval(c, [[0, 0.05, 0.12, x, -0.03], [0.07, 0.05, 0.1, x, -0.01], [0.1, 0.055, 0.06, x, 0.02], [0.5, 0.075, 0.08, x * 0.9, 0.01]], 8); }
    oval(c, [[0.36, 0.25, 0.19, 0, 0.02], [0.4, 0.25, 0.19, 0, 0.02], [0.7, 0.21, 0.165], [0.95, 0.18, 0.14], [1.2, 0.22, 0.155], [1.36, 0.22, 0.13], [1.44, 0.13, 0.09, 0, 0.01], [1.49, 0.07, 0.07, 0, 0.01]]);
    c.at(0, 1.56, -0.01, (d) => head(d));
    arm(c, [[0.2, 1.355, 0], [0.285, 1.08, 0.03], [0.26, 0.85, -0.03]]);
    arm(c, pose === 'book' ? [[-0.2, 1.355, 0], [-0.3, 1.1, -0.02], [-0.16, 1.02, -0.24]] : [[-0.2, 1.355, 0], [-0.42, 1.32, -0.18], [-0.52, 1.42, -0.42]]);
    if (pose === 'book') c.at({ x: -0.1, y: 1.0, z: -0.28, rx: -0.5 }, (d) => d.box(0.2, 0.04, 0.26));
    if (!c.detail) return;
    c.at({ y: 1.44, z: -0.1 }, (d) => d.mirrorX((e) => e.at({ rz: 0.32, rx: 0.12 }, (g) => g.box(0.055, 0.34, 0.014, { x: 0.02, y: -0.34, z: -0.028 }))));
    c.box(0.012, 0.8, 0.02, { y: 0.4, z: -0.165 });
  });
}

/** Statue on a pedestal, 4 m high. */
export function statue(b: ModelBuilderApi, o: { text?: string; patina?: number; pose?: 'book' | 'point'; h?: number } = {}): void {
  const { text = 'ŞAİR', patina = 0, pose, h = 1.8 } = o;
  pedestal(b, { h, w: 1.1, text, steps: 2 });
  b.at(0, h, 0, (c) => statueFigure(c, { patina, pose }));
  b.light([0, 0.4, -2.4], { color: '#ffe3b8', intensity: 90, range: 8, when: 'night', direction: [0, 0.7, 0.72], angle: 0.7 });
}

/** Bust on a tall slim pedestal: parks and school yards. */
export function bust(b: ModelBuilderApi, o: { text?: string; beard?: boolean; mat?: string; color?: string } = {}): void {
  const { text = 'HEKİM\n1874 - 1938', beard = true, mat = 'copper-green', color = BRONZE } = o;
  pedestal(b, { w: 0.5, h: 1.45, text });
  b.at(0, 1.45, 0, (c) => {
    c.mat(mat, color);
    if (c.lod === 2) return void c.box(0.5, 0.75, 0.3);
    oval(c, [[0, 0.1, 0.1], [0.06, 0.08, 0.08], [0.1, 0.14, 0.11], [0.24, 0.27, 0.16], [0.34, 0.28, 0.145], [0.42, 0.18, 0.11], [0.46, 0.09, 0.09]]);
    c.at({ y: 0.55, s: 1.2 }, (d) => head(d, beard));
  });
}

/** Modern sculpture of a flight of gulls on bent steel rods, 4.5 m. */
export function gullSculpture(b: ModelBuilderApi, o: { count?: number } = {}): void {
  const { count = 5 } = o;
  b.collideCylinder(1, 0.4);
  b.mat('concrete').cylinder(1.1, 0.35, { segments: b.detail ? 28 : 8 });
  for (let i = 0; i < count; i++) {
    const a = -0.9 + (i / (count - 1)) * 1.8, h = 2.6 + (i % 2) * 0.9 + i * 0.25, end = [Math.sin(a) * 1.5, h, -0.4 + 0.3 * Math.cos(i * 2)] as const;
    if (b.lod === 2) { b.mat('white').box(1.4, 0.05, 0.4, { x: end[0], y: end[1], z: end[2] }).mat('steel').tube([[a * 0.4, 0.3, 0], end], 0.03, { segments: 3 }); continue; }
    b.mat('steel');
    rod(b, b.lod ? [[a * 0.4, 0.3, 0], end] : curve(6, (t) => [a * 0.4 + (end[0] - a * 0.4) * t * t, 0.3 + (h - 0.3) * t, end[2] * t * t]), 0.025, 5);
    b.mat('white').at({ x: end[0], y: end[1], z: end[2], ry: 0.5 - i * 0.2, rx: -0.15 }, (c) => {
      c.loft([{ z: -0.24, outline: [[0, -0.02], [0.02, 0], [0, 0.02], [-0.02, 0]] }, { z: 0, outline: [[0, -0.06], [0.06, 0], [0, 0.06], [-0.06, 0]] }, { z: 0.3, outline: [[0, -0.01], [0.05, 0], [0, 0.01], [-0.05, 0]] }]);
      c.mirrorX((d) => d.box(0.42, 0.012, 0.16, { x: 0.22, y: 0.06 }).at({ x: 0.42, y: 0.066, rz: -0.35 }, (e) => e.box(0.42, 0.01, 0.1, { x: 0.2, z: 0.02 })));
    });
  }
  b.light([0, 0.6, -1.4], { color: '#e8f2ff', intensity: 70, range: 8, when: 'night', direction: [0, 0.85, 0.5], angle: 0.8 });
}

/** Marble sundial with an iron gnomon, as in the yards of the great mosques. */
export function sundial(b: ModelBuilderApi): void {
  const n = b.detail ? 24 : 8;
  b.collideCylinder(0.36, 1.05);
  if (far(b, 'marble', undefined, 0.5, 1.05, 0.5)) return;
  b.mat('marble').lathe([[0.32, 0], [0.32, 0.1], [0.24, 0.16], [0.15, 0.24], [0.13, 0.78], [0.2, 0.88], [0.4, 0.94], [0.4, 1.02], [0, 1.02]], { segments: n, caps: false });
  b.mat('iron-black').tri([0.0, 1.02, 0.14], [0.008, 1.02, -0.22], [0, 1.3, -0.22]).tri([0.008, 1.02, -0.22], [0, 1.02, 0.14], [0, 1.3, -0.22]).tri([0, 1.02, 0.14], [0, 1.3, -0.22], [-0.008, 1.02, -0.22]).tri([-0.008, 1.02, -0.22], [0, 1.3, -0.22], [0, 1.02, 0.14]);
  if (!b.detail) return;
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 12; b.at({ ry: a, y: 1.021 }, (c) => c.box(i % 3 ? 0.006 : 0.012, 0.003, 0.1, { z: -0.31, skip: 'b' })); }
  b.sweep([[0, 0], [0.008, 0], [0.008, 0.003], [0, 0.003]], circle(0.24, 20, 1.02), { closed: true });
}

/** Old cannon on a stone bed, as in the gardens of the fortresses. */
export function oldCannon(b: ModelBuilderApi): void {
  b.collideBox(0.9, 0.9, 2.6);
  if (far(b, 'iron-black', '#3d4b45', 0.4, 0.8, 2.4)) return;
  b.mat('limestone').box(0.8, 0.4, 0.4, { z: -0.5, bevel: 0.02 }).box(0.8, 0.34, 0.4, { z: 0.65, bevel: 0.02 });
  b.mat('copper-green', '#54706a').at({ y: 0.6, z: 1.15, rx: -Math.PI / 2 + 0.06 }, (c) => c.lathe([[0, -0.16], [0.05, -0.14], [0.06, -0.08], [0.03, -0.04], [0.24, 0], [0.25, 0.06], [0.22, 0.1], [0.21, 0.8], [0.24, 0.83], [0.24, 0.9], [0.18, 0.94], [0.15, 2.1], [0.2, 2.2], [0.2, 2.28], [0.09, 2.28], [0.09, 1.9]], { segments: b.detail ? 18 : 7, caps: false }).mirrorX((d) => d.at({ x: 0.17, y: 1.05, rz: -Math.PI / 2 }, (e) => e.cylinder(0.06, 0.16, { segments: 8 }))));
  if (b.detail) b.mat('iron-black').repeat(3, [0.2, 0, 0], (c) => c.sphere(0.1, { x: -0.8, z: 0.4, segments: 10 })).sphere(0.1, { x: -0.7, y: 0.16, z: 0.4, segments: 10 });
}

export const MONUMENTS: PropSet = {
  statue: { about: 'bronze figure with a book on a pedestal, 4.2 m', build: (b, { seed }) => statue(b, seed % 2 ? { text: 'KAPTAN', pose: 'point', patina: 1 } : {}), mass: 6000, tags: ['monument', 'square'] },
  bust: { about: 'bronze bust on a pedestal, 2.3 m', build: (b, { seed }) => bust(b, seed % 2 ? { beard: false, text: 'ÖĞRETMEN\n1902 - 1971' } : {}), mass: 900, tags: ['monument', 'park'] },
  'sculpture-gulls': { about: 'steel sculpture of a flight of gulls, 4.5 m', build: (b) => gullSculpture(b), mass: 3000, tags: ['monument', 'coast'] },
  sundial: { about: 'marble sundial, 1.3 m', build: (b) => sundial(b), mass: 350, tags: ['monument', 'historic'] },
  cannon: { about: 'old bronze cannon on stone blocks, 2.6 m', build: (b) => oldCannon(b), mass: 1800, tags: ['monument', 'historic'] },
};
