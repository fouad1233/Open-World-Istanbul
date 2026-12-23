import type { GameContext, LocalText, Vehicle } from '@contracts';
import '@contracts/ext/economy.ts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import { GoodsDesk } from './goods.ts';
import type { Desk, Offer } from './types.ts';
import type { Icons } from '../panel/icons.ts';
import { tankOf } from '../tank.ts';

/** The one the player sits in, otherwise the closest one in front of the workshop. */
export function customerCar(ctx: GameContext, site: ShopSite): Vehicle | null {
  const { services } = ctx, own = services.tryGet('player')?.vehicle;
  return own ?? services.tryGet('vehicles')?.nearest(site.position[0], site.position[2], 16, (v) => v.def.kind !== 'rail' && v.driver === null && v.tags.has('owned')) ?? null;
}

const nameOf = (v: Vehicle): string => `${v.def.make} ${v.def.model}`;
const NO_CAR: LocalText = { tr: 'Arabayı kapının önüne getir.', en: 'Bring your vehicle to the door.' };

/** Petrol by the litre, and what the shop beside the pumps sells. */
export class FuelDesk implements Desk {
  readonly #ctx: GameContext;
  readonly #site: ShopSite;
  readonly #icons: Icons;
  readonly #shelf: GoodsDesk;

  constructor(ctx: GameContext, site: ShopSite, icons: Icons, shelf: GoodsDesk) {
    this.#ctx = ctx;
    this.#site = site;
    this.#icons = icons;
    this.#shelf = shelf;
  }

  status(): LocalText {
    const v = customerCar(this.#ctx, this.#site), tank = v && tankOf(v);
    if (!v) return { tr: 'Pompada araç yok', en: 'No vehicle at the pump' };
    if (!tank) return { tr: `${nameOf(v)} benzin içmez`, en: `${nameOf(v)} does not drink petrol` };
    return { tr: `${nameOf(v)}: depoda ${Math.round(tank.litres)} / ${tank.capacity} litre`, en: `${nameOf(v)}: ${Math.round(tank.litres)} of ${tank.capacity} litres` };
  }

  offers(): Offer[] {
    const v = customerCar(this.#ctx, this.#site), tank = v && tankOf(v), litre = this.#ctx.services.tryGet('economy')?.price?.('service.fuel-litre') ?? 58, room = tank ? tank.capacity - tank.litres : 0;
    const pump = (id: string, litres: number, name: LocalText): Offer => ({
      id, name, svg: this.#icons.draw('fuel'), price: Math.round(litres * litre), reason: 'service.fuel-litre', verb: { tr: 'Doldur', en: 'Fill up' },
      facts: [{ tr: `${litres.toFixed(1).replace('.', ',')} litre`, en: `${litres.toFixed(1)} litres` }, { tr: `litresi ${litre} ₺`, en: `${litre} ₺ a litre` }],
      blocked: () => (!v ? NO_CAR : !tank ? { tr: 'Bunun deposu yok.', en: 'This one has no tank.' } : room < 1 ? { tr: 'Depo ağzına kadar dolu.', en: 'The tank is full to the brim.' } : null),
      give: () => {
        if (!tank) return false;
        tank.litres = Math.min(tank.capacity, tank.litres + litres);
        this.#ctx.services.tryGet('audio')?.play('home.pour', { position: v.position });
        return true;
      },
    });
    const fuel = [pump('fuel-full', Math.max(0, room), { tr: 'Fulle!', en: 'Fill it up!' })];
    if (room > 12) fuel.push(pump('fuel-ten', 10, { tr: 'On litre at', en: 'Ten litres' }));
    return [...fuel, ...this.#shelf.offers()];
  }
}

export class GarageDesk implements Desk {
  readonly #ctx: GameContext;
  readonly #site: ShopSite;
  readonly #icons: Icons;
  readonly #shelf: GoodsDesk;

  constructor(ctx: GameContext, site: ShopSite, icons: Icons, shelf: GoodsDesk) {
    this.#ctx = ctx;
    this.#site = site;
    this.#icons = icons;
    this.#shelf = shelf;
  }

  status(): LocalText {
    const v = customerCar(this.#ctx, this.#site);
    return v ? { tr: `${nameOf(v)}: durumu %${Math.round(v.health / 10)}`, en: `${nameOf(v)}: ${Math.round(v.health / 10)}% healthy` } : { tr: 'Liftte araç yok', en: 'No vehicle on the lift' };
  }

  offers(): Offer[] {
    const v = customerCar(this.#ctx, this.#site), price = (id: 'service.repair' | 'service.respray', n: number): number => this.#ctx.services.tryGet('economy')?.price?.(id) ?? n;
    const damage = v ? 1 - v.health / 1000 : 0, whole: LocalText = { tr: 'Bunun bir şeyi yok, git gez.', en: 'Nothing wrong with it. Go for a drive.' }, audio = this.#ctx.services.tryGet('audio');
    return [
      {
        id: 'repair', name: { tr: 'Tamir et', en: 'Repair' }, about: { tr: 'Kaporta, motor, cam. Çıkma parça yok, vallahi.', en: 'Body, engine, glass. No used parts, honest.' }, svg: this.#icons.draw('wrench'),
        price: Math.max(400, Math.round((price('service.repair', 3500) * Math.max(0.1, damage) * 1.4) / 50) * 50), reason: 'service.repair', verb: { tr: 'Yap usta', en: 'Do it' },
        blocked: () => (!v ? NO_CAR : v.health >= 995 ? whole : null),
        give() {
          v?.repair();
          audio?.play('impact.metal', { volume: 0.5 });
          return true;
        },
      },
      {
        id: 'service', name: { tr: 'Yağ ve buji bakımı', en: 'Oil and spark plugs' }, about: { tr: 'Sesi kesilir, dumanı azalır.', en: 'Less noise, less smoke.' }, svg: this.#icons.draw('oil'), price: 1200, reason: 'service.repair',
        verb: { tr: 'Yap usta', en: 'Do it' }, blocked: () => (!v ? NO_CAR : v.health >= 995 ? whole : null),
        give() {
          if (v) v.health = Math.min(1000, v.health + 250);
          return true;
        },
      },
      {
        id: 'respray', name: { tr: 'Fırın boya', en: 'Respray' }, about: { tr: 'Renk seç, akşama kurur.', en: 'Pick a colour, dry by the evening.' }, svg: this.#icons.draw('spray'), price: price('service.respray', 9000), reason: 'service.respray',
        colors: [...new Set([...(v?.def.colors ?? []), '#c4161c', '#f2c521', '#0f6b4a', '#1c4fa0', '#e8e4da', '#17191d'])].slice(0, 10), verb: { tr: 'Boya', en: 'Paint it' }, blocked: () => (v ? null : NO_CAR),
        give(_, color) {
          if (color) v?.paint(color);
          return Boolean(color);
        },
      },
      ...this.#shelf.offers(),
    ];
  }
}
