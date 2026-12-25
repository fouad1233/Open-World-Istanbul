/** Parks: playground pieces and outdoor gym machines. Swings and the seesaw are nodes. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { beam, slab } from './draw.ts';

/** Climbing tower with a roof and a slide going down towards -Z. */
export function slide(b: ModelBuilderApi, opts: { colour?: string } = {}): void {
  const { colour = '#e2561c' } = opts, deck = 1.5;
  b.mat('wood-light').box(1.5, 0.12, 1.5, { y: deck }).collideBox(1.5, deck, 1.5);
  b.mat('metal-painted', '#1f6fc2');
  for (const x of [-0.7, 0.7]) for (const z of [-0.7, 0.7]) b.box(0.1, 3, 0.1, { x, z });
  b.mat('plastic', '#d5342c').roof('pyramid', 1.7, 1.7, 0.8, { y: 3 });
  if (b.lod === 2) return;
  b.mat('plastic', colour);
  const run: Vec3[] = [[0, deck + 0.12, -0.75], [0, 0.55, -2.7], [0, 0.35, -3.4]];
  for (let i = 0; i + 1 < run.length; i++) {
    const [, y0, z0] = run[i]!, [, y1, z1] = run[i + 1]!;
    b.quad([0.35, y0, z0], [-0.35, y0, z0], [-0.35, y1, z1], [0.35, y1, z1]).quad([0.35, y1, z1], [-0.35, y1, z1], [-0.35, y0, z0], [0.35, y0, z0]);
    for (const x of [-0.38, 0.38]) beam(b, [x, y0 + 0.14, z0], [x, y1 + 0.14, z1], 0.05);
  }
  b.mat('steel');
  for (let k = 1; k <= 5; k++) b.box(0.6, 0.05, 0.12, { y: (deck * k) / 6, z: 0.75 + (6 - k) * 0.13 });
  for (const x of [-0.34, 0.34]) beam(b, [x, 0, 1.5], [x, deck + 0.6, 0.75], 0.035);
  b.anchor('play.slide', [0, 0, 1.8]);
}

/** Frame with two swings: nodes `<id>.0` and `<id>.1` turn about x. */
export function swingSet(b: ModelBuilderApi, opts: { id?: string } = {}): void {
  const { id = 'swingset' } = opts, h = 2.4;
  b.mat('metal-painted', '#2f9e58');
  for (const x of [-1.8, 1.8]) for (const z of [-0.9, 0.9]) beam(b, [x, 0, z], [x, h, 0], 0.07);
  beam(b, [-1.9, h, 0], [1.9, h, 0], 0.08);
  for (const x of [-1.8, 1.8]) b.collideBox(0.2, h, 1.4, { x });
  if (b.lod === 2) return;
  [-0.8, 0.8].forEach((x, i) => {
    b.node(`${id}.${i}`, [x, h, 0], () => {
      b.mat('steel');
      for (const s of [-0.25, 0.25]) b.tube([[s, 0, 0], [s, -1.9, 0]], 0.015, { segments: 4 });
      b.mat('rubber').box(0.55, 0.06, 0.25, { y: -1.95 });
    });
    b.anchor(`sit.swing${i}`, [x, 0.5, 0]);
  });
}

/** Seesaw: node `<id>` rocks about z (within 0.25 rad). */
export function seesaw(b: ModelBuilderApi, opts: { id?: string } = {}): void {
  const { id = 'seesaw' } = opts;
  b.mat('metal-painted', '#1f6fc2').box(0.35, 0.55, 0.5, { taper: 0.5 }).collideBox(3.2, 0.6, 0.35);
  if (b.lod === 2) return;
  b.node(id, [0, 0.62, 0], () => {
    b.mat('plastic', '#f2b61f').box(3.4, 0.09, 0.28);
    b.mat('steel');
    for (const x of [-1.2, 1.2]) b.tube([[x, 0, 0], [x, 0.4, 0], [x * 1.05, 0.4, 0]], 0.025, { segments: 4 }).box(0.05, 0.05, 0.3, { x: x * 1.05, y: 0.38 });
  });
}

