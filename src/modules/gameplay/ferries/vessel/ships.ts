import type { Lod, ModelBuilderApi, ModelData } from '@contracts';
import type { ShipKind } from '@contracts/ext/ferries.ts';
import { carFerry, catamaranFerry, containerShip, tanker, trawler, tug } from '@kit/boat/index.ts';
import { buildModel } from '@kit/model/index.ts';

const NAMES = ['KARADENİZ YILDIZI', 'LEVANT HOPE', 'AEGEAN DAWN', 'MARMARA PRENSESİ', 'NORDIC PEARL', 'POYRAZ 3'];
const SIDES = ['#8a1f1c', '#1d3c5c', '#22252a', '#2f5b46', '#7a4a1e'];

/** Length of the ship as its lane expects it, and the look by number. */
function draw(b: ModelBuilderApi, kind: ShipKind, look: number): void {
  const name = NAMES[look % NAMES.length]!, side = SIDES[look % SIDES.length]!;
  if (kind === 'container') containerShip(b, { length: look % 2 ? 170 : 230, load: 3 + (look % 5), side, name });
  else if (kind === 'tanker') tanker(b, { side, name });
  else if (kind === 'bulk') tanker(b, { length: 150, side, name });
  else if (kind === 'car-ferry') carFerry(b, { name: ['SARAYBURNU', 'HAREM'][look % 2]! });
  else if (kind === 'sea-bus') catamaranFerry(b, { name: ['YAKAMOZ', 'MARTI'][look % 2]! });
  else if (kind === 'tug') tug(b, { name: 'KURTARAN 7' });
  else trawler(b, { name });
}

export const drawShip = (kind: ShipKind, look: number, lod: Lod): ModelData => buildModel((b) => draw(b, kind, look), { lod });
