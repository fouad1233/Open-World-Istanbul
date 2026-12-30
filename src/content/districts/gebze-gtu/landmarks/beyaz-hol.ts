import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { drawProp } from '@kit/props/index.ts';
import { glaze, WHITE_FRAME } from './parts/dress.ts';
import { Front } from './parts/front.ts';
import { farBars, wheelieBin } from './parts/outside.ts';
import { BROWN_TILES, WHITE } from './parts/skins.ts';

/**
 * White hall at the end of the car park: one high storey, a band of small windows under a deep eaves board, steel double doors, a low hipped roof with
 * two flues, containers along the wall. Not in OpenStreetMap: place and size measured in a film of the owner of the game (December 2026). Origin:
 * middle of the hall; -Z looks east to the car park, +X south.
 */
const [W, D, SOFFIT, EDGE] = [16, 15, 4.95, 5.87];

/** One side: pilasters at the ends and between the bays, windows from 3.4 to 4.45 m, seven to a bay. */
function side(b: ModelBuilderApi, w: number, doors: readonly (readonly [number, number])[]): void {
  const f = new Front(b, w, SOFFIT, [0, SOFFIT]), n = 2, step = w / n;
  f.skin(WHITE).rect(0, -1, w, SOFFIT);
  for (let i = 0; i < n; i++) glaze(f, step * i + 0.62, 3.42, step * (i + 1) - 0.62, 4.45, -0.02, { grid: [7, 1], frame: WHITE_FRAME, bar: 0.09, tint: '#6d7574' }), farBars(f, step * i + 0.62, 3.42, step * (i + 1) - 0.62, 4.45, 7, 1, WHITE_FRAME);
  if (b.lod < 2) for (let i = 0; i <= n; i++) f.skin(WHITE).block(Math.max(0, step * i - 0.28), -1, Math.min(w, step * i + 0.28), SOFFIT, 0.14, 0, false);
  if (!b.detail) return;
  for (const [u, h] of doors) {
    f.skin(['metal-painted', '#e3e3de']).block(u - 1.1, 0.05, u + 1.1, h, 0.035);
    f.skin(['metal-painted', '#a9aaa6']).rect(u - 0.008, 0.05, u + 0.008, h, 0.04).rect(u - 1.14, h, u + 1.14, h + 0.03, 0.04);
    for (const s of [-1, 1]) f.skin(['metal-painted', '#7e8282']).block(u + s * 0.1 - 0.06, 1.05, u + s * 0.1 + 0.06, 1.09, 0.09, 0.03);
  }
}

export default {
  build(b) {
    const at = [[0, -D / 2, 0, W, [[4.6, 1.95], [12.7, 2.4]]], [0, D / 2, Math.PI, W, [[5, 2.4]]], [-W / 2, 0, Math.PI / 2, D, []], [W / 2, 0, -Math.PI / 2, D, [[7.5, 2.4]]]] as const;
    for (const [x, z, ry, w, doors] of at) b.at({ x, z, ry }, () => side(b, w, doors));
    b.collideBox(W, EDGE, D);
    b.mat(...WHITE).box(W + 1.3, EDGE - SOFFIT, D + 1.3, { y: SOFFIT });
    b.mat(...BROWN_TILES).roof('hip', W + 1.1, D + 1.1, 2.85, { y: EDGE, overhang: 0, thickness: 0.05 });
    if (b.lod === 2) return;
    b.mat('steel', '#b9bcbb').cylinder(0.32, 1.5, { x: -3.4, y: 7.3, z: 2.4, segments: 12 }).cylinder(0.4, 0.14, { x: -3.4, y: 8.62, z: 2.4, segments: 12 }).cylinder(0.2, 1.2, { x: -1.2, y: 7.7, z: 2.6, segments: 10 });
    for (const x of [-7.4, 7.6]) b.mat('metal-painted', '#b9bcba').box(0.36, 0.3, 0.1, { x, y: EDGE + 0.12, z: -D / 2 - 0.5 });
    if (!b.detail) return;
    drawProp(b, 'waste-container', { x: 0.2, z: -D / 2 - 1.3 }), drawProp(b, 'waste-container', { x: -1.75, z: -D / 2 - 1.35 }, 2);
    wheelieBin(b, { x: -3.5, z: -D / 2 - 1.1 }, '#24483f'), wheelieBin(b, { x: -4.2, z: -D / 2 - 1.1 }, '#1f3f38');
    b.mat('paper', '#b08a5c').box(1, 0.95, 0.4, { x: -3.2, z: -D / 2 - 0.45 });
    b.mat('metal-painted', '#5f5148').cone(0.26, 0.75, { x: 4.3, z: -D / 2 - 0.9, segments: 14 });
    // Lean-to with dark netting on the north side.
    b.mat('metal-painted', '#33403d').box(2.4, 0.08, 6, { x: -W / 2 - 1.4, y: 3, z: -2 });
    for (const z of [-4.9, 0.9]) b.box(0.08, 3, 0.08, { x: -W / 2 - 2.5, z });
    b.mat('fabric', '#22342f').box(0.03, 2.3, 5.8, { x: -W / 2 - 2.5, z: -2 }).mat('plastic', '#2c4f8e').box(0.9, 1.1, 1.2, { x: -W / 2 - 1.3, z: -3.6 });
  },
} satisfies LandmarkBuilder;