/** Playground on soft ground (14 x 10 m): slide, swings, seesaw and two spring riders. */
export function playground(b: ModelBuilderApi, opts: { id?: string } = {}): void {
  const { id = 'playground' } = opts;
  b.mat('rubber', '#8f4438'); slab(b, -7, -5, 7, 5, 0.02);
  b.mat('rubber', '#2f7a5a'); slab(b, -6, -4, -1, 4, 0.026);
  b.at({ x: -3.5, z: 1.5 }, () => slide(b));
  b.at({ x: 3, z: 2.5 }, () => swingSet(b, { id: `${id}.swing` }));
  b.at({ x: 3, z: -2.5 }, () => seesaw(b, { id: `${id}.seesaw` }));
  if (b.lod === 2) return;
  for (const [x, colour] of [[-1.6, '#d5342c'], [0.2, '#8b46b0']] as const) {
    b.mat('steel').cylinder(0.08, 0.45, { x, z: -3.4, segments: 8 }).collideCylinder(0.35, 0.9, { x, z: -3.4 });
    b.mat('plastic', colour).box(0.25, 0.3, 0.8, { x, y: 0.45, z: -3.4, round: 0.1 }).box(0.2, 0.4, 0.2, { x, y: 0.65, z: -3.7, round: 0.08 });
  }
}

/** Row of park fitness machines (walker, twister, pull-up bars, sit-up bench) along x, as in every Istanbul shore park. */
export function outdoorGym(b: ModelBuilderApi): void {
  b.mat('rubber', '#5c6068'); slab(b, -5.5, -2, 5.5, 2, 0.02);
  if (b.lod === 2) return;
  const post = (x: number, z: number, h: number): void => { b.mat('metal-painted', '#2f9e58').cylinder(0.07, h, { x, z, segments: 8 }).collideCylinder(0.09, h, { x, z }); };
  // Air walker.
  post(-4, 0, 1.4);
  for (const s of [-1, 1]) {
    b.mat('metal-painted', '#f2b61f').tube([[-4, 1.3, s * 0.15], [-4 + s * 0.15, 0.3, s * 0.3]], 0.035, { segments: 5 });
    b.mat('black').box(0.4, 0.05, 0.16, { x: -4 + s * 0.15, y: 0.27, z: s * 0.3 });
  }
  b.mat('metal-painted', '#f2b61f').tube([[-4.4, 1.4, 0], [-3.6, 1.4, 0]], 0.035, { segments: 5 });
  // Twister with three discs and wheels.
  post(-1.4, 0, 1.3);
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI * 2) / 3;
    b.mat('metal-plate').cylinder(0.22, 0.06, { x: -1.4 + Math.cos(a) * 0.55, y: 0.18, z: Math.sin(a) * 0.55, segments: 12 });
    b.mat('metal-painted', '#f2b61f').at({ x: -1.4 + Math.cos(a) * 0.3, y: 1.2, z: Math.sin(a) * 0.3 }, () => b.torus(0.2, 0.025, { segments: 12 }));
  }
  // Pull-up bars.
  for (const x of [0.8, 2, 3.2]) post(x, 0, x > 2.5 ? 1.9 : 2.3);
  b.mat('steel').tube([[0.8, 2.25, 0], [2, 2.25, 0]], 0.025, { segments: 6 }).tube([[2, 1.85, 0], [3.2, 1.85, 0]], 0.025, { segments: 6 });
  // Sit-up bench.
  b.mat('wood-light').at({ x: 4.5, y: 0.5, rx: 0.2 }, () => b.box(0.4, 0.08, 1.5)).mat('metal-painted', '#2f9e58').box(0.3, 0.5, 0.1, { x: 4.5, z: 0.5 }).box(0.3, 0.3, 0.1, { x: 4.5, z: -0.5 });
  b.collideBox(0.5, 0.6, 1.5, { x: 4.5 });
  b.anchor('gym', [0, 0, -2.5], Math.PI);
}
