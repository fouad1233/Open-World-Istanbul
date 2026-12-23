/**
 * Useful positions in the world: a seat, a bin, a cash machine, a counter. Whoever places a bench, a tea table or a
 * landmark announces its spots here; the player, the people of the city and the activities find and reserve them.
 * Provided by the `interaction` module.
 */
import type { AnimationId } from '../characters.ts';
import type { EntityRef } from '../entities.ts';
import type { Unsubscribe, Vec3 } from '../common.ts';

/** Open list: a new kind needs no change here. `lean` = quay wall or railing, `queue` = place to wait at a stop or a shop. */
export type SpotKind =
  | 'seat' | 'bin' | 'atm' | 'counter' | 'table' | 'bed' | 'stove' | 'oven' | 'sink' | 'fridge' | 'fishing' | 'lean' | 'queue' | 'stage' | 'photo'
  | (string & {});

export interface WorldSpot {
  kind: SpotKind;
  position: Vec3;
  yaw: number;
  /** How a body uses it: `sit`, `sit-tea`, `lean`... */
  pose?: AnimationId;
  /** `cafe`, `bench`, `ferry`, `tram-stop`; the shop id when the spot belongs to a shop. */
  tags?: readonly string[];
  /** Moves with this entity (ferry deck, tram); position and yaw are then relative to it. */
  on?: EntityRef;
}

export interface SpotService {
  /** Announce many at once, for example all benches of a tile. */
  add(spots: readonly WorldSpot[]): Unsubscribe;
  /** The returned array is reused; copy it to keep it. */
  near(x: number, z: number, radius: number, kind?: SpotKind): readonly WorldSpot[];
  /** Nearest one that nobody has claimed. */
  nearestFree(x: number, z: number, radius: number, filter: (spot: WorldSpot) => boolean): WorldSpot | null;
  /** One body per spot. Null when it is taken; call the result to stand up. */
  claim(spot: WorldSpot, who: EntityRef): Unsubscribe | null;
  isFree(spot: WorldSpot): boolean;
}

declare module '../services.ts' {
  interface ServiceMap { spots: SpotService }
}
