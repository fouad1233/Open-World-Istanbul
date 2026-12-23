import type { JobService, TileLayer } from '@contracts';
import type { SpotService, WorldSpot } from '@contracts/ext/spots.ts';
import '@contracts/ext/seating.ts';
import { EDGE_KINDS, EDGE_STRIDE } from './edges.ts';

/** Announces the quay rims, stairs, walls and railings of every near tile. */
export function edgeLayer(jobs: JobService, spots: SpotService): TileLayer {
  return {
    id: 'seating-edges',
    levels: ['near'],
    order: 60,
    async build(tile) {
      const seats = await jobs.run('seating/edges', tile.source, { priority: -5, signal: tile.signal });
      if (tile.signal.aborted) return;
      const list: WorldSpot[] = [];
      for (let i = 0; i < seats.length; i += EDGE_STRIDE) {
        const kind = EDGE_KINDS[seats[i + 4]!]!;
        list.push({
          kind: kind === 'rail' ? 'lean' : 'seat',
          position: [tile.data.x + seats[i]!, seats[i + 1]!, tile.data.z + seats[i + 2]!],
          yaw: seats[i + 3]!,
          pose: kind === 'rail' ? 'lean' : 'sit',
          tags: ['edge', kind],
        });
      }
      tile.onDispose(spots.add(list));
    },
  };
}
