import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';
import { drawProp } from '@kit/props/index.ts';
import { birdBoard, campusMap, readingBoard } from './parts/boards.ts';
import { campusLamp, logRing, picnic, shelter, steelBin } from './parts/garden.ts';
import { ballBush } from './parts/green.ts';
import { lie, standing } from './parts/lie.ts';
import { wheelieBin } from './parts/outside.ts';

/**
 * Lawn between the road under the pines and the café: rings of log benches, picnic tables, a shelter, boards at the kerb, grey sails over the tables of
 * the café. Origin: the middle of the lawn; -Z looks north, +X east. Places measured in a film of the owner of the game (December 2026).
 */
const SOUTH = Math.PI;

/** Sail between four corners, high and low in turn, its edges drawn in like those of stretched cloth; leaning masts under the high ones, wires at the low. */
function sail(b: ModelBuilderApi, c: readonly [Vec3, Vec3, Vec3, Vec3]): void {
  const n = b.detail ? 8 : 3, mx = c.reduce((s, q) => s + q[0] / 4, 0), mz = c.reduce((s, q) => s + q[2] / 4, 0);
  const at = (u: number, v: number): Vec3 => {
    const w = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v], [x, y, z] = [0, 1, 2].map((i) => c.reduce((s, q, j) => s + q[i]! * w[j]!, 0)) as [number, number, number];
    const pull = 0.5 * Math.max(u * (1 - u) * Math.abs(2 * v - 1), v * (1 - v) * Math.abs(2 * u - 1));
    return [x + (mx - x) * pull, y, z + (mz - z) * pull];
  };
  b.mat('canvas-awning', '#d5d3cd');
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const q = [at(i / n, j / n), at((i + 1) / n, j / n), at((i + 1) / n, (j + 1) / n), at(i / n, (j + 1) / n)] as const;
    b.quad(q[0], q[1], q[2], q[3]).quad(q[3], q[2], q[1], q[0]);
  }
  b.mat('metal-painted', '#c3c6c7');
  for (const [x, y, z] of c) if (y > 3.5) {
    const [fx, fz] = [x + (x - mx) * 0.12, z + (z - mz) * 0.12];
    b.tube([[fx, 0, fz], [x, y + 0.15, z]], 0.07, { segments: 6 });
    b.collideCylinder(0.12, 3, { x: fx, z: fz });
  } else if (b.detail) b.tube([[x, y, z], [x + (x - mx) * 0.3, 0, z + (z - mz) * 0.3]], 0.015, { segments: 4 });
}

export default {
  build(b) {
    const y = lie('garden'), on = (x: number, z: number, fn: () => void): void => standing(b, y, x, z, fn);
    const put = (x: number, z: number, ry: number, fn: () => void): void => on(x, z, () => b.at({ x, z, ry }, fn));
    put(26.4, 14.4, SOUTH, () => birdBoard(b)), put(23.1, 15.2, 2, () => readingBoard(b)), put(15.7, 15.5, -2.15, () => campusMap(b));
    for (const [x, z] of [[9.6, 7.3], [1.2, 10.1], [5.6, 2.4]] as const) on(x, z, () => logRing(b, { x, z, ry: x }));
    for (const [x, z, ry] of [[17.5, 7.8, 0.5], [12.6, 1.2, 0.7], [15.2, 2.6, 0.7], [-20.6, 8.6, 0.1]] as const) on(x, z, () => picnic(b, { x, z, ry }));
    on(15.9, 8.9, () => b.mat('bark', '#7a6a58').cylinder(0.26, 0.6, { x: 15.9, z: 8.9, segments: 9 }));
    put(-20.6, 8.6, 0.1, () => shelter(b)), put(24.5, -3.5, 0.3, () => shelter(b));
    if (b.lod < 2) for (const [id, x, z, ry] of [['bench-iron', -22.9, 11.9, 2.1], ['bench-iron', -24, 5.2, -Math.PI / 2], ['bike-stand-used', -17.2, 12.2, SOUTH], ['junction-cabinet', 10.4, 13.4, SOUTH]] as const) on(x, z, () => drawProp(b, id, { x, z, ry }));
    // Tall cabinet of the electricity supply.
    on(9.3, 13.5, () => {
      b.mat('metal-painted', '#c9ccc9').box(0.72, 1.55, 0.36, { x: 9.3, y: 0.38, z: 13.5, bevel: b.detail ? 0.01 : 0 }).mat('concrete', '#c4c0b6').box(0.76, 0.38, 0.4, { x: 9.3, z: 13.5 });
      b.collideBox(0.76, 1.9, 0.4, { x: 9.3, z: 13.5 });
    });
    for (const [x, z] of [[-11.7, 14.3], [28.6, 13.9]] as const) on(x, z, () => steelBin(b, { x, z, ry: SOUTH }));
    for (const [x, z, color] of [[11.8, -4.8, '#4c6b58'], [7.8, -3.2, '#2a4f94']] as const) on(x, z, () => wheelieBin(b, { x, z, ry: SOUTH }, color));
    for (const [x, z] of [[13.5, 14.4], [-12.9, 14.3]] as const) on(x, z, () => campusLamp(b, { x, z, ry: SOUTH }));
    for (const [x, z, r, h, foot] of [[19, 2.6, 1, 2.1, 0], [27.5, 3.5, 0.75, 1.7, 0.5], [21.5, -7.5, 0.9, 1.9, 0]] as const) on(x, z, () => ballBush(b, { x, z }, r, h, { foot, seed: 21 }));
    // The green board beside the path to the stationer.
    on(-8.8, 13.6, () => b.mat('metal-painted', '#8f9596').cylinder(0.035, 2.5, { x: -8.8, z: 13.6, segments: 6 }).mat('metal-painted', '#1f5b41').box(0.05, 1.5, 0.75, { x: -8.8, y: 1.15, z: 13.6, ry: 1 }));
    // Terrace of the café: two sails, tables under them.
    on(-3, -4.5, () => {
      sail(b, [[-10.5, 5, 1], [-1.8, 2.7, 1.8], [-2.6, 4.8, -8], [-11, 2.7, -7.4]]);
      sail(b, [[-1.8, 5, -1.2], [5.8, 2.7, -1.6], [5.2, 4.8, -9.6], [-2.2, 2.7, -9.8]]);
    });
    if (b.lod < 2) b.instances([[-8.6, -0.8], [-5, -0.6], [-8.8, -4.2], [-5.2, -4.4], [-1, -4], [2.4, -4.2], [-0.6, -7.4], [2.8, -7.2]].map(([x, z], i) => ({ x: x!, y: y(x!, z!), z: z!, ry: i * 0.8 })), () => {
      b.mat('plastic', '#8d8f8e').box(0.8, 0.04, 0.8, { y: 0.7 }).cylinder(0.03, 0.7, { segments: 6 });
      b.ring(4, 0.72, () => {
        b.box(0.44, 0.04, 0.44, { y: 0.43 }).box(0.44, 0.42, 0.04, { y: 0.47, z: -0.21 });
        for (const u of [-0.18, 0.18]) for (const v of [-0.18, 0.18]) b.box(0.03, 0.43, 0.03, { x: u, z: v });
      });
    });
  },
} satisfies LandmarkBuilder;
