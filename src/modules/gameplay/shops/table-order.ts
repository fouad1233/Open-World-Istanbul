import type { GameContext, ShopType, Unsubscribe, Vec3 } from '@contracts';
import '@contracts/ext/interaction.ts';
import '@contracts/ext/seating.ts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import type { Offer } from './desks/types.ts';
import type { Waiter } from './street/waiter.ts';

/** Seconds after a meal until the menu is offered again; before that the seat has its own things to do. */
const REST = 25;

/** The menu at a table outside: chosen from the panel, brought by the waiter, eaten on the seat. */
export class TableOrder {
  readonly #ctx: GameContext;
  readonly #waiter: Waiter;
  readonly #offs: Unsubscribe[];
  #seat: { site: ShopSite; type: ShopType; at: Vec3 } | null = null;
  #item: Unsubscribe | null = null;
  #wait = 0;

  constructor(ctx: GameContext, waiter: Waiter, find: (at: Vec3) => { site: ShopSite; type: ShopType } | null, menu: (site: ShopSite, type: ShopType, order: (offer: Offer) => void) => void) {
    this.#ctx = ctx;
    this.#waiter = waiter;
    this.#offs = [
      ctx.events.on('seat:taken', ({ spot, position }) => {
        const found = spot === 'seat' ? find(position) : null;
        if (!found) return;
        this.#leave();
        this.#seat = { ...found, at: position };
        this.#wait = 0;
        const { site, type } = found;
        this.#item = ctx.services.get('interaction').add({
          id: 'shops/menu', position: ctx.services.tryGet('player')?.position ?? { x: position[0], y: position[1], z: position[2] }, radius: 3, priority: 2, modes: ['activity'],
          prompt: { tr: 'Menüye bak', en: 'Look at the menu' }, detail: { tr: site.name, en: site.name }, enabled: () => this.#wait <= 0,
          use: () => menu(site, type, (offer) => this.#order(offer)),
        });
      }),
      ctx.events.on('seat:left', () => this.#leave()),
      // Tea asked for with the seat's own menu comes from the same kitchen.
      ctx.events.on('seat:order', ({ order }) => {
        const found = find(order.position);
        if (!found) return;
        this.#wait = REST;
        waiter.take(order, found.site, found.type);
      }),
    ];
  }

  #order(offer: Offer): void {
    const seat = this.#seat;
    if (!seat) return;
    this.#wait = REST;
    this.#waiter.send(seat.site, seat.at, () => {
      const { services, events } = this.#ctx, economy = services.tryGet('economy');
      // Whoever has left does not pay.
      if (this.#seat !== seat || (economy && !economy.spend(offer.price, offer.reason))) return;
      events.emit('shop:bought', { shop: seat.site, item: offer.id, count: 1, price: offer.price });
      void offer.give(1, null);
      if (offer.edible) services.tryGet('inventory')?.use(offer.id);
    });
  }

  update(dt: number): void {
    if (this.#wait > 0 && this.#waiter.busy === 0 && !this.#ctx.services.tryGet('inventory')?.busy) this.#wait -= dt;
  }

  #leave(): void {
    this.#item?.();
    this.#item = this.#seat = null;
  }

  dispose(): void {
    this.#leave();
    for (const off of this.#offs) off();
  }
}
