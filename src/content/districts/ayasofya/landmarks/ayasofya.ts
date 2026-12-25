import type { LandmarkBuilder } from '@contracts';
import { interiorDoor } from '@kit/ottoman/interior-door.ts';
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
  // The gate in the axis of the narthex leads into `src/content/interiors/mosque-ayasofya`.
  live: (ctx, site) => interiorDoor(ctx, site, 'mosque-ayasofya', { tr: 'Ayasofya', en: 'Hagia Sophia' }, [1.1, 0, -58.2], [1.1, 0.05, -60]),
} satisfies LandmarkBuilder;
