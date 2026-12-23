import type { ModelBuilderApi } from '@contracts';
import { choose } from '@kit/facade/dice.ts';
import type { Site } from './index.ts';

/** Free-standing tower of unknown kind: a round stone shaft with a windowed top floor. */
export function roundTower(b: ModelBuilderApi, { spec, width, depth }: Site): void {
  const r = Math.min(width, depth) / 2 - 0.2, h = Math.max(spec.height, r * 3.2), stone = choose(spec.seed, 1, ['#c4b594', '#b7aa8c', '#d0c4a6']);
  b.mat('ashlar-rough', stone).cylinder(r, h - 3.4, { top: r * 0.92, segments: 28 }).mat('limestone-pale').cylinder(r * 1.06, 0.4, { y: h - 3.4, segments: 28 });
  b.mat('ashlar-rough', stone).cylinder(r * 0.86, 3, { y: h - 3, segments: 28 });
  b.ring(8, r * 0.86, (c) => c.window(0.9, 1.8, { y: h - 2.4, z: -0.02, shape: 'round', surround: 0.12, trim: 'limestone-pale' }));
  b.mat('lead').cone(r * 1.02, r * 1.1, { y: h, segments: 28 });
  b.at({ z: -r + 0.06 }, () => b.door(1.2, 2.3, { surround: 0.2, shape: 'round' }));
  b.collideCylinder(r, h);
}
