import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { PropDef, PropSet } from '../types.ts';
import { disc, face, far, rod } from './shapes.ts';

/** Bent brass tap that looks to -Z, its flange at z = 0. */
function tap(b: ModelBuilderApi, x: number, y: number, z: number, s = 1): void {
  if (!b.detail) return;
  b.mat('brass').at({ x, y, z, s }, (c) => {
    rod(c, [[0, 0, 0], [0, 0.005, -0.09], [0, -0.02, -0.12], [0, -0.055, -0.12]], 0.013);
    c.cylinder(0.01, 0.04, { y: 0.01, z: -0.05, segments: 6 }).box(0.07, 0.012, 0.014, { y: 0.05, z: -0.05 });
    c.at({ rx: -Math.PI / 2 }, (d) => d.cylinder(0.026, 0.012, { segments: 8 }));
  });
}

/** Free-standing marble drinking fountain in the Ottoman manner: basin, pointed niche, tulip crown. */
export function drinkingFountain(b: ModelBuilderApi, o: { h?: number; text?: string } = {}): void {
  const { h = 2.1, text = 'HAYRAT' } = o, w = 0.9;
  b.collideBox(w + 0.1, h, 0.4, { z: 0.1 }).collideBox(w, 0.55, 0.42, { z: -0.28 });
  if (far(b, 'marble', undefined, w, h, 0.5)) return;
  b.mat('marble').box(w + 0.14, 0.1, 0.94, { z: -0.1, bevel: b.detail ? 0.015 : 0 }).box(w, h - 0.42, 0.34, { y: 0.1, z: 0.13 }).box(w + 0.12, 0.09, 0.46, { y: h - 0.33, z: 0.12, bevel: b.detail ? 0.02 : 0 });
  b.at(0, h - 0.24, 0.12, (c) => c.warp({ taper: [0.25, 1] }, (d) => d.box(w, 0.26, 0.26)));
  b.box(w, 0.44, 0.1, { y: 0.1, z: -0.46, bevel: b.detail ? 0.02 : 0 });
  for (const x of [-1, 1]) b.box(0.09, 0.44, 0.38, { x: x * (w / 2 - 0.045), y: 0.1, z: -0.24, skip: 'b' });
  b.mat('glass-dark').box(w - 0.18, 0.02, 0.36, { y: 0.42, z: -0.24, skip: 'b' });
  if (b.detail) {
    b.mat('marble-grey').at({ y: 0.72, z: -0.04 }, (c) => c.arch(0.46, 0.78, 0.06, { shape: 'ogee', pier: 0.07, top: 0.04 }));
    b.sign(text, 0.5, 0.12, { y: h - 0.49, z: -0.043, background: '#e9e6df', color: '#7a5a1e', font: 'serif', glow: 0 });
    b.mat('gold').sphere(0.045, { y: h, z: 0.12, segments: 8 });
  }
  tap(b, 0, 0.92, -0.04, 1.4);
}

/** Row of taps over a stone trough: parks, mosque yards, picnic grounds. */
export function tapRow(b: ModelBuilderApi, o: { taps?: number } = {}): void {
  const { taps = 3 } = o, w = taps * 0.75;
  b.collideBox(w, 1.15, 0.6);
  if (far(b, 'limestone', undefined, w, 1.1, 0.5)) return;
  b.mat('limestone').box(w, 1.05, 0.26, { z: 0.2 }).box(w + 0.1, 0.08, 0.36, { y: 1.05, z: 0.2, bevel: b.detail ? 0.015 : 0 }).box(w, 0.34, 0.09, { z: -0.31 }).mirrorX((c) => c.box(0.09, 0.34, 0.34, { x: w / 2 - 0.045, z: -0.1 })).box(w, 0.08, 0.4, { z: -0.1 });
  for (let i = 0; i < taps; i++) tap(b, w / 2 - 0.375 - i * 0.75, 0.75, 0.07, 1.2);
}

