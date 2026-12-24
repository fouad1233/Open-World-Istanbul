import type { ModelBuilderApi } from '@contracts';
import { classicFerry } from '@kit/boat/index.ts';
import { gull } from './gulls.ts';
import { drawLanding } from './landing.ts';

/** A ferry at a quay with gangway, ropes and gulls: `npm run -s shot -- model src/modules/gameplay/ferries/vessel/preview.ts`. */
export default function berth(b: ModelBuilderApi): void {
  classicFerry(b, { name: 'ERGUVAN' });
  b.mat('granite', '#9d978b').box(14, 3, 90, { x: 15.2, y: -1.8 });
  drawLanding(b, { side: 1, bow: false, along: 1, edge: 5.6, gate: -14.3, deck: 1.75, plank: 4.3, pitch: -0.13, width: 2.2, ropes: [[[5.3, 2.3, -29], [9, 1.5, -34]], [[6.1, 2.3, -20], [9, 1.5, -25]], [[6.1, 2.3, 20], [9, 1.5, 25]]] });
  b.at({ x: 9, y: 4.6, z: -17, ry: 0.6 }, (g) => gull(g as ModelBuilderApi));
}
export const bird = (b: ModelBuilderApi): void => gull(b);
