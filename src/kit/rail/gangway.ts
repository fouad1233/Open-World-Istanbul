import type { ModelBuilderApi, Vec2 } from '@contracts';
import { dip, type Paint } from './paint.ts';

type B = ModelBuilderApi;

/** Black folding bellows between two cars, open inside, centred; `y` = underside. The middle of the train bends here. */
export function bellows(b: B, o: { w: number; h: number; l: number; y: number; ribs?: number; paint?: Paint }): void {
  const { w, h, l, y, ribs = 6, paint = 'rubber#2a2b2e' } = o;
  if (b.lod === 2) {
    dip(b, paint).box(w, h, l, { y, skip: 'fk' });
    return;
  }
  const outline = (k: number): Vec2[] => {
    const [x, y0, y1, r] = [w / 2 - k, y + k, y + h - k, 0.16];
    return [[x - r, y0], [x, y0 + r], [x, y1 - r], [x - r, y1], [-x + r, y1], [-x, y1 - r], [-x, y0 + r], [-x + r, y0]];
  };
  const n = b.lod === 0 ? ribs * 2 : 1;
  dip(b, paint).loft(Array.from({ length: n + 1 }, (_, i) => ({ z: -l / 2 + (i * l) / n, outline: outline(b.lod === 0 && i % 2 ? 0.06 : 0) })), { smooth: false, capStart: false, capEnd: false });
}

/** Inside of a passage: walls, ceiling and a floor plate that overlaps both cars. */
export function passage(b: B, o: { w: number; h: number; l: number; y: number; wall?: Paint; floor?: Paint; light?: boolean }): void {
  const { w, h, l, y, wall = 'rubber#55585c', floor = 'metal-plate' } = o, [x, z] = [w / 2, l / 2];
  b.collideBox(w + 0.2, 0.1, l + 0.1, { y: y - 0.1 });
  for (const s of [-1, 1]) b.collideBox(0.06, h, l, { x: s * (x + 0.03), y });
  if (!b.detail) return;
  dip(b, wall).mirrorX((m) => {
    // Folds show on the inside as well.
    const folds = Math.max(2, Math.round(l / 0.09));
    for (let i = 0; i < folds; i++) {
      const [a, c] = [-z + (i * l) / folds, -z + ((i + 1) * l) / folds], mid = (a + c) / 2;
      m.quad([x, y, c], [x + 0.03, y, mid], [x + 0.03, y + h, mid], [x, y + h, c]).quad([x + 0.03, y, mid], [x, y, a], [x, y + h, a], [x + 0.03, y + h, mid]);
    }
  });
  b.quad([-x, y + h, -z], [x, y + h, -z], [x, y + h, z], [-x, y + h, z]);
  dip(b, floor).box(w, 0.012, l + 0.12, { y: y - 0.004, skip: 'b' });
  b.mat('metal-painted', '#8c9196').box(w + 0.02, 0.016, 0.05, { y: y - 0.004, z: -z }).box(w + 0.02, 0.016, 0.05, { y: y - 0.004, z });
}
