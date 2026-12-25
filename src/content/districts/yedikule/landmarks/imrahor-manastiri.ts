/** Studios monastery church of St John (İmrahor İlyas Bey Camii), 5th century, roofless. The front looks west, the apse east. */
import type { LandmarkBuilder } from '@contracts';
import { brokenColumn, ruinedHall } from '@kit/fortress/index.ts';

export default {
  build(b) {
    ruinedHall(b, { length: 27 });
    for (const x of [-5.5, 5.5]) for (const z of [-7, -2, 3, 8]) b.at(x, 0, z, () => brokenColumn(b, { l: 4, fallen: (x > 0 && z === 3) || (x < 0 && z === -7) }));
  },
} satisfies LandmarkBuilder;
