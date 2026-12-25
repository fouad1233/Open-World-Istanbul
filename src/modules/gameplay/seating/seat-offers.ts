import type { Interactable, InteractionService, PlayerService } from '@contracts';
import type { SpotPlace, SpotService, WorldSpot } from '@contracts/ext/spots.ts';
import '@contracts/ext/interaction.ts';
import { offerOf, offerPriority, reachable, type Offer } from './offers.ts';

const SEARCH_SECONDS = 0.15, SEARCH_RADIUS = 2.2;
/** More seats than this are never within reach of one hand. */
const SLOTS = 8;

interface Slot {
  spot: WorldSpot | null;
  offer: Offer;
  place: SpotPlace;
  item: Interactable;
}

/**
 * Lends a handful of interactables to the seats around the player. A city has a hundred thousand seats; only the
 * nearest are ever offered, and a seat keeps its slot as long as it stays near, so the prompt does not flicker.
 */
export class SeatOffers {
  readonly #spots: SpotService;
  readonly #player: PlayerService;
  readonly #slots: Slot[] = [];
  readonly #offs: Array<() => void> = [];
  #wait = 0;

  constructor(interaction: InteractionService, spots: SpotService, player: PlayerService, use: (spot: WorldSpot) => void | Promise<void>) {
    this.#spots = spots;
    this.#player = player;
    for (let i = 0; i < SLOTS; i++) {
      const place: SpotPlace = { x: 0, y: -1000, z: 0, yaw: 0 };
      const slot: Slot = {
        spot: null, offer: { prompt: { tr: '', en: '' }, reach: 0 }, place,
        item: {
          id: `seat-${i}`, position: place, radius: 1.8,
          get priority() {
            return slot.spot ? offerPriority(slot.spot, Math.hypot(place.x - player.position.x, place.z - player.position.z)) : -1;
          },
          prompt: () => slot.offer.prompt,
          enabled: () => slot.spot !== null && this.#usable(slot.spot, slot.offer, place),
          use: () => (slot.spot ? use(slot.spot) : undefined),
        },
      };
      this.#slots.push(slot);
      this.#offs.push(interaction.add(slot.item));
    }
  }

  #usable(spot: WorldSpot, offer: Offer, place: SpotPlace): boolean {
    const { x, z } = this.#player.position;
    return (place.x - x) ** 2 + (place.z - z) ** 2 <= offer.reach ** 2 && this.#spots.isFree(spot) && reachable(spot, place, x, z);
  }

  update(dt: number): void {
    for (const slot of this.#slots) if (slot.spot?.on) this.#spots.place!(slot.spot, slot.place);
    if ((this.#wait -= dt) > 0 || this.#player.mode !== 'foot') return;
    this.#wait = SEARCH_SECONDS;
    const { x, z } = this.#player.position, near = this.#spots.near(x, z, SEARCH_RADIUS);
    for (const slot of this.#slots) if (slot.spot && !near.includes(slot.spot)) this.#empty(slot);
    for (const spot of near) {
      if (this.#slots.some((s) => s.spot === spot)) continue;
      const offer = offerOf(spot), slot = offer && this.#slots.find((s) => !s.spot);
      if (!slot) continue;
      slot.spot = spot;
      slot.offer = offer;
      this.#spots.place!(spot, slot.place);
    }
  }

  #empty(slot: Slot): void {
    slot.spot = null;
    slot.place.y = -1000;
  }

  dispose(): void {
    for (const off of this.#offs) off();
  }
}
