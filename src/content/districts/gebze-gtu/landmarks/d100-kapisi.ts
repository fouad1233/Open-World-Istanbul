import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';
import type { Skin } from './parts/front.ts';
import { TILE_ROOF, WHITE_METAL } from './parts/skins.ts';

/**
 * Protocol gate on the D-100: three brick pavilions with flat red tiled caps in a half circle, a white beam with the name runs from one to the next.
 * Origin: middle of the footprint; -Z looks north-east to the motorway. Plan: OpenStreetMap; faces after a photograph of the university.
 */
const BRICK: Skin = ['brick', '#84574a'], CREAM: Skin = ['plaster', '#e8dfc6'], PANEL: Skin = ['glass-dark', '#3b4043'];
const H = 5.3;

export default {
  build(b) {
    pavilion(b, -10.4, -4.6, 5.3, 5.4, 0.06);
    pavilion(b, 10.7, -5, 4.9, 5, -0.06);
    // The guard house stands between the lane in and the lane out.
    pavilion(b, 1.6, 4.2, 3, 6.4, 0);
    // Beam: a flat ring of white between the pavilions, 1.8 m deep.
    const arc = (a0: number, a1: number, n: number): void => {
      const at = (a: number, r: number): Vec2 => [0.9 + r * Math.sin(a), -5.4 - r * Math.cos(a) * -1 * 0.86], [r0, r1] = [9.6, 11.4];
      for (let i = 0; i < n; i++) {
        const [p, q] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n], [a, c, d, e] = [at(p, r0), at(q, r0), at(q, r1), at(p, r1)];
        b.mat(...CREAM);
        for (const y of [3.5, 4.75]) b.quad(...(y > 4 ? [[a[0], y, a[1]], [e[0], y, e[1]], [d[0], y, d[1]], [c[0], y, c[1]]] as const : [[a[0], y, a[1]], [c[0], y, c[1]], [d[0], y, d[1]], [e[0], y, e[1]]] as const));
        b.quad([a[0], 3.5, a[1]], [a[0], 4.75, a[1]], [c[0], 4.75, c[1]], [c[0], 3.5, c[1]]).quad([e[0], 3.5, e[1]], [d[0], 3.5, d[1]], [d[0], 4.75, d[1]], [e[0], 4.75, e[1]]);
      }
    };
    const n = b.lod === 0 ? 10 : 4;
    arc(-1.35, -0.3, n);
    arc(0.32, 1.35, n);
    if (b.lod < 2) for (const [x, z] of [[-6.6, 1.3], [8, 1.6]] as const) {
      b.mat(...BRICK).box(0.9, 3.5, 0.9, { x, z });
      b.collideBox(0.9, 3.5, 0.9, { x, z });
    }
    if (!b.detail) return;
    // The name stands on a straight board before the right span, as seen from the road.
    b.at({ x: -5.6, z: -0.3, ry: -0.68 }, () => {
      b.mat(...CREAM).box(7.4, 1.6, 0.2, { y: 3.3 }).mat('metal-painted', '#22315f');
      b.text('GEBZE TEKNİK', 0.56, { y: 4.18, z: -0.1, depth: 0.05 }).text('ÜNİVERSİTESİ', 0.5, { y: 3.48, z: -0.1, depth: 0.05 });
    });
    b.light([1, 3.2, -2], { color: '#ffe9c4', intensity: 200, range: 18, when: 'night' });
  },
} satisfies LandmarkBuilder;

/** Brick block with a white framed dark panel on every side and a low hipped cap. */
function pavilion(b: ModelBuilderApi, x: number, z: number, w: number, d: number, ry: number): void {
  b.at({ x, z, ry }, () => {
    b.mat(...BRICK).box(w, H, d, { skip: 'b' });
    b.collideBox(w, H, d);
    b.mat(...CREAM).box(w + 1, 0.5, d + 1, { y: H }).box(w + 0.5, 0.3, d + 0.5, { y: H - 0.3 });
    if (b.lod < 2) b.mat('ashlar-rough', '#a39c90').box(w + 0.16, 0.7, d + 0.16);
    b.mat(...TILE_ROOF).roof('hip', w + 1, d + 1, 0.9, { y: H + 0.5, overhang: 0.1, thickness: 0.1 });
    if (b.lod === 2) return;
    for (const [r, half, wide] of [[0, d / 2, w], [Math.PI, d / 2, w], [Math.PI / 2, w / 2, d], [-Math.PI / 2, w / 2, d]] as const) b.at({ ry: r }, () => {
      b.at(0, 0, -half, () => {
        b.mat(...PANEL).box(wide * 0.42, 3.3, 0.06, { y: 1.1, z: -0.02 });
        b.mat(...WHITE_METAL);
        for (const s of [-1, 1]) b.box(0.22, 3.75, 0.16, { x: s * (wide * 0.21 + 0.11), y: 0.88, z: -0.03 }).box(wide * 0.42 + 0.44, 0.22, 0.16, { y: s < 0 ? 0.88 : 4.41, z: -0.03 });
        if (b.detail) b.box(0.05, 3.3, 0.1, { y: 1.1, z: -0.03 }).box(wide * 0.42, 0.05, 0.1, { y: 2.7, z: -0.03 });
      });
    });
  });
}
