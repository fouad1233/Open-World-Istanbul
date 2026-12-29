import type { LandmarkBuilder, Vec3 } from '@contracts';
import { deckLine, pontoonBridge } from '@kit/bridges/index.ts';

/**
 * Atatürk (Unkapanı) Bridge of 1940: a steel deck on a row of pontoons. Deck way 23276976 of the map, from Unkapanı (south-west) to Azapkapı;
 * origin at sea level below its middle, not turned (x east, z south).
 */
const LINE: readonly Vec3[] = [
  [-227, 3, 139], [-195, 2.3, 119], [-163, 2.3, 99], [-130, 3.4, 80], [-98, 4.7, 60], [-65, 5.9, 40], [-33, 6.1, 20], [0, 6.2, 0],
  [32, 6.2, -20], [65, 5.9, -39], [97, 5.6, -59], [130, 5, -79], [162, 4.2, -99], [194, 3.8, -119], [227, 4.5, -139],
];
const deck = deckLine(LINE, 26);

export default {
  build(b) {
    pontoonBridge(b, deck, { pontoons: 22, from: 62, to: deck.length - 62, water: 0, railsFrom: 45 });
  },
} satisfies LandmarkBuilder;
