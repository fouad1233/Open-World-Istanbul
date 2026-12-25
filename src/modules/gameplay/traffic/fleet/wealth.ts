import type { WorldService } from '@contracts';
import type { Ground } from './mix.ts';

/** Neighbourhoods where the expensive cars live. */
const DEAR = /^(bebek|etiler|teşvikiye|harbiye|nişantaşı|arnavutköy|levent|akat|ulus|kuruçeşme|yeniköy|tarabya|emirgan|kanlıca|kandilli|çengelköy|beylerbeyi|caddebostan|suadiye|fenerbahçe|erenköy|göztepe|ataköy)/i;

/** What kind of place this is, for the choice of vehicles. */
export function groundAt(world: WorldService, x: number, z: number, hour: number): Ground {
  const { neighbourhood: n } = world.far, i = Math.floor((x - n.x) / n.cell), k = Math.floor((z - n.z) / n.cell);
  const inside = i >= 0 && k >= 0 && i < n.width && k < n.height, name = inside ? (world.index.neighbourhoods[n.data[k * n.width + i]]?.name ?? '') : '', life = world.districtAt(x, z)?.life;
  return { wealth: DEAR.test(name) ? 1 : 0, industry: world.groundAt(x, z).id === 'industrial' || /sanayi/i.test(name), hour, ...(life ? { vehicles: life.vehicles } : {}) };
}
