import type { ModelBuilderApi } from '@contracts';
import { choose, roll } from '@kit/facade/dice.ts';
import type { Site } from './index.ts';

/** Greek or Armenian parish church of Istanbul: a plain stone nave with a tiled roof, an apse and a small bell tower. The altar lies in the east. */
export function smallChurch(b: ModelBuilderApi, { spec, width, depth }: Site): void {
  const w = Math.min(width, 26) - 0.4, d = Math.min(depth, 42) - 0.4, seed = spec.seed, wall = 4.5 + Math.min(w, d) * 0.28, stone = choose(seed, 1, ['#d8ccb0', '#c9b79a', '#e3d5c0', '#c79f86']);
  const front = -d / 2, nave = d - Math.min(4, d * 0.2), n = Math.max(2, Math.round(nave / 4.2)), mat = roll(seed, 2) < 0.4 ? 'brick-byzantine' : 'limestone';
  const arch = (h: number) => ({ y: wall * 0.35, w: 1.1, h, shape: 'round' as const, window: { panes: [1, 3] as const, surround: 0.14, trim: 'limestone-pale', sill: true } });
  b.mat(mat, stone);
  b.at({ z: front }, () => b.wall(w, wall, 0.5, [{ x: w / 2, y: 0.15, w: 1.9, h: 3.1, shape: 'round', door: { style: 'panel', leaves: 2, surround: 0.22, trim: 'limestone-pale' } }, ...(w > 9 ? [{ x: w * 0.2, ...arch(2) }, { x: w * 0.8, ...arch(2) }] : [])]));
  for (const side of [-1, 1]) b.at({ x: (side * w) / 2, z: front + nave / 2, ry: side > 0 ? -Math.PI / 2 : Math.PI / 2 }, () => b.mat(mat, stone).wall(nave, wall, 0.5, Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) * nave) / n, ...arch(wall * 0.42) }))));
  b.at({ z: front + nave, ry: Math.PI }, () => b.mat(mat, stone).wall(w, wall, 0.5));
  b.mat(mat, stone).cylinder(Math.min(w * 0.24, d / 2 - (nave - d / 2) + 2), wall * 0.82, { z: front + nave, segments: 16, start: -Math.PI / 2, sweep: Math.PI });
  b.mat('roof-tile', '#a55840').at({ z: front + nave, y: wall * 0.82 }, () => b.cone(Math.min(w * 0.24, 4) + 0.3, 1.5, { segments: 16 }));
  const long = nave > w, rise = Math.min(w, nave) * 0.24;
  b.at({ y: wall, z: front + nave / 2, ry: long ? Math.PI / 2 : 0 }, () => b.mat('roof-tile', '#a85a42').roof('gable', long ? nave : w, long ? w : nave, rise, { overhang: 0.35 }));
  b.mat('limestone-pale').box(w + 0.3, 0.35, nave + 0.3, { y: wall - 0.35, z: front + nave / 2 });
  // Bell tower over the entrance or beside it.
  const beside = roll(seed, 3) < 0.55, t = Math.min(2.8, w * 0.25), th = wall + rise + 3.5 + roll(seed, 4) * 3;
  b.at({ x: beside ? (w / 2 - t / 2) * (roll(seed, 5) < 0.5 ? -1 : 1) : 0, z: front + t / 2 + 0.1 }, () => {
    b.mat(mat, stone).box(t, th - 2.6, t);
    b.at({ y: th - 2.6 }, () => {
      for (const x of [-1, 1]) for (const z of [-1, 1]) b.mat('limestone-pale').box(t * 0.24, 2.2, t * 0.24, { x: x * t * 0.38, z: z * t * 0.38 });
      b.mat('limestone-pale').box(t + 0.25, 0.25, t + 0.25, { y: 2.2 }).mat('copper-green').roof('pyramid', t + 0.2, t + 0.2, t * 0.75, { y: 2.45 });
      b.mat('brass').cylinder(0.32, 0.6, { y: 1, top: 0.18, segments: 10 }).mat('iron-black').box(0.09, 1.1, 0.09, { y: 2.4 + t * 0.75 }).box(0.6, 0.09, 0.09, { y: 3 + t * 0.75 });
    });
  });
  b.collideBox(w, wall, nave, { z: front + nave / 2 });
}
