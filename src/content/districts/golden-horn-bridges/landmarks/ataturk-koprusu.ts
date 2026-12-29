import type { LandmarkBuilder, Vec3 } from '@contracts';
import { deckLine, pontoonBridge } from '@kit/bridges/index.ts';

/**
 * Atatürk (Unkapanı) Bridge of 1940: a steel deck on a row of pontoons. Deck way 23276976 of the map, from Unkapanı (south-west) to Azapkapı;
 * origin at sea level below its middle, not turned (x east, z south).
 * The heights are those of the road on the map less a hand's breadth: higher, and the steel would cover the asphalt.
 */
const LINE: readonly Vec3[] = [
  [-227, 3, 139], [-195, 2.1, 119], [-163, 2.15, 99], [-130, 3.3, 80], [-98, 4.6, 60], [-65, 5.35, 40], [-33, 5.68, 20], [0, 5.9, 0],
  [32, 5.83, -20], [65, 5.5, -39], [97, 5.18, -59], [130, 4.5, -79], [162, 3.7, -99], [194, 3.27, -119], [227, 3.7, -139],
];
const deck = deckLine(LINE, 26);

export default {
  build(b) {
    pontoonBridge(b, deck, { pontoons: 20, from: 100, to: deck.length - 62, water: 0, railsFrom: 45 });
  },
} satisfies LandmarkBuilder;
