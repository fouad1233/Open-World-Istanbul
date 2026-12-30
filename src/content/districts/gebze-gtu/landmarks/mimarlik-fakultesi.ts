import type { LandmarkBuilder, ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { body } from './parts/body.ts';
import { bays, glaze, over, plain, punched, WHITE_FRAME, type Dress } from './parts/dress.ts';
import { doorway } from './parts/entrance.ts';
import type { Front, Skin } from './parts/front.ts';
import { farBars } from './parts/outside.ts';
import { hut, lantern } from './parts/roof.ts';
import { BLACK, GREY_PLASTER, PALE, RED, STAINED, WHITE } from './parts/skins.ts';

/**
 * Faculty of Architecture, block N of 2015. Towards the asphalt road: a wing of two storeys with a red balcony and a red roof edge, on its long side an
 * outdoor stair on a red string and the great stair behind sloping glass, at its end the white wall of the three-storey part. Origin: middle of the
 * footprint; -Z looks south-west, +X north-west. Plan: OpenStreetMap; the sides to the road measured in a film of the owner of the game (December
 * 2026), the court after the text of the architects, the side to Mimarlık Sokağı after the neighbouring blocks.
 */
type B = ModelBuilderApi;
const LOW: readonly Vec2[] = [[-29.3, 7.7], [-29.3, -13.6], [0.1, -13.6], [0.1, -1.5], [-8.1, -1.5], [-8.1, 7.7]];
const HIGH: readonly Vec2[] = [[30.5, 9.4], [22.8, 9.4], [22.8, 14.7], [-8.1, 14.7], [-8.1, -1.5], [17.4, -1.5], [17.4, -13.7], [30.5, -13.8]];
const WOOD: Skin = ['wood-light', '#9b6a42'], ORANGE = '#c8753a', GLASS = '#5b6d78';
/** Balcony band and roof band: foot and head over the ground. */
const BALCONY = [4.45, 5.7] as const, ROOF = [7.65, 8.8] as const, PODIUM = 1.2;
const white = plain(WHITE);

/** Low wing: a large window every 4.55 m, slits of the basement under it, glass behind the balcony. */
const wing: Dress = (f) => {
  const n = Math.max(1, Math.round((f.w - 1.4) / 4.55)), step = (f.w - 1.4) / n, cols = Array.from({ length: n }, (_, i) => 0.7 + step * (i + 0.5));
  const low = cols.map((u) => [u - 1.33, u + 1.33] as const), high = cols.map((u) => [u - 1.75, u + 1.75] as const);
  f.skin(PALE).sheet(0, BALCONY[0], low, [[1.2, 3.75]], 0.22);
  f.skin(WHITE).sheet(BALCONY[0], f.h, high, [[4.7, 7.1]], 0.22);
  for (const [a, c] of low) glaze(f, a, 1.2, c, 3.75, 0.22, { grid: [3, 3], frame: WHITE_FRAME, bar: 0.08, tint: GLASS }), farBars(f, a, 1.2, c, 3.75, 3, 3, WHITE_FRAME);
  for (const [a, c] of high) glaze(f, a, 4.7, c, 7.1, 0.22, { grid: [4, 1], frame: WHITE_FRAME, bar: 0.09, tint: '#4c3634' }), farBars(f, a, 4.7, c, 7.1, 4, 1, WHITE_FRAME);
  if (f.b.detail) for (const u of cols) for (const k of [-0.75, 0.75]) f.skin(BLACK).rect(u + k - 0.5, 0.06, u + k + 0.5, 0.34, 0.012).skin(['concrete', '#c4c2bc']).block(u + k - 0.56, 0.34, u + k + 0.56, 0.4, 0.05);
};
/** Great stair behind glass: the lower edge climbs with the flight. */
function stairGlass(f: Front): void {
  // `s` counts from the east corner as in the film, seen from the road it runs to the right.
  const { b } = f, k = f.w / 23.6, at = (s: number, y: number, d: number): Vec3 => f.at(s * k, y, d), low = (s: number): number => Math.max(2.05, 6.43 - (s - 9.6) * 0.411), [y1, d] = [7.5, 0.05];
  f.skin(GREY_PLASTER).rect(0, 0, f.w, f.h);
  b.mat('window', '#8b9aa4').polygon([at(9.6, 6.43, d), at(20.25, 2.05, d), at(23.55, 2.05, d), at(23.55, y1, d), at(10.1, y1, d)]);
  if (b.lod === 2) return;
  const bar = (p: Vec3, q: Vec3, r: number): unknown => b.mat(...WHITE_FRAME).tube([p, q], r, { segments: 4 });
  bar(at(9.6, 6.43, d), at(20.25, 2.05, d), 0.07), bar(at(20.25, 2.05, d), at(23.55, 2.05, d), 0.07), bar(at(10.1, y1, d), at(23.55, y1, d), 0.07), bar(at(9.6, 6.43, d), at(10.1, y1, d), 0.07);
  if (!b.detail) return;
  for (let s = 11.05; s < 23.5; s += 0.93) bar(at(s, low(s), d), at(s, y1, d), 0.032);
  for (const y of [3.42, 4.78, 6.14]) bar(at(Math.max(9.8, 9.6 + (6.43 - y) / 0.411), y, d), at(23.55, y, d), 0.026);
  for (const [s, y] of [[13.2, 3.7], [13.9, 3.2]] as const) f.skin(BLACK).block(s * k, y, s * k + 0.55, y + 0.42, 0.03).skin(GREY_PLASTER).block(s * k + 0.05, y + 0.12, s * k + 0.5, y + 0.18, 0.06).block(s * k + 0.05, y + 0.26, s * k + 0.5, y + 0.32, 0.06);
}
const ribbon: Dress = punched({ wall: WHITE, size: [2.6, 1.7], sill: 1.1, every: 3.4, margin: 0.6, glazing: { grid: [3, 1], frame: WHITE_FRAME, tint: GLASS } });
const banded: Dress = over(ribbon, (f) => { for (const y of f.levels.slice(1, -1)) f.skin(RED).block(0, y - 0.25, f.w, y + 0.35, 0.12); });
/** North side of the high part: a deep ground floor behind grey fins, one of them red. */
const fins: Dress = over(ribbon, (f) => {
  f.skin(BLACK).rect(1, 0.2, f.w - 1, 3.6, 0.02);
  if (f.b.lod < 2) for (let i = 0, n = Math.round((f.w - 2) / 1.5); i <= n; i++) f.skin(i % 4 === 1 ? RED : GREY_PLASTER).block(1 + ((f.w - 2) * i) / n - 0.09, 0, 1 + ((f.w - 2) * i) / n + 0.09, 3.7, 0.5, 0, false);
});
const studio: Dress = over(
  bays({ wall: WHITE, every: 4.8, pier: 0, from: 0.5, to: 7.2, margin: 1.2, slab: 0.5, slabs: BLACK, deep: 0.5, glazing: { grid: [4, 2], frame: BLACK } }),
  (f) => {
    const n = f.b.lod === 0 ? Math.round((f.w - 2.4) / 0.55) : f.b.lod === 1 ? 16 : 0;
    for (let i = 0; i < n; i++) f.skin(WOOD).block(1.2 + ((f.w - 2.4) * (i + 0.5)) / n - 0.06, 4.6, 1.2 + ((f.w - 2.4) * (i + 0.5)) / n + 0.06, 7.4, 0.42, 0.06, false);
  },
);
/** Glass of the inner street with the orange wall behind it. */
const hall: Dress = over(bays({ wall: WHITE, every: 4, pier: 0.2, piers: BLACK, from: 0.15, to: 11.6, margin: 0.4, slab: 0.35, slabs: BLACK, deep: 0.35, glazing: { grid: [3, 3], frame: BLACK, tint: ORANGE } }), (f) => {
  f.skin(RED).block(f.w / 2 - 3, 2.9, f.w / 2 + 3, 3.25, 2.2);
  doorway(f, { w: 3.6, h: 2.6, d: 0.1, steps: 1, name: 'MİMARLIK FAKÜLTESİ', letters: [0.5, 12.2, 0.04], main: true });
});

/** Red bands of the low wing: the balcony round the eastern corner, the roof edge on three sides. */
function bands(b: B): void {
  const [y0, y1] = BALCONY, h = y1 - y0;
  b.mat(...RED).box(0.16, h, 23.7, { x: -30.52, y: y0, z: -2.65 }).box(6.6, h, 0.16, { x: -27.3, y: y0, z: 9.12 }).box(30.6, h, 0.16, { x: -15.3, y: y0, z: -14.5 });
  b.solid(() => b.mat(...PALE).box(1.2, 0.2, 23.6, { x: -29.9, y: y0, z: -2.65 }).box(6.6, 0.2, 1.4, { x: -27.3, y: y0, z: 8.4 }).box(30.6, 0.2, 0.9, { x: -15.3, y: y0, z: -14.05 }));
  b.collideBox(0.16, h, 23.7, { x: -30.52, y: y0, z: -2.65 }).collideBox(6.6, h, 0.16, { x: -27.3, y: y0, z: 9.12 });
  // The roof reaches over the balcony.
  b.mat(...RED).box(1.7, ROOF[1] - ROOF[0], 0.2, { x: -29.55, y: ROOF[0], z: 8.4 }).box(0.2, ROOF[1] - ROOF[0], 0.7, { x: -28.8, y: ROOF[0], z: 8.05 }).box(0.2, ROOF[1] - ROOF[0], 22.9, { x: -30.3, y: ROOF[0], z: -3 }).box(30.5, ROOF[1] - ROOF[0], 0.2, { x: -15.1, y: ROOF[0], z: -14.4 });
  b.mat(...WHITE).box(1.1, 0.12, 22.7, { x: -29.8, y: ROOF[0] + 0.02, z: -3 }).box(30.3, 0.12, 0.9, { x: -15.1, y: ROOF[0] + 0.02, z: -13.95 });
  if (b.lod === 2) return;
  b.mat('roof-felt', '#8b8983').box(1.1, 0.05, 22.7, { x: -29.8, y: ROOF[1] - 0.4, z: -3 });
  for (const [x, z, foot] of [[-30.35, 8.9, 1.1], [-29.1, 7.95, 0], [-29.1, 8.2, 0], [-24.1, 9, PODIUM]] as const) {
    if (foot) b.mat(...PALE).box(0.62, foot + 0.6, 0.62, { x, y: -0.6, z });
    b.mat('metal-painted', '#d9dad8').cylinder(0.055, y0 - foot, { x, y: foot, z, segments: 8 });
    b.collideCylinder(0.08, y0, { x, z });
  }
}

/** Podium along the wall, the outdoor stair up to the balcony with its red string, steps down beside the white wall. */
function outdoorStair(b: B): void {
  b.solid(() => b.mat(...STAINED).box(20.8, PODIUM + 1.2, 3.2, { x: -18.5, y: -1.2, z: 9.3 }).box(1.7, PODIUM + 1.2, 1.4, { x: -8.95, y: -1.2, z: 11.6 }));
  if (b.lod === 2) return;
  b.at({ x: -8.95, y: -0.3, z: 12.3 + 1.6, ry: Math.PI }, () => b.solid(() => b.mat(...STAINED).stairs(1.7, 0.25, 0.32, 5, { solid: true })));
  // The flight climbs from north-west to south-east; its foot lies 14.8 m from the corner.
  const foot = -30.5 + 14.8 * 0.95, top = -24, steps = 20, run = (foot - top) / steps, rise = (BALCONY[0] + 0.2 - PODIUM) / steps;
  b.at({ x: foot, y: PODIUM, z: 8.95, ry: -Math.PI / 2 }, () => {
    b.solid(() => b.mat('concrete', '#8f8f8c').stairs(1.5, rise, run, steps));
    const l = foot - top, up = rise * steps;
    // Seen from the road: a red board that hides the steps, cut off square at its foot. The board towards the wall is not seen.
    const [n, m] = [0.78, 0.92], p = (x: number, [z, y]: Vec2): Vec3 => [x, y, z], [a, c, d, e]: Vec2[] = [[-0.25, -0.1], [0.12, 0.92], [l + 0.4, up + 1.1], [l + 0.4, up - 0.12]];
    b.mat(...RED).quad(p(m, a), p(m, e), p(m, d), p(m, c)).quad(p(n, c), p(n, d), p(n, e), p(n, a)).quad(p(m, c), p(m, d), p(n, d), p(n, c)).quad(p(n, a), p(n, e), p(m, e), p(m, a)).quad(p(n, a), p(m, a), p(m, c), p(n, c));
    b.collideBox(0.14, 0.95, 0.1, { x: 0.85, z: 0 });
  });
  b.mat('metal-painted', '#8d8f8f').box(1.2, 1.4, 0.05, { x: -24.2, y: 2.3, z: 7.73 });
}

export default {
  build(b) {
    const low = body(b, { plan: LOW, storeys: [4.55, 3.4], parapet: 0.4, wall: white, coping: RED, sides: { left: wing, front: wing }, edges: { 5: stairGlass, 1: studio } });
    const high = body(b, { plan: HIGH, storeys: [4.4, 3.9, 3.9], parapet: 1.3, wall: white, coping: WHITE, sides: { front: banded, back: ribbon, left: white, right: banded }, edges: { 2: fins, 4: over(white, (f) => f.b.lod < 2 && f.w > 24 ? hall(f.part(f.w - 16.2, f.w)) : undefined), 5: hall } });
    bands(b);
    outdoorStair(b);
    // Fins over the roof of the great stair: at noon their shadow walks down the white wall in steps.
    b.mat(...GREY_PLASTER).box(20.6, 1.05, 0.3, { x: -18.4, y: 8.35, z: 7.55, skip: 'b' }).mat(...WHITE).box(20.6, 0.08, 0.36, { x: -18.4, y: 9.36, z: 7.55 });
    if (b.lod < 2) b.instances(Array.from({ length: 17 }, (_, i) => ({ x: -28.2 + i * 1.2, y: 9.4, z: 6.95 })), () => b.box(0.3, 0.75, 1.4, { skip: 'b' }));
    if (b.detail) b.at({ x: -8.14, y: PODIUM, z: 8.9, ry: Math.PI / 2 }, () => b.mat('metal-painted', '#e4e4df').box(0.9, 2.05, 0.05).mat('window', '#7f8b90').box(0.7, 0.8, 0.02, { y: 1.05, z: -0.03 }));
    b.mat('metal-painted', '#c9cbca').cylinder(0.05, 11.5, { x: -8.2, y: 1.2, z: 12.6, segments: 6 });
    lantern(b, 18, 3.4, 0.8, 0.8, { x: 5, z: 6, y: high }, true);
    hut(b, 5, 2.4, 5, { x: -16, z: -5, y: low });
    hut(b, 4, 2.4, 4, { x: 24, z: -2, y: high });
    // The learning tree of the court: a trunk of steel tubes that open like branches.
    if (b.lod < 2) b.at(9, 0, -8, () => {
      b.mat('steel', '#8a8f92');
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, [c, s] = [Math.cos(a), Math.sin(a)];
        b.tube([[c * 0.18, 0, s * 0.18], [c * 0.22, 2.2, s * 0.22], [c * 1.1, 4, s * 1.1], [c * 2.3, 5.2, s * 2.3]], 0.055, { segments: 6, elbow: 0.6 });
        if (b.detail) for (const k of [-0.35, 0.35]) b.tube([[c * 1.1, 4, s * 1.1], [Math.cos(a + k) * 1.9, 5.6, Math.sin(a + k) * 1.9]], 0.035, { segments: 5 });
      }
      b.collideCylinder(0.3, 2.5);
      b.mat('wood-deck').lathe([[1.3, 0], [1.3, 0.45], [0.8, 0.45], [0.8, 0]], { segments: 20 });
      b.anchor('sit.1', [0, 0.45, -1.05], 0).anchor('sit.2', [0.91, 0.45, 0.52], -2.09);
    });
  },
} satisfies LandmarkBuilder;
