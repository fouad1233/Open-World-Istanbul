import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';
import { drawProp } from '@kit/props/index.ts';
import { birdBoard, campusMap, readingBoard } from './parts/boards.ts';
import { campusLamp, logRing, shelter, steelBin } from './parts/garden.ts';
import { ballBush } from './parts/green.ts';
import { wheelieBin } from './parts/outside.ts';

/**
 * Lawn between the road under the pines and the café: rings of log benches, picnic tables, a shelter, boards at the kerb, grey sails over the tables of
 * the café. Origin: the middle of the lawn; -Z looks north, +X east. Places measured in a film of the owner of the game (December 2026).
 */
const SOUTH = Math.PI;

/** Sail between four masts, two corners high, two low. */
function sail(b: ModelBuilderApi, c: readonly [Vec3, Vec3, Vec3, Vec3]): void {
  const n = b.detail ? 8 : 3, at = (u: number, v: number): Vec3 => {
    // The edges are drawn in like those of stretched cloth.
    const k = (t: number): number => 0.5 + (t - 0.5), w = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], p = [0, 1, 2].map((i) => c.reduce((s, q, j) => s + q[i]! * w[j]!, 0)), m = [0, 2].map((i) => c.reduce((s, q) => s + q[i]! / 4, 0)), pull = 0.22 * Math.max(k(u) * (1 - k(u)), k(v) * (1 - k(v))) * 4 * Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) * 2 * (Math.min(u, 1 - u, v, 1 - v) < 0.02 ? 1 : 0.6);
    return [p[0]! + (m[0]! - p[0]!) * pull * 0.6, p[1]!, p[2]! + (m[1]! - p[2]!) * pull * 0.6];
  };
  b.mat('canvas-awning', '#d5d3cd');
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const q = [at(i / n, j / n), at((i + 1) / n, j / n), at((i + 1) / n, (j + 1) / n), at(i / n, (j + 1) / n)] as const;
    b.quad(q[0], q[1], q[2], q[3]).quad(q[3], q[2], q[1], q[0]);
  }
  b.mat('metal-painted', '#c3c6c7');
  for (const [x, y, z] of c) if (y > 3.5) {
    const out = [x * 1.0 + (x - (c[0][0] + c[2][0]) / 2) * 0.12, z + (z - (c[0][2] + c[2][2]) / 2) * 0.12] as const;
    b.tube([[out[0], 0, out[1]], [x, y + 0.15, z]], 0.07, { segments: 6 });
    b.collideCylinder(0.12, 3, { x: out[0], z: out[1] });
  } else if (b.detail) b.tube([[x, y, z], [x + (x - (c[0][0] + c[2][0]) / 2) * 0.3, 0, z + (z - (c[0][2] + c[2][2]) / 2) * 0.3]], 0.015, { segments: 4 });
}

export default {
  build(b) {
    b.at({ x: 26.4, z: 14.4, ry: SOUTH }, () => birdBoard(b));
    b.at({ x: 23, z: 14.7, ry: SOUTH }, () => readingBoard(b));
    b.at({ x: 15.7, z: 14.6, ry: SOUTH - 0.45 }, () => campusMap(b));
    for (const [x, z] of [[9.6, 7.3], [1.2, 10.1], [5.6, 2.4]] as const) logRing(b, { x, z, ry: x });
    for (const [x, z, ry] of [[17.5, 7.8, 0.5], [12.6, 1.2, 0.7], [15.2, 2.6, 0.7], [-20.6, 8.6, 0.1]] as const) if (b.lod < 2) drawProp(b, 'picnic-table', { x, z, ry }, 1);
    b.mat('bark', '#7a6a58').cylinder(0.26, 0.6, { x: 15.9, z: 8.9, segments: 9 });
    b.at({ x: -20.6, z: 8.6, ry: 0.1 }, () => shelter(b));
    b.at({ x: 24.5, z: -3.5, ry: 0.3 }, () => shelter(b));
    if (b.lod < 2) {
      drawProp(b, 'bench-iron', { x: -22.9, z: 11.9, ry: 2.1 }), drawProp(b, 'bench-iron', { x: -24, z: 5.2, ry: -Math.PI / 2 });
      drawProp(b, 'bike-stand-used', { x: -17.2, z: 12.2, ry: SOUTH }), drawProp(b, 'junction-cabinet', { x: 10.4, z: 13.4, ry: SOUTH });
      // Tall cabinet of the electricity supply on its plates of steel.
      b.mat('metal-painted', '#c9ccc9').box(0.72, 1.55, 0.36, { x: 9.3, y: 0.38, z: 13.5, bevel: 0.01 }).mat('concrete', '#c4c0b6').box(0.76, 0.38, 0.4, { x: 9.3, z: 13.5 });
    }
    b.collideBox(0.76, 1.9, 0.4, { x: 9.3, z: 13.5 });
    steelBin(b, { x: -11.7, z: 14.3, ry: SOUTH }), steelBin(b, { x: 28.6, z: 13.9, ry: SOUTH });
    wheelieBin(b, { x: 11.8, z: -4.8, ry: SOUTH }, '#4c6b58'), wheelieBin(b, { x: 7.8, z: -3.2, ry: SOUTH }, '#2a4f94');
    campusLamp(b, { x: 13.5, z: 14.4, ry: SOUTH }), campusLamp(b, { x: -12.9, z: 14.3, ry: SOUTH });
    ballBush(b, { x: 19, z: 2.6 }, 1, 2.1, { seed: 21 }), ballBush(b, { x: 27.5, z: 3.5 }, 0.75, 1.7, { seed: 22, foot: 0.5 }), ballBush(b, { x: 21.5, z: -7.5 }, 0.9, 1.9, { seed: 23 });
    // The green board beside the path to the stationer.
    b.mat('metal-painted', '#8f9596').cylinder(0.035, 2.5, { x: -8.8, z: 13.6, segments: 6 }).mat('metal-painted', '#1f5b41').box(0.05, 1.5, 0.75, { x: -8.8, y: 1.15, z: 13.6 });
    // Terrace of the café: two sails, tables under them.
    sail(b, [[-10.5, 5, 1], [-1.8, 2.7, 1.8], [-2.6, 4.8, -8], [-11, 2.7, -7.4]]);
    sail(b, [[-1.8, 5, -1.2], [5.8, 2.7, -1.6], [5.2, 4.8, -9.6], [-2.2, 2.7, -9.8]]);
    if (b.lod < 2) b.instances([[-8.6, -0.8], [-5, -0.6], [-8.8, -4.2], [-5.2, -4.4], [-1, -4], [2.4, -4.2], [-0.6, -7.4], [2.8, -7.2]].map(([x, z], i) => ({ x: x!, z: z!, ry: i * 0.8 })), () => {
      b.mat('plastic', '#8d8f8e').box(0.8, 0.04, 0.8, { y: 0.7 }).cylinder(0.03, 0.7, { segments: 6 });
      b.ring(4, 0.72, () => b.box(0.44, 0.04, 0.44, { y: 0.43 }).box(0.44, 0.42, 0.04, { y: 0.47, z: -0.21 }).box(0.38, 0.43, 0.38, { skip: 'tblrfk' }).box(0.03, 0.43, 0.03, { x: 0.18, z: 0.18 }).box(0.03, 0.43, 0.03, { x: -0.18, z: 0.18 }).box(0.03, 0.43, 0.03, { x: 0.18, z: -0.18 }).box(0.03, 0.43, 0.03, { x: -0.18, z: -0.18 }));
    });
  },
} satisfies LandmarkBuilder;
