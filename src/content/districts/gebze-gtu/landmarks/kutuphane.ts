import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { potPlant } from '@kit/plants/index.ts';
import { body, rect } from './parts/body.ts';
import { bays, fields, glaze, over, plain, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import type { Front, Skin } from './parts/front.ts';
import { hut, lantern, plant } from './parts/roof.ts';
import { BEIGE, GRANITE, WHITE, WHITE_METAL } from './parts/skins.ts';

/**
 * Prof. Dr. Nejat Göyünç Library: two wings with one huge dark window each, a higher corner block with a glass pyramid and an open porch on white
 * columns under it. Origin: middle of the footprint; -Z looks north. Plan: OpenStreetMap; faces after the drone survey of Sefercik et al. (2021).
 */
const JOINT: Skin = ['concrete', '#8f8479'], RED: Skin = ['granite', '#7c3b30'];
const LOW = 8.6, WING = 9.6, HIGH = 12.6;
const lines = (h: number): (readonly [number, number, Skin])[] => Array.from({ length: Math.floor(h / 0.95) }, (_, i) => [0.95 * (i + 1), 0.03, JOINT] as const);
const beige: Dress = plain(BEIGE, lines(9)), white: Dress = plain(['ashlar-rough', '#dddcd7']);

/** Framed upright window in the beige piers. */
const slot: Dress = over(beige, (f) => {
  const [a, c] = [f.w / 2 - 0.8, f.w / 2 + 0.8];
  if (f.b.lod < 2) f.skin(WHITE_METAL).frame(a, 0.8, c, 7.4, 0.14, 0.06);
  glaze(f, a, 0.8, c, 7.4, -0.05, { grid: [1, 6] });
});
/** The large field: dark glass in a white line in a red frame, sixteen metres and more. */
const field: Dress = over(
  bays({ wall: BEIGE, every: 4.1, pier: 0.12, piers: ['metal-painted', '#23282c'], margin: 1, from: 0.9, to: 8, slab: 0.12, slabs: ['metal-painted', '#23282c'], deep: 0.35, glazing: { grid: [4, 3] } }),
  (f) => {
    if (f.b.lod === 2) return;
    f.skin(RED).frame(0.75, 0.7, f.w - 0.75, 8.2, 0.6, 0.12);
    f.skin(WHITE_METAL).frame(1, 0.9, f.w - 1, 8, 0.16, 0.16);
  },
);
const wing: Dress = fields([5, slot], [0, field], [4.6, slot], [1.4, white]), wingBack: Dress = fields([1.4, white], [4.6, slot], [0, field], [5, slot]);

/** Upper floor of the corner block: ribbon window in a white line. */
const ribbon = (from: number, to: number) => (f: Front): void => {
  if (f.b.lod < 2) f.skin(WHITE_METAL).frame(from, 1.1, to, 3.1, 0.14, 0.06);
  glaze(f, from, 1.1, to, 3.1, -0.05, { grid: [Math.round((to - from) / 1.4), 1] });
};
const small: Dress = over(white, (f) => glaze(f, f.w / 2 - 0.7, 1.2, f.w / 2 + 0.7, 2.8, -0.05, { grid: [1, 1] }));
const upper: Dress = plain(BEIGE, lines(3.4));

/** Corner block without the porch, which is cut out at its north-east corner. */
const P = 10.5, [X0, X1, Z0, Z1] = [2.9, 29.5, -28.5, -1.4];
const LOWER: readonly Vec2[] = [[X0, Z0], [X1 - P, Z0], [X1 - P, Z0 + P], [X1, Z0 + P], [X1, Z1], [X0, Z1]];
const entry: Dress = bays({ wall: WHITE, every: 3.4, pier: 0, from: 0.25, to: 7.6, margin: 0.5, deep: 0.2, slab: 0.3, slabs: ['metal-painted', '#23282c'], glazing: { grid: [3, 3] } });

/** Forecourt round the open corner: concentric squares in pale and pink stone, seats round a stone ring. */
function forecourt(b: ModelBuilderApi): void {
  const pale: Skin = ['granite', '#cbbda2'], pink: Skin = ['granite', '#a3857a'], tile = 4.6, y = 0.1;
  // Two strips before the north and the east side of the corner.
  for (const [x, z, nx, nz] of [[31.8, -40, 5, 5], [37.1, -21.6, 3, 3]] as const) {
    b.solid(() => b.mat(...pink).box(nx * tile, y, nz * tile, { x, z }));
    if (b.detail) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) for (const [n, size] of [3.9, 2.9, 1.7, 0.8].entries()) {
      const [cx, cz, h, l] = [x + (i - (nx - 1) / 2) * tile, z + (k - (nz - 1) / 2) * tile, size / 2, y + 0.012 * (n + 1)];
      b.mat(...(n % 2 ? pink : pale)).quad([cx - h, l, cz + h], [cx + h, l, cz + h], [cx + h, l, cz - h], [cx - h, l, cz - h]);
    }
  }
  if (b.lod === 2) return;
  b.at(38, y, -44, () => {
    b.mat('granite', '#7f7873').lathe([[1.5, 0], [1.5, 0.45], [1.1, 0.45], [1.1, 0.15]], { segments: 24 });
    b.mat('dirt').cylinder(1.1, 0.3, { segments: 24 });
    if (b.detail) b.at(0, 0.3, 0, () => potPlant(b, 'olive'));
    b.collideCylinder(1.5, 0.45);
  });
  // Red tiled summer houses at the edge of the lawn.
  for (const [x, z] of [[22, -48.5], [41.5, -31]] as const) b.at(x, 0, z, () => {
    b.mat('wood-dark', '#5c3a28');
    for (const [px, pz] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]] as const) b.box(0.14, 2.3, 0.14, { x: px, z: pz });
    b.mat('roof-tile', '#8f3f33').roof('pyramid', 3.4, 3.4, 1.1, { y: 2.3, overhang: 0.3, thickness: 0.08 });
    b.mat('wood-light', '#8d5c3c').box(1.6, 0.06, 0.8, { y: 0.72 }).box(0.1, 0.72, 0.6);
    for (const s of [-1, 1]) b.box(1.6, 0.05, 0.32, { y: 0.44, z: s * 0.85 }).box(0.08, 0.44, 0.3, { z: s * 0.85 });
    b.collideBox(1.6, 0.75, 1.9);
  });
}

