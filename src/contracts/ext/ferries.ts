/** Jobs of the `ferries` module. */
import type { Lod, ModelData } from '../model.ts';

/** Ships that are only met at sea or that no vehicle pack offers yet. */
export type ShipKind = 'tanker' | 'container' | 'bulk' | 'car-ferry' | 'sea-bus' | 'tug' | 'trawler';

declare module '../jobs.ts' {
  interface JobMap {
    'ferries/ship': { in: { kind: ShipKind; look: number; lod: Lod }; out: ModelData };
  }
}
