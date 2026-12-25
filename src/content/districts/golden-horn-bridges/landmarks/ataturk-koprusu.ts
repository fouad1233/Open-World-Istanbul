import type { LandmarkBuilder, Vec3 } from '@contracts';
import { deckLine, pontoonBridge } from '@kit/bridges/index.ts';

/**
 * Atatürk (Unkapanı) Bridge of 1940: a steel deck on a row of pontoons. Deck way 23276976 of the map, from Unkapanı (south-west) to Azapkapı;
 * origin at sea level below its middle, not turned (x east, z south).
 */
const LINE: readonly Vec3[] = [
  [-227, 4.1, 139], [-195, 2.9, 119], [-163, 3.1, 99], [-130, 4.4, 80], [-98, 5.5, 60], [-65, 5.9, 40], [-33, 6.1, 20], [0, 6.2, 0],
  [32, 6.2, -20], [65, 5.9, -39], [97, 5.6, -59], [130, 5, -79], [162, 4.2, -99], [194, 3.8, -119], [227, 4.5, -139],
];
const deck = deckLine(LINE, 26);

export default {
  build(b) {
    pontoonBridge(b, deck, { pontoons: 22, from: 62, to: deck.length - 62, water: 0 });
  },
} satisfies LandmarkBuilder;
