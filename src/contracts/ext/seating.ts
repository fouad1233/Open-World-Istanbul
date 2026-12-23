/**
 * Additions of the `seating` module: orders from a table, sleep, souvenir photos.
 *
 * Order at a table: the player sits on a spot tagged with a shop id and asks for tea. `seat:order` goes out; a shop that
 * wants to serve calls `order.accept()` inside the handler, takes the money and later emits `seat:served`. When nobody
 * accepts, `seating` brings the glass itself and takes the money.
 */
import type { Vec3 } from '../common.ts';
import type { TileSource } from '../tile.ts';

export interface SeatOrder {
  id: number;
  /** Tag of the spot: the shop id, or `cafe`. */
  shop: string;
  /** Item id of the inventory: `tea`, `turkish-coffee`. */
  item: string;
  /** Where the guest sits. */
  position: Vec3;
  /** The shop serves; `seating` then waits up to a minute for `seat:served`. */
  accept(): void;
}

declare module '../events.ts' {
  interface GameEventMap {
    'seat:order': { order: SeatOrder };
    /** The glass stands in front of the guest. `item` may differ from the order; null = nothing comes. */
    'seat:served': { order: number; item: string | null };
    /** `spot` = kind of the spot: `seat`, `lean`, `bed`. */
    'seat:taken': { spot: string; position: Vec3 };
    'seat:left': { spot: string };
    'player:slept': { hours: number; until: number };
    'photo:taken': { picture: Blob | null; position: Vec3 };
  }
}

declare module '../jobs.ts' {
  interface JobMap {
    /** Rims of quays, stairs, low walls and railings of a tile: x, y, z (tile-local), yaw, index in `EDGE_KINDS`. */
    'seating/edges': { in: TileSource; out: Float32Array };
  }
}
