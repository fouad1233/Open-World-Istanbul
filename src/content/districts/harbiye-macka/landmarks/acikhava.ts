import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/**
 * Harbiye open-air theatre (Cemil Topuzlu): half round of stone steps with red seats, stage with a light truss.
 * Origin at the centre of the arc; −Z looks to the stage, the audience climbs towards +Z.
 */
const ROWS = 15, SEGMENTS = 22, INNER = 14, DEPTH = 2.1, STEP = 0.48, SWEEP = Math.PI * 1.12;

function rows(b: ModelBuilderApi): void {
  const every = b.lod === 2 ? 3 : 1;
  for (let k = every - 1; k < ROWS; k += every) {
    const r = INNER + (k + 0.5) * DEPTH, h = (k + 1) * STEP, chord = (r * SWEEP) / SEGMENTS;
    for (let i = 0; i < SEGMENTS; i++) {
      // Two aisles stay free of seats.
      const a = -SWEEP / 2 + ((i + 0.5) * SWEEP) / SEGMENTS, aisle = i === 7 || i === 14;
      b.at({ x: Math.sin(a) * r, z: Math.cos(a) * r, ry: a }, () => {
        b.solid(() => void b.mat('limestone', '#c3b8a4').box(chord + 0.25, h, DEPTH * every, { skip: 'bk' }));
        if (!aisle && b.lod < 2) b.mat('paint', k < 4 ? '#e8e2d6' : '#a5262c').box(chord - 0.2, 0.14, 0.55, { y: h, z: 0.35 });
      });
    }
  }
}

export default {
  build(b) {
    rows(b);
    const R = INNER + ROWS * DEPTH, top = ROWS * STEP;
    // Outer wall round the back of the top row.
    for (let i = 0; i < SEGMENTS; i++) {
      const a = -SWEEP / 2 + ((i + 0.5) * SWEEP) / SEGMENTS;
      b.at({ x: Math.sin(a) * (R + 0.4), z: Math.cos(a) * (R + 0.4), ry: a }, () => {
        b.mat('plaster', '#d8cdb8').box(((R + 0.8) * SWEEP) / SEGMENTS + 0.15, top + 1.2, 0.6).collideBox((R * SWEEP) / SEGMENTS, top + 1.2, 0.6);
      });
    }
    b.mat('limestone', '#b5ab98').cylinder(INNER - 0.5, 0.08, { segments: 32 });
    // Stage, its black backdrop and the steel truss.
    b.mat('wood-painted', '#3b2c22').box(30, 1.3, 11, { z: -14 }).collideBox(30, 1.3, 11, { z: -14 });
    b.mat('paint', '#14131a').box(26, 8, 0.4, { y: 1.3, z: -19 });
    for (const x of [-14, 14]) for (const z of [-19, -9.5]) b.mat('metal-painted', '#8b9097').box(0.45, 12, 0.45, { x, z });
    for (const z of [-19, -9.5]) b.mat('metal-painted', '#8b9097').box(28.5, 0.6, 0.45, { y: 11.4, z });
    for (const x of [-14, 14]) b.mat('metal-painted', '#8b9097').box(0.45, 0.6, 9.5, { x, y: 11.4, z: -14.25 });
    b.mat('paint', '#1b1b22').box(30, 0.3, 11, { y: 12, z: -14.25 });
    b.at({ y: 6.2, z: -18.7, ry: Math.PI }, () => b.sign('HARBİYE AÇIKHAVA', 18, 2.2, { background: '#3b1650', color: '#ffd27a', glow: 1 }));
    b.sign('HARBİYE AÇIKHAVA', 14, 1.8, { y: 4, z: -19.24, background: '#3b1650', color: '#ffd27a', glow: 1 });
    for (let i = 0; i < 8; i++) b.mat('iron-black').box(0.5, 0.6, 0.6, { x: -10.5 + i * 3, y: 10.8, z: -9.5 });
    for (const x of [-16.5, 16.5]) b.mat('iron-black').box(2, 6.3, 1.6, { x, z: -10 });
    for (const [x, c] of [[-9, '#ff6ab0'], [0, '#ffd9a0'], [9, '#6ab8ff']] as const) b.light([x, 10, -10], { color: c, intensity: 220, range: 22, when: 'night' });
    let n = 1;
    for (const k of [1, 4, 8]) for (const a of [-1.2, -0.7, -0.15, 0.15, 0.7, 1.2]) {
      const r = INNER + (k + 0.5) * DEPTH + 0.35;
      b.anchor(`sit.${n++}`, [Math.sin(a) * r, (k + 1) * STEP + 0.14, Math.cos(a) * r], a);
    }
    b.anchor('stage.1', [0, 1.3, -13], Math.PI).anchor('photo.1', [0, top, R - 2], 0);
  },
} satisfies LandmarkBuilder;
