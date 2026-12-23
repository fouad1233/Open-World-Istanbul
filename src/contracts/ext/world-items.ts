/** Things that lie around: litter, dropped weapons, money, garbage bags. Provided by the `litter` module. */
import type { EntityRef } from '../entities.ts';
import type { Unsubscribe, Vec3 } from '../common.ts';

export interface DroppedItem {
  /** Item id of the inventory, or `money`. */
  item: string;
  count?: number;
  position: Vec3;
  velocity?: Vec3;
  from?: EntityRef;
  /** Walking over it is enough (money, health); default false = interact key. */
  auto?: boolean;
  /** Seconds until it disappears; default 600. */
  lifetime?: number;
}

export interface WorldItemService {
  /** Falls, comes to rest and can be picked up. */
  drop(item: DroppedItem): Unsubscribe;
}

declare module '../services.ts' {
  interface ServiceMap { worldItems: WorldItemService }
}

declare module '../events.ts' {
  interface GameEventMap {
    /** The player put something into a bin (`tidy`) or on the street. */
    'litter:thrown': { item: string; tidy: boolean; position: Vec3 };
  }
}
