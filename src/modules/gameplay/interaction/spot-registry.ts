import type { EntityRef, Unsubscribe } from '@contracts';
import type { SpotKind, SpotPlace, SpotService, WorldSpot } from '@contracts/ext/spots.ts';
import { PointGrid } from './point-grid.ts';

/** Spots that ride on one ferry or tram, in its own frame. */
interface Deck {
  spots: WorldSpot[];
  /** Largest horizontal distance of a spot from the origin of the entity. */
  reach: number;
}

/** Seats, bins, counters: found by place and kind, one body each. */
export class SpotRegistry implements SpotService {
  readonly #grid = new PointGrid<WorldSpot>();
  readonly #decks = new Map<EntityRef, Deck>();
  readonly #claims = new Map<WorldSpot, EntityRef>();
  readonly #gone: (who: EntityRef) => boolean;
  readonly #found: WorldSpot[] = [];
  readonly #result: WorldSpot[] = [];
  readonly #place: SpotPlace = { x: 0, y: 0, z: 0, yaw: 0 };

  /** `gone` tells whether a body has left the world without giving its spot back. */
  constructor(gone: (who: EntityRef) => boolean = () => false) {
    this.#gone = gone;
  }

  get size(): number {
    let n = this.#grid.size;
    for (const deck of this.#decks.values()) n += deck.spots.length;
    return n;
  }

  get claimed(): number {
    return this.#claims.size;
  }

  add(spots: readonly WorldSpot[]): Unsubscribe {
    const own = [...spots];
    for (const spot of own) {
      if (!spot.on) {
        this.#grid.set(spot, spot.position[0], spot.position[2]);
        continue;
      }
      let deck = this.#decks.get(spot.on);
      if (!deck) this.#decks.set(spot.on, (deck = { spots: [], reach: 0 }));
      deck.spots.push(spot);
      deck.reach = Math.max(deck.reach, Math.hypot(spot.position[0], spot.position[2]));
    }
    return () => {
      for (const spot of own.splice(0)) {
        this.#claims.delete(spot);
        if (!spot.on) {
          this.#grid.delete(spot);
          continue;
        }
        const deck = this.#decks.get(spot.on);
        const i = deck?.spots.indexOf(spot) ?? -1;
        if (i >= 0) deck!.spots.splice(i, 1);
        if (deck && !deck.spots.length) this.#decks.delete(spot.on);
      }
    };
  }

  near(x: number, z: number, radius: number, kind?: SpotKind): readonly WorldSpot[] {
    const found = this.#found, result = this.#result, p = this.#place;
    found.length = result.length = 0;
    this.#grid.collect(x, z, radius, found);
    for (const [entity, deck] of this.#decks) {
      const reach = radius + deck.reach;
      if ((entity.position.x - x) ** 2 + (entity.position.z - z) ** 2 <= reach * reach) for (const spot of deck.spots) found.push(spot);
    }
    for (let i = 0; i < found.length; i++) {
      const spot = found[i]!;
      if (kind !== undefined && spot.kind !== kind) continue;
      this.place(spot, p);
      if ((p.x - x) ** 2 + (p.z - z) ** 2 <= radius * radius) result.push(spot);
    }
    return result;
  }

  nearestFree(x: number, z: number, radius: number, filter: (spot: WorldSpot) => boolean): WorldSpot | null {
    let best: WorldSpot | null = null, bestD2 = Infinity;
    const p: SpotPlace = { x: 0, y: 0, z: 0, yaw: 0 };
    // A copy: the filter may ask this registry again.
    for (const spot of [...this.near(x, z, radius)]) {
      this.place(spot, p);
      const d2 = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d2 < bestD2 && this.isFree(spot) && filter(spot)) {
        best = spot;
        bestD2 = d2;
      }
    }
    return best;
  }

  claim(spot: WorldSpot, who: EntityRef): Unsubscribe | null {
    if (!this.isFree(spot)) return null;
    this.#claims.set(spot, who);
    let held = true;
    return () => {
      // Somebody else may sit here by now.
      if (held && this.#claims.get(spot) === who) this.#claims.delete(spot);
      held = false;
    };
  }

  isFree(spot: WorldSpot): boolean {
    const who = this.#claims.get(spot);
    if (!who) return true;
    if (who.alive && !this.#gone(who)) return false;
    this.#claims.delete(spot);
    return true;
  }

  place(spot: WorldSpot, out: SpotPlace): SpotPlace {
    const [x, y, z] = spot.position, on = spot.on;
    if (on) {
      const s = Math.sin(on.yaw), c = Math.cos(on.yaw);
      out.x = on.position.x + x * c + z * s;
      out.y = on.position.y + y;
      out.z = on.position.z - x * s + z * c;
      out.yaw = on.yaw + spot.yaw;
    } else {
      out.x = x;
      out.y = y;
      out.z = z;
      out.yaw = spot.yaw;
    }
    return out;
  }
}