/** Single garden tap on a short post with a grating. */
export function standTap(b: ModelBuilderApi): void {
  b.collideBox(0.2, 0.9, 0.2);
  if (far(b, 'iron-black', '#26483a', 0.14, 0.9, 0.14)) return;
  b.mat('iron-black', '#26483a').lathe([[0.09, 0], [0.09, 0.08], [0.06, 0.13], [0.055, 0.74], [0.08, 0.78], [0.08, 0.83], [0.03, 0.92], [0, 0.95]], { segments: b.detail ? 12 : 6, caps: false }).mat('metal-plate').box(0.42, 0.02, 0.42, { z: -0.24 });
  tap(b, 0, 0.66, -0.05, 1.2);
}

/** Red fire hydrant above the ground with two outlets, 0.9 m. */
export function fireHydrant(b: ModelBuilderApi, o: { color?: string } = {}): void {
  const { color = '#b8161d' } = o, n = b.detail ? 12 : 6;
  b.collideCylinder(0.15, 0.9);
  if (far(b, 'metal-painted', color, 0.24, 0.9, 0.24)) return;
  b.mat('metal-painted', color).lathe(b.detail ? [[0.16, 0], [0.16, 0.04], [0.085, 0.06], [0.085, 0.5], [0.12, 0.54], [0.12, 0.72], [0.14, 0.73], [0.14, 0.76], [0.1, 0.8], [0.05, 0.86], [0, 0.87]] : [[0.12, 0], [0.09, 0.5], [0.12, 0.6], [0.12, 0.76], [0, 0.87]], { segments: n, caps: false }).box(0.05, 0.06, 0.05, { y: 0.86 });
  if (!b.detail) return;
  b.mirrorX((c) => c.at({ x: 0.1, y: 0.63, rz: -Math.PI / 2 }, (d) => { d.mat('metal-painted', color).cylinder(0.055, 0.08, { segments: 10 }).mat('steel').cylinder(0.062, 0.035, { y: 0.075, segments: 8 }); }));
  b.mat('steel').ring(6, 0.128, (c) => c.box(0.02, 0.02, 0.02, { y: 0.04 }));
}

/** Old well: marble ring worn by ropes, iron arch with a pulley, bucket. */
export function oldWell(b: ModelBuilderApi, o: { bucket?: boolean } = {}): void {
  const { bucket = true } = o, n = b.detail ? 18 : 8;
  b.collideCylinder(0.58, 0.8);
  if (far(b, 'marble-grey', undefined, 1, 0.8, 1)) return;
  b.mat('limestone').box(1.6, 0.1, 1.6, { bevel: b.detail ? 0.02 : 0 }).mat('marble-grey').lathe([[0.56, 0.1], [0.56, 0.18], [0.48, 0.24], [0.45, 0.66], [0.53, 0.74], [0.53, 0.82], [0.34, 0.82], [0.34, 0.3]], { segments: n, caps: false }).mat('black').cylinder(0.34, 0.01, { y: 0.36, segments: n });
  b.mat('iron-black');
  rod(b, [[0.5, 0.78, 0], [0.5, 1.7, 0], [0.3, 2.02, 0], [0, 2.12, 0], [-0.3, 2.02, 0], [-0.5, 1.7, 0], [-0.5, 0.78, 0]], 0.022);
  if (!b.detail) return;
  b.mat('wood-dark').at({ x: -0.03, y: 1.95, rz: -Math.PI / 2 }, (c) => c.cylinder(0.09, 0.06, { segments: 12 })).mat('iron-black').box(0.03, 0.14, 0.03, { y: 1.98 });
  b.mat('canvas-awning', '#b89c68').cylinder(0.01, 1.02, { z: -0.09, y: 0.98, segments: 4, caps: false });
  if (bucket) b.mat('steel').cylinder(0.1, 0.22, { x: 0.02, y: 0.76, z: -0.09, top: 0.13, segments: 12 }).at({ y: 0.98, z: -0.09, rx: Math.PI / 2 }, (c) => c.torus(0.12, 0.005, { segments: 10, y: -0.005 }));
}

export type ManholeKind = 'round' | 'square' | 'drain' | 'water';

