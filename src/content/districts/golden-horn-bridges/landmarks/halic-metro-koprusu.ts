import type { LandmarkBuilder, Vec3 } from '@contracts';
import { bridgeStation, deckLine, METRO_BRIDGE, stayedBridge } from '@kit/bridges/index.ts';
import { lightShow } from '@kit/bridges/light-show.ts';

/**
 * The cable-stayed part of the M2 metro bridge with the two horn pylons and Haliç station between them. The deck of the map (way 813207977) brings
 * the road surface; the line below is its middle, from south-west to north-east. Origin: sea level below the station, not turned (x east, z south).
 */
const LINE: readonly Vec3[] = [[-113, 15, 155], [-74, 14.5, 101], [-35, 14.6, 48], [4, 14.6, -5], [43, 14.6, -59], [82, 14.6, -112], [121, 14.4, -165]];
const deck = deckLine(LINE, 16);

export default {
  build(b) {
    stayedBridge(b, deck, { ...METRO_BRIDGE });
    bridgeStation(b, deck, { from: 104, to: 283, name: 'HALİÇ' });
    if (b.lod === 0) b.anchor('photo.1', deck.at(193, -6.5, 1.35), deck.yaw(193) + Math.PI / 2);
  },
  live: (_ctx, site) => lightShow(site.node('glow')!, 'calm'),
} satisfies LandmarkBuilder;