export default {
  build(b) {
    forecourt(b);
    const w = body(b, { plan: rect(-13.3, -16.7, 32.4, 18.8), storeys: [4.6, 4.2], parapet: 0.8, coping: WHITE, wall: white, sides: { front: wing, back: wingBack } });
    body(b, { plan: rect(16.4, 13.3, 18.8, 30.4), storeys: [4.6, 4.2], parapet: 0.8, coping: WHITE, wall: white, sides: { right: wingBack, left: wing } });
    body(b, {
      plan: LOWER, storeys: [LOW], parapet: 0, wall: beige,
      edges: { 0: fields([5, white], [0, slot]), 1: over(entry, (f) => doorway(f, { u: 4.2, w: 4.4, h: 2.8, d: 0.12, steps: 1, main: true })), 2: entry, 3: fields([0, slot], [5, white]) },
      sides: { left: plain(WHITE), back: plain(WHITE) },
    });
    const top = body(b, {
      plan: rect((X0 + X1) / 2, (Z0 + Z1) / 2, X1 - X0, Z1 - Z0), y: LOW, storeys: [HIGH - LOW - 0.7], parapet: 0.7, coping: WHITE, wall: upper,
      sides: { front: fields([P, over(upper, ribbon(1.4, P - 0.8))], [5, small], [0, over(upper, ribbon(2, 8.6))]), right: fields([0, over(upper, ribbon(2.4, 9))], [5, small], [P, over(upper, ribbon(0.8, P - 1.4))]), left: plain(WHITE), back: plain(WHITE) },
    });
    b.mat(...BEIGE).box(P + 0.1, 0.5, P + 0.1, { x: X1 - P / 2 - 0.02, y: LOW - 0.5, z: Z0 + P / 2 + 0.02 });
    b.solid(() => b.mat('granite', '#a3958c').box(P + 2, 0.15, P + 2, { x: X1 - P / 2 + 0.9, z: Z0 + P / 2 - 0.9 }));
    b.at(X1 - 0.5, 0, Z0 + 0.5, () => {
      if (b.lod === 2) return void b.mat(...WHITE).box(1, LOW - 0.5, 1);
      for (const [x, z] of [[0, 0], [-4.9, 0], [-9.6, 0], [0, 4.9], [0, 9.6]] as const) {
        b.mat(...WHITE).box(0.95, LOW - 0.5, 0.95, { x, z, skip: 'tb' });
        b.collideBox(0.95, LOW - 0.5, 0.95, { x, z });
      }
    });
    lantern(b, 9, 9, 2.5, 2.7, { x: 17, z: -15.5, y: top });
    lantern(b, 10, 3.6, 0.7, 1.2, { x: -14, z: -16.7, y: w }, true);
    b.at({ x: 16.4, y: w, z: 13, ry: Math.PI / 2 }, () => lantern(b, 10, 3.6, 0.7, 1.2, { x: 0, z: 0, y: 0 }, true));
    hut(b, 6, 2.6, 5, { x: 8, z: -8, y: top });
    hut(b, 4, 1.8, 3.4, { x: -26, z: -16, y: w });
    hut(b, 4, 1.8, 3.4, { x: 17, z: 25, y: w });
    plant(b, { x: 13, z: 21, y: w }, 6, 1);
    plant(b, { x: -23, z: -19, y: w }, 4, 0);
    if (b.lod < 2) b.mat(...GRANITE).box(3.4, 1.1, 0.35, { x: X1 + 2, z: Z0 - 3.6, ry: -Math.PI / 4 });
    if (b.detail) b.at({ x: X1 + 2, y: 0.42, z: Z0 - 3.6, ry: -Math.PI / 4 }, () => b.mat(...WHITE_METAL).text('KÜTÜPHANE', 0.36, { z: -0.18, depth: 0.03 }));
  },
} satisfies LandmarkBuilder;
