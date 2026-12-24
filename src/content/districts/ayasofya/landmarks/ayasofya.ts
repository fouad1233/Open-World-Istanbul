import type { LandmarkBuilder } from '@contracts';
import { Parts } from '@kit/ottoman/index.ts';
import { annexes, minarets, retainingWall } from './parts/ayasofya-around.ts';
import { body, narthex, towers } from './parts/ayasofya-body.ts';
import { core, crown, vaults } from './parts/ayasofya-dome.ts';

/**
 * Hagia Sophia. Origin: under the dome on the floor of the nave; −Z = west front with the two narthexes, −X = the flank that
 * looks to the square. Plan and heights from the building parts of the map (body 75 x 77 m, buttress towers 36 m, piers of the
 * west front, minaret balconies at 50 m), dome from the literature: 33 m wide outside, crown 55.6 m above the floor, 40 ribs, 40 windows.
 */
export default {
  build(b) {
    const parts = new Parts();
    body(b, parts);
    towers(b, parts);
    narthex(b, parts);
    core(b, parts);
    crown(b);
    vaults(b, parts);
    annexes(b, parts);
    minarets(b);
    retainingWall(b);
    parts.flush(b);
    b.anchor('photo.1', [-6, 0, -84], Math.PI).anchor('photo.2', [-104, 0, -24], -Math.PI / 2).anchor('photo.3', [-84, 0, -58], -Math.PI * 0.68);
  },
} satisfies LandmarkBuilder;
