/** What people touch in the contact sheets: chairs, wheels, rods. Only for judging the clips. */
import type { ClipId, Pose } from '../../src/kit/person/motion/index.ts';
import type { Stick } from './motion-figure.ts';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r = 0.008): Stick[] => [
  [[x0, y0, z0], [x1, y0, z0], r], [[x0, y0, z1], [x1, y0, z1], r], [[x0, y1, z0], [x1, y1, z0], r], [[x0, y1, z1], [x1, y1, z1], r],
  [[x0, y0, z0], [x0, y1, z0], r], [[x1, y0, z0], [x1, y1, z0], r], [[x0, y0, z1], [x0, y1, z1], r], [[x1, y0, z1], [x1, y1, z1], r],
  [[x0, y0, z0], [x0, y0, z1], r], [[x1, y0, z0], [x1, y0, z1], r], [[x0, y1, z0], [x0, y1, z1], r], [[x1, y1, z0], [x1, y1, z1], r],
];

export const SCENERY: Partial<Record<ClipId, (u: number, pose: Pose) => Stick[]>> = {
  lean: () => [[[-0.4, 0, 0.27], [-0.4, 1.8, 0.27], 0.01], [[0.4, 0, 0.27], [0.4, 1.8, 0.27], 0.01], [[-0.4, 1, 0.27], [0.4, 1, 0.27], 0.01]],
  'lean.rail': () => [[[-0.7, 1.03, -0.42], [0.7, 1.03, -0.42], 0.022], [[-0.65, 0, -0.42], [-0.65, 1, -0.42], 0.012], [[0.65, 0, -0.42], [0.65, 1, -0.42], 0.012]],
};
