import type { LandmarkBuilder } from '@contracts';
import { fort } from './parts/maiden-fort.ts';
import { islet } from './parts/maiden-islet.ts';
import { tower } from './parts/maiden-tower.ts';

/**
 * Maiden's Tower on its islet, as it stands since the restoration of 2023: stone fort with a court, square tower with white cabin and lead dome,
 * entrance house with a tiled roof, ring of white seats, breakwater of boulders, beacon. The origin is the axis of the tower at sea level (y = 0),
 * -Z looks to the entrance house and Salacak (80 degrees). Plan from the outlines of the map, heights read off photographs against the width of the tower.
 *
 * The parts are drawn with -Z to the north side of the fort (350 degrees), like an aerial view; the frame below turns them.
 */
export default {
  build(b) {
    b.at({ ry: Math.PI / 2 }, () => {
      islet(b);
      fort(b);
      tower(b);
    });
  },
} satisfies LandmarkBuilder;
