import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { drum, leadDome, moulding, Parts, rectOutline } from '@kit/ottoman/index.ts';
import { cellRow } from './parts/cells.ts';

/** Fall of the hill from the street to the back, in steps of one cell. */
const STEP = 1.25, CELL = 4.4, STEPS = 6;

/**
 * Third and fourth madrasa on the slope to the Golden Horn. Their cells go down the hill like stairs, one dome below the other:
 * Sinan's answer to a site nobody else wanted. Origin: middle of the plan, y = 0 at the street; −Z looks up to the mosque (south-west).
 */
export default {
  build(b) {
    const parts = new Parts();
    for (const side of [1, -1]) parts.at(b, { x: side * 22, z: 0 }, () => steppedMadrasa(b, parts, side));
    // Narrow stair lane between the two schools.
    if (b.lod < 2) for (let i = 0; i < 9; i++) b.mat('plaza-stone').box(3.4, 6, 4.5, { y: -6.3 - i * 0.9, z: -17.8 + i * 4.45, skip: 'b' });
    parts.flush(b);
  },
} satisfies LandmarkBuilder;

function steppedMadrasa(b: ModelBuilderApi, parts: Parts, side: number): void {
  const wing = 20.3 - CELL / 2 - 0.1;
  // Street wing: the cells look into the court, the street sees windows and a gate.
  parts.at(b, { x: 0, z: -17.6, ry: Math.PI }, () => cellRow(b, parts, { count: 9, pitch: 4.5, depth: CELL, h: 4.9, foot: 3 }));
  b.mat('marble').box(3, 4.6, 0.3, { z: -19.95, skip: 'b' }).mat('wood-dark').box(1.7, 3, 0.2, { z: -20.05, skip: 'b' });
  for (let i = 0; i < STEPS; i++) {
    const y = -STEP * (i + 1), z = -13.2 + i * CELL;
    for (const s of [1, -1]) parts.at(b, { x: s * wing, y, z, ry: s > 0 ? Math.PI / 2 : -Math.PI / 2 }, () => cellRow(b, parts, { count: 1, pitch: CELL, depth: 4.6, foot: 3.4, chimneys: i % 2 === 0 }));
    // Terraces of the court, joined by steps in the middle.
    b.mat('ashlar-rough', '#b9ad94').box(31.2, 5, CELL, { y: y - 5, z, skip: 'b' }).collideBox(31.2, 5, CELL, { y: y - 5, z });
    if (b.lod === 2) continue;
    b.mat(i % 2 ? 'grass' : 'plaza-stone').box(31, 0.05, CELL - 0.3, { y, z });
    if (b.lod === 0) b.mat('marble-grey').at({ y: y - 0.01, z: z - CELL / 2 + 1.2, ry: Math.PI }, () => void b.stairs(3, STEP / 7, 0.18, 7));
  }
  // Lower wing over a high wall, with the lecture hall in its middle.
  const low = -STEP * (STEPS + 0.4);
  parts.at(b, { x: 0, y: low, z: 15.6 }, () => {
    cellRow(b, parts, { count: 9, pitch: 4.5, depth: 5.2, foot: 3.6, basement: true, doors: (i) => Math.abs(i - 4) > 1 });
    b.mat('limestone').box(9, 11.6, 8.6, { y: -3.6, z: 0.5, skip: 'b' }).collideBox(9, 11.6, 8.6, { y: -3.6, z: 0.5 });
    if (b.lod < 2) moulding(b, rectOutline(9, 9.6), 7.5, 0.7);
    b.mat('lead').box(8.8, 0.2, 8.4, { y: 7.95, z: 0.5, skip: 'b' });
    b.at(0, 8, 0.5, () => {
      drum(b, { r: 3.9, h: 1, windows: 8, buttresses: false });
      b.at(0, 1, 0, () => leadDome(b, { r: 4, rise: 3.2, segments: 28 }));
    });
    if (b.lod < 2) for (const x of [-2.4, 0, 2.4]) for (const y of [0.8, 4.4]) b.mat('marble').box(1.4, 2.1, 0.1, { x, y, z: 4.82 }).mat('window', '#4d5a60').box(1.05, 1.75, 0.1, { x, y: y + 0.17, z: 4.86 });
    if (side > 0) b.light([0, 1, 7], { color: '#ffd9a0', intensity: 120, range: 16, when: 'night' });
  });
}
