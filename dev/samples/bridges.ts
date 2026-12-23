/** Catalogue of `@kit/bridges`. The default export draws the small parts in rows, the named ones whole bridges. */
import type { ModelBuilderApi } from '@contracts';
import * as k from '../../src/kit/bridges/index.ts';

/** The first bridge over the Bosphorus with its road. */
export function martyrs(b: ModelBuilderApi): void {
  const deck = k.straightDeck(1560, 33.4, { y: 59, camber: 10 });
  k.suspensionBridge(b, deck, k.MARTYRS_BRIDGE);
  k.roadway(b, deck, { lanes: [3, 3], laneWidth: 3.6 });
}
export function fatih(b: ModelBuilderApi): void {
  const deck = k.straightDeck(1510, 39.4, { y: 60, camber: 9 });
  k.suspensionBridge(b, deck, { ...k.FATIH_BRIDGE, ground: (x) => (Math.abs(x) > 500 ? 50 : 0) });
  k.roadway(b, deck, { lanes: [4, 4], laneWidth: 3.6, median: 1.5 });
}