/** Lids in the ground, 1 cm proud: `round` sewer, `square` telephone, `drain` kerb grating, `water` small valve cap. */
export function manhole(b: ModelBuilderApi, o: { kind?: ManholeKind } = {}): void {
  const { kind = 'round' } = o;
  if (b.lod === 2) return;
  const up = (y: number, fn: (c: ModelBuilderApi) => void): void => void b.at({ y, rx: Math.PI / 2 }, fn);
  if (kind === 'round' || kind === 'water') {
    const r = kind === 'round' ? 0.34 : 0.1, n = b.detail ? 24 : 10;
    b.mat('concrete-dark').cylinder(r * 1.2, 0.006, { segments: n }).mat('iron-black', '#4a4b4a').cylinder(r, 0.012, { segments: n });
    if (!b.detail || kind === 'water') return;
    b.mat('iron-black', '#5c5d5a').ring(8, 0.2, (c) => c.box(0.045, 0.006, 0.17, { y: 0.012, skip: 'b' })).cylinder(0.07, 0.006, { y: 0.012, segments: 10 }).mat('black');
    up(0.0125, (c) => { disc(c, 0.27, 0.05, 0.015, 0, 6); disc(c, -0.27, 0.05, 0.015, 0, 6); });
    return;
  }
  const [w, d] = kind === 'square' ? [0.9, 0.6] : [0.75, 0.42];
  b.mat('concrete-dark').box(w + 0.12, 0.006, d + 0.12, { skip: 'b' }).mat(kind === 'square' ? 'metal-plate' : 'black').box(w, 0.012, d, { skip: 'b' });
  if (kind === 'square') { if (b.detail) { b.mat('black'); up(0.0125, (c) => face(c, 0, -d / 2, 0.008, d, 0)); } return; }
  b.mat('iron-black', '#4a4b4a').repeat(b.detail ? 9 : 4, [b.detail ? 0.083 : 0.186, 0, 0], (c) => c.box(b.detail ? 0.04 : 0.09, 0.012, d, { x: -w / 2 + 0.043, y: 0.012, skip: 'b' })).box(w, 0.013, 0.04, { y: 0.012, skip: 'b' });
}

const DRINK = (z: number, xs: readonly number[] = [0]): PropDef['spots'] => xs.map((x) => ({ position: [x, 0, z] as Vec3, yaw: Math.PI, pose: 'drink' as const, kind: 'tap' }));

export const WATER: PropSet = {
  'drinking-fountain': { about: 'marble drinking fountain with niche and basin, 2.1 m', build: (b) => drinkingFountain(b), mass: 1400, spots: DRINK(-0.8), tags: ['water', 'historic'] },
  'tap-row': { about: 'three taps over a stone trough, 2.3 m', build: (b) => tapRow(b), mass: 900, spots: DRINK(-0.65, [-0.75, 0, 0.75]), tags: ['water', 'park'] },
  'tap-stand': { about: 'cast-iron garden tap, 0.95 m', build: (b) => standTap(b), breaksAt: 8, mass: 40, spots: DRINK(-0.5), tags: ['water', 'park'] },
  'fire-hydrant': { about: 'red fire hydrant, 0.9 m', build: (b) => fireHydrant(b), breaksAt: 10, mass: 90, tags: ['water', 'service'] },
  well: { about: 'old well with marble ring, pulley and bucket, 2.1 m', build: (b) => oldWell(b), mass: 1200, tags: ['water', 'historic'] },
  'manhole-round': { about: 'round sewer lid, 0.7 m', build: (b) => manhole(b), tags: ['ground'] },
  'manhole-square': { about: 'square double lid of the telephone network', build: (b) => manhole(b, { kind: 'square' }), tags: ['ground'] },
  'manhole-water': { about: 'small lid over a water valve', build: (b) => manhole(b, { kind: 'water' }), tags: ['ground'] },
  'kerb-drain': { about: 'iron grating at the kerb, 0.75 x 0.42 m', build: (b) => manhole(b, { kind: 'drain' }), tags: ['ground', 'road'] },
};
