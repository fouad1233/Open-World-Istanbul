import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import { drawProp } from '@kit/props/index.ts';
import { body, rect } from './parts/body.ts';
import { glaze, over, plain, punched, WHITE_FRAME, type Dress } from './parts/dress.ts';
import { ballBush } from './parts/green.ts';
import { acUnit } from './parts/outside.ts';
import { BROWN_TILES, WHITE } from './parts/skins.ts';

/**
 * The white house round a court behind the main gate: computer centre, institute of natural sciences and continuing education. Two wings with blank
 * gables and deep white eaves, a pavilion of three storeys in the corner. Origin: middle of the footprint; -Z looks east through the open side of the
 * court, +X south. Plan: OpenStreetMap; gables, eaves and windows after a film of the owner of the game (December 2026) from the gate.
 */
type B = ModelBuilderApi;
const pairs: Dress = punched({ wall: WHITE, size: [1.05, 1.35], sill: 1.05, every: 3.6, group: 2, gap: 0.5, margin: 0.6, glazing: { grid: [2, 1], frame: WHITE_FRAME, tint: '#5b6a72' } });
const white = plain(WHITE);
/** Glazed ground floor of the back wing, small windows above. */
const gallery: Dress = over(pairs, (f) => {
  f.skin(WHITE).rect(0, 0, f.w, 3.1, 0.02);
  glaze(f, 0.6, 0.9, f.w - 0.6, 2.7, -0.06, { grid: [Math.max(2, Math.round(f.w / 1.3)), 1], frame: WHITE_FRAME, bar: 0.12, tint: '#46545c' });
});

