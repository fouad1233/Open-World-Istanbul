import type { GameContext, LocalText, ShopType, Vec3 } from '@contracts';
import '@contracts/ext/economy.ts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import type { Icons } from '../panel/icons.ts';
import { GoodsDesk } from './goods.ts';
import type { Desk, Offer } from './types.ts';

/** Share per day; 38 % a year sounds better than it is. */
const DAILY = 0.38 / 365;

export interface Savings {
  amount: number;
  /** Day the interest was paid up to. */
  day: number;
}

export function payInterest(s: Savings, today: number): number {
  const days = Math.max(0, today - s.day), before = s.amount;
  s.day = today;
  s.amount = Math.floor(s.amount * (1 + DAILY) ** days);
  return s.amount - before;
}

/** Bank and cash machine: money in the account is safe from hospitals and thieves. */
export class BankDesk implements Desk {
  readonly #ctx: GameContext;
  readonly #icons: Icons;
  readonly #savings: Savings;

  constructor(ctx: GameContext, icons: Icons, savings: Savings) {
    this.#ctx = ctx;
    this.#icons = icons;
    this.#savings = savings;
    payInterest(savings, ctx.services.tryGet('environment')?.day ?? savings.day);
  }

  status(): LocalText {
    const n = this.#ctx.services.tryGet('ui')?.money(this.#savings.amount) ?? String(this.#savings.amount);
    return { tr: `Hesabında ${n} var`, en: `${n} in your account` };
  }

  offers(): Offer[] {
    const { economy, ui } = { economy: this.#ctx.services.tryGet('economy'), ui: this.#ctx.services.tryGet('ui') }, s = this.#savings, money = (n: number): string => ui?.money(n) ?? `${n} ₺`, cash = economy?.money ?? 0;
    const sums = [500, 2000, 10_000];
    const deposit = [...sums.filter((n) => n < cash), cash].filter((n) => n > 0).map((n): Offer => ({
      id: `in-${n}`, name: n === cash ? { tr: `Hepsini yatır: ${money(n)}`, en: `Deposit all: ${money(n)}` } : { tr: `${money(n)} yatır`, en: `Deposit ${money(n)}` }, svg: this.#icons.draw('deposit'), price: n, reason: 'atm:deposit', verb: { tr: 'Yatır', en: 'Deposit' },
      facts: [{ tr: 'yıllık %38 faiz', en: '38% a year' }],
      give() {
        s.amount += n;
        return true;
      },
    }));
    const withdraw = [...sums.filter((n) => n < s.amount), s.amount].filter((n) => n > 0).map((n): Offer => ({
      id: `out-${n}`, name: n === s.amount ? { tr: `Hepsini çek: ${money(n)}`, en: `Withdraw all: ${money(n)}` } : { tr: `${money(n)} çek`, en: `Withdraw ${money(n)}` }, svg: this.#icons.draw('withdraw'), price: 0, reason: 'atm:withdraw', verb: { tr: 'Çek', en: 'Withdraw' },
      give() {
        s.amount -= n;
        economy?.earn(n, 'atm:withdraw');
        return true;
      },
    }));
    return [...deposit, ...withdraw];
  }
}

export class HotelDesk implements Desk {
  readonly #ctx: GameContext;
  readonly #type: ShopType;
  readonly #site: ShopSite;
  readonly #step: Vec3;
  readonly #icons: Icons;

  constructor(ctx: GameContext, type: ShopType, site: ShopSite, step: Vec3, icons: Icons) {
    this.#ctx = ctx;
    this.#type = type;
    this.#site = site;
    this.#step = step;
    this.#icons = icons;
  }

  offers(): Offer[] {
    const { services } = this.#ctx, rooms = services.tryGet('interiors'), room = this.#type.interior;
    const night: Offer = {
      id: 'night', name: { tr: 'Oda, bir gece', en: 'A room for the night' }, about: { tr: 'Haliç manzarası, sıcak su, dar asansör.', en: 'View of the Golden Horn, hot water, narrow lift.' }, svg: this.#icons.draw('bed'),
      price: services.tryGet('economy')?.price?.('service.hotel-night') ?? 3200, reason: 'service.hotel-night', verb: { tr: 'Odayı tut', en: 'Take the room' }, leaves: true,
      facts: [{ tr: 'uyku ve kayıt', en: 'sleep and save' }],
      blocked: () => (rooms && room ? null : { tr: 'Bu gece doluyuz.', en: 'Fully booked tonight.' }),
      give: () => {
        if (!rooms || !room) return false;
        void rooms.enter(room, { exitTo: this.#step, exitYaw: this.#site.yaw });
        return true;
      },
    };
    return [night, ...new GoodsDesk(this.#ctx, this.#type, this.#icons).offers()];
  }
}