/** Long wing over x0..x1, z0..z1 (ridge along z): walls, eaves board on both sides, tiled roof, blank gables. */
function wing(b: B, x0: number, x1: number, z0: number, z1: number, inner: Dress, outer: Dress, court: 'left' | 'right'): void {
  const [x, z, w, d] = [(x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0], rise = w * 0.2;
  const top = body(b, { plan: rect(x, z, w, d), storeys: [3.45, 3.25], parapet: 0, wall: white, sides: { left: court === 'left' ? inner : outer, right: court === 'right' ? inner : outer } });
  b.mat(...WHITE);
  for (const s of [-1, 1]) b.box(0.75, 1, d + 0.3, { x: x + s * (w / 2 + 0.3), y: top - 0.35, z });
  for (const s of [-1, 1]) b.at({ x, y: top, z: z + s * d / 2, ry: s < 0 ? 0 : Math.PI }, () => {
    const h = w / 2 + 0.67;
    b.polygon([[h, 0.65, -0.05], [-h, 0.65, -0.05], [0, rise + 0.72, -0.05]]).quad([h, -0.35, -0.05], [-h, -0.35, -0.05], [-h, 0.65, -0.05], [h, 0.65, -0.05]);
  });
  b.mat(...BROWN_TILES).roof('gable', w + 1.36, d + 0.24, rise, { x, y: top + 0.67, z, overhang: 0, thickness: 0.1 });
}

/** The wing to the car park: two storeys to the court, three to the north, one slope of tiles over both, a tall blank wall to the east. */
function north(b: B): void {
  const [x0, x1, z0, z1] = [-30.6, -20, -32, 18], [low, high, z, d] = [7.4, 10.5, (z0 + z1) / 2, z1 - z0];
  body(b, { plan: rect(-24.2, z, 8.4, d), storeys: [3.45, 3.25], parapet: 0, wall: white, sides: { right: pairs } });
  body(b, { plan: rect(-29.5, z, 2.2, d), storeys: [3.45, 3.25, 3.05], parapet: 0, wall: white, sides: { left: pairs } });
  b.mat(...WHITE).box(0.75, 1.05, d + 0.3, { x: x1 + 0.3, y: low - 1.05, z }).box(0.75, 1.15, d + 0.3, { x: x0 - 0.3, y: high - 1.15, z });
  for (const s of [-1, 1]) {
    const e = z + (s * d) / 2 + s * 0.06, p = [[x1 + 0.6, low - 1, e], [x0 - 0.6, high - 1.1, e], [x0 - 0.6, high + 0.05, e], [x1 + 0.6, low + 0.05, e]] as const, q = [[x1, low - 2, e], [x0, low - 2, e], [x0, high - 1, e], [x1, low - 0.9, e]] as const;
    // The board under the roof edge stands out a little and draws the line across the gable.
    if (s < 0) b.quad(q[0], q[1], q[2], q[3]).at(0, 0, -0.12, () => b.quad(p[0], p[1], p[2], p[3])).quad([p[0][0], p[0][1], e - 0.12], [p[0][0], p[0][1], e], [p[1][0], p[1][1], e], [p[1][0], p[1][1], e - 0.12]);
    else b.quad(q[3], q[2], q[1], q[0]).quad(p[3], p[2], p[1], p[0]);
  }
  b.mat(...BROWN_TILES).at({ x: (x0 + x1) / 2, y: low + 0.06, z, ry: -Math.PI / 2 }, () => b.roof('shed', d + 0.4, x1 - x0 + 1.4, high - low, { overhang: 0, thickness: 0.1 }));
}

export default {
  build(b) {
    north(b);
    wing(b, 20.2, 34.2, -23.6, 14.8, pairs, pairs, 'left');
    const back: readonly Vec2[] = [[-20, 18], [16.9, 18], [16.9, 14], [31.6, 14], [31.6, 28.2], [-20, 28.2]], top = body(b, { plan: back, storeys: [3.45, 3.25], parapet: 0.9, wall: pairs, coping: WHITE, sides: { front: gallery } });
    b.mat(...WHITE).box(36.9, 0.9, 0.7, { x: -1.5, y: top, z: 17.8 }).mat(...BROWN_TILES).roof('hip', 51, 9.6, 1.9, { x: 5.8, y: top + 0.6, z: 23.1, overhang: 0, thickness: 0.05 });
    const high = body(b, { plan: rect(-27, 23, 14.2, 18), storeys: [3.45, 3.25, 3.25], parapet: 0, wall: pairs });
    b.mat(...WHITE).box(15.8, 1.15, 19.6, { x: -27, y: high - 0.2, z: 23 }).mat(...BROWN_TILES).roof('hip', 15.7, 19.5, 2.4, { x: -27, y: high + 0.95, z: 23, overhang: 0, thickness: 0.05 });
    b.at({ x: -1, z: 18 }, () => {
      b.mat(...WHITE).box(6, 0.25, 2.6, { y: 3, z: -1.3 });
      doorwayOf(b);
    });
    if (!b.detail) return;
    // The gable to the car park: a small door under a sheet of steel, two outdoor units, the plate of the institute.
    for (const [x, y] of [[-27.5, 2.6], [-23.4, 2.5]] as const) acUnit(b, { x, y, z: -32.05 });
    b.at({ x: -29.2, z: -32.05 }, () => b.door(1, 2.1, { style: 'glass' }).mat('metal-painted', '#8d9290').box(1.8, 0.06, 1, { y: 2.5, z: -0.5 }));
    b.sign('FEN BİLİMLERİ ENSTİTÜSÜ', 2.4, 0.5, { x: -21.8, y: 2.9, z: -32.12, background: '#eef0f0', color: '#28385c' });
    b.sign('SÜREKLİ EĞİTİM MERKEZİ', 2.4, 0.5, { x: 22.6, y: 2.9, z: -23.72, background: '#eef0f0', color: '#28385c' });
    for (let i = 0; i < 6; i++) acUnit(b, { x: 20.2, y: 3.3 + (i % 2) * 0.15, z: -20 + i * 5.4, ry: Math.PI / 2 }), acUnit(b, { x: -20.02, y: 3.3, z: -27 + i * 6.6, ry: -Math.PI / 2 });
    for (const [x, z, r] of [[-18.4, -26, 0.9], [-18.2, -21, 1.05], [-18.4, -15.5, 0.95], [-18.4, -9, 1.1], [18, -20, 1.2], [17.8, -14, 0.9], [18, -7, 1], [22.8, -26.6, 1.15], [27.6, -26.8, 1.3], [31.5, -26.4, 1.1], [-25.2, -34.4, 0.9]] as const) ballBush(b, { x, z }, r, r * 1.75);
    drawProp(b, 'bench-iron', { x: -6, z: 14.6 }), drawProp(b, 'bench-iron', { x: 5, z: 14.6 });
  },
} satisfies LandmarkBuilder;

function doorwayOf(b: B): void {
  if (b.lod < 2) b.mat('glass-lit', '#ffe0ad').box(3.4, 2.7, 0.12, { z: -0.08, skip: 'bk' });
  if (b.detail) b.mat('metal-painted', '#e9e9e4').repeat(4, [1.13, 0, 0], () => b.box(0.08, 2.7, 0.06, { x: -1.7, z: -0.16 }));
  b.mat('granite', '#b0aaa2').box(6, 0.12, 3, { z: -1.6 });
  b.anchor('door.main', [0, 0.12, -1.6], 0).light([0, 2.7, -2], { color: '#ffe6bd', intensity: 110, range: 15, when: 'night' });
}
