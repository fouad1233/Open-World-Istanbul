import type { GameContext, LocalText, Vec3 } from '@contracts';
import { Bring, starts } from './bring.ts';
import type { Inbox } from './inbox.ts';
import { text } from './kit.ts';

export interface Dish { item: string; count: number }
export interface Menu { id: string; name: LocalText; dishes: readonly Dish[] }

export const COOK = text('Dürümcü Yaşar Usta', 'Yaşar Usta, wraps'), RIZA = text('Oto Rıza', 'Rıza Motors'), TOW = text('Oto Kurtarma', 'Roadside help'), MUM = text('Annem', 'Mum');

export const MENUS: readonly Menu[] = [
  { id: 'wrap', name: text('Dürüm menü', 'Wrap menu'), dishes: [{ item: 'adana-wrap', count: 1 }, { item: 'ayran', count: 1 }] },
  { id: 'doner', name: text('Döner ekmek menü', 'Döner menu'), dishes: [{ item: 'doner-bread', count: 1 }, { item: 'cola', count: 1 }] },
  { id: 'lahmacun', name: text('İki lahmacun, ayran', 'Two lahmacun and ayran'), dishes: [{ item: 'lahmacun', count: 2 }, { item: 'ayran', count: 1 }] },
  { id: 'dessert', name: text('Künefe ve çay', 'Künefe and tea'), dishes: [{ item: 'kunefe', count: 1 }, { item: 'tea', count: 1 }] },
];

/** Share of the list price; nobody asks where the car comes from. */
const FRIENDLY = 0.3;
const DELIVERY = 45;
/** How near the courier has to be to hand it over. */
const HAND = 13;

export interface Offer { id: string; name: string; price: number; color: string }

/** People who do something for money when the player calls. */
export class Errands {
  readonly #ctx: GameContext;
  readonly #inbox: Inbox;
  #courier: { bring: Bring; menu: Menu } | null = null;
  #ordering = false;
  #offers: { day: number; list: Offer[] } | null = null;
  #pocketMoney = -1;

  constructor(ctx: GameContext, inbox: Inbox) {
    this.#ctx = ctx;
    this.#inbox = inbox;
  }

  /** What is on its way, with the seconds left. */
  get order(): { menu: Menu; eta: number } | null {
    return this.#courier ? { menu: this.#courier.menu, eta: this.#courier.bring.eta } : null;
  }

  price(menu: Menu): number {
    const items = this.#ctx.services.tryGet('inventory')?.items;
    return Math.round((menu.dishes.reduce((n, d) => n + (items?.get(d.item)?.price ?? 120) * d.count, 0) + DELIVERY) / 5) * 5;
  }

  #write(from: LocalText, words: LocalText): void {
    this.#inbox.add({ from, text: words });
  }

  /** Returns what the other side says. */
  async food(menu: Menu): Promise<LocalText> {
    const { services } = this.#ctx, player = services.tryGet('player');
    if (this.#courier || this.#ordering) return text('Yolda kardeşim, iki dakika sabret.', 'It is on its way, two more minutes.');
    if (!services.has('inventory') || !player) return text('Usta bugün kapalı.', 'The kitchen is closed today.');
    if (player.vehicle) return text('Dur bir yerde de getirelim, kovalayamayız seni.', 'Stop somewhere first, we cannot chase you.');
    const price = this.price(menu);
    if ((services.tryGet('economy')?.money ?? Infinity) < price) return text(`${price} lira tutuyor, veresiye defteri kapandı.`, `That is ${price} lira, and we no longer sell on credit.`);
    this.#ordering = true;
    const bring = await Bring.call(this.#ctx, 'scooter-courier', { style: 'hurried', archetype: 'worker' }).catch((e: unknown) => (this.#ctx.log('phone').warn('no courier:', e), null));
    this.#ordering = false;
    if (!bring) return text('Orası neresi, motor giremez. Caddeye çık da ara.', 'Where is that? No scooter gets there. Go to a street and call.');
    services.tryGet('economy')?.spend(price, 'buy:delivery');
    this.#courier = { bring, menu };
    return text('Hemen çıkıyor, soğutmadan getiririz!', 'Leaving right now, you get it hot!');
  }

  update(dt: number): void {
    const c = this.#courier;
    if (!c) return;
    const now = c.bring.update(dt);
    if (now === 'coming' && !(c.bring.distance < HAND && Math.abs(c.bring.vehicle.speed) < 1)) return;
    this.#courier = null;
    if (now === 'lost') return this.#write(COOK, text('Kurye devrilmiş, paran iade. Kusura bakma.', 'The courier fell off, you get your money back. Sorry.')), void this.#ctx.services.tryGet('economy')?.earn(this.price(c.menu), 'refund:delivery');
    for (const d of c.menu.dishes) this.#ctx.services.tryGet('inventory')?.add(d.item, d.count);
    this.#ctx.events.emit('ui:toast', { text: text(`${c.menu.name.tr} geldi, çantanda. Afiyet olsun!`, `${c.menu.name.en} is in your backpack. Enjoy!`), icon: 'food' });
    setTimeout(() => c.bring.leave(), 2500);
  }

  /** Four cars a day, never the same ones. */
  offers(): readonly Offer[] {
    const { services } = this.#ctx, day = services.tryGet('environment')?.day ?? 0, vehicles = services.tryGet('vehicles');
    if (this.#offers?.day === day) return this.#offers.list;
    const rng = this.#ctx.rng(`riza/${day}`), all = [...(vehicles?.catalogue.values() ?? [])].filter((v) => v.kind === 'car' && v.price > 0 && !['bus', 'truck', 'taxi', 'police', 'emergency', 'service'].includes(v.class));
    const list: Offer[] = [];
    while (list.length < 4 && all.length) {
      const [v] = all.splice(rng.int(0, all.length - 1), 1);
      list.push({ id: v!.id, name: `${v!.make} ${v!.model}`, price: Math.round((v!.price * FRIENDLY * rng.range(0.8, 1.2)) / 1000) * 1000, color: v!.colors.length ? rng.pick(v!.colors) : '#888888' });
    }
    this.#offers = { day, list };
    return list;
  }

  /** Leaves the car around the corner and marks it on the map. */
  async car(o: Offer): Promise<LocalText> {
    const { services } = this.#ctx, player = services.tryGet('player'), roads = services.tryGet('roads'), vehicles = services.tryGet('vehicles');
    if (!player || !roads || !vehicles) return text('Bugün iş yok.', 'No business today.');
    if ((services.tryGet('economy')?.money ?? 0) < o.price) return text('Para peşin, araba meşin. Paranı denkleştir, gel.', 'Cash first, car later. Come back with the money.');
    const { x, z } = player.position, corner = starts(roads, x, z, 32, 140).sort((a, b) => a.distance - b.distance).find((s) => !vehicles.nearest(s.at[0], s.at[2], 6));
    if (!corner) return text('Oraya araba giremez, bir caddeye çık.', 'No car gets there, go to a street.');
    // At the right-hand kerb, out of the way of the others.
    const e = roads.edge(corner.lane.edge), side = Math.max(0, e.width / 2 - 1.2) * (e.lanesBackward ? 0.5 : 0.8), at: Vec3 = [corner.at[0] + Math.cos(corner.yaw) * side, corner.at[1] + 0.3, corner.at[2] - Math.sin(corner.yaw) * side];
    if (!services.tryGet('economy')?.spend(o.price, 'buy:car')) return text('Para peşin.', 'Cash first.');
    await vehicles.spawn(o.id, { position: at, yaw: corner.yaw, mode: 'parked', color: o.color, tags: ['owned'] });
    services.tryGet('map')?.setWaypoint({ x: at[0], z: at[2] });
    return text('Köşede duruyor, anahtar üstünde. Beni tanımıyorsun, tamam mı?', 'Round the corner, key in the lock. You do not know me, all right?');
  }

  repair(): LocalText {
    const { services } = this.#ctx, player = services.tryGet('player'), p = player?.position, v = player?.vehicle ?? (p ? services.tryGet('vehicles')?.nearest(p.x, p.z, 25, (x) => x.driver === null) : null), economy = services.tryGet('economy'), price = economy?.price?.('service.repair') ?? 1500;
    if (!v) return text('Yakınında tamir edilecek araba göremedim.', 'I see no car near you that needs help.');
    if (v.health > 950) return text('Bunun nesi var, turp gibi araba!', 'Nothing wrong with it, fit as a fiddle!');
    if (economy?.spend(price, 'service:repair') === false) return text(`${price} lira tutar, paran çıkışmıyor.`, `That would be ${price} lira, you do not have it.`);
    v.repair();
    return text('Tamamdır, bas gaza!', 'All done, off you go!');
  }

  /** Once a day she sends a little something. */
  mum(): LocalText {
    const { services } = this.#ctx, day = services.tryGet('environment')?.day ?? 0, weather = services.tryGet('environment')?.weather;
    if (this.#pocketMoney !== day) {
      this.#pocketMoney = day;
      services.tryGet('economy')?.earn(500, 'gift:mum');
      return text('Hesabına biraz harçlık attım kuzum, sıcak bir şeyler ye. Aç gezme.', 'I sent you some pocket money, dear. Eat something warm.');
    }
    if ((services.tryGet('player')?.hunger ?? 0) > 0.5) return text('Sesin yorgun geliyor, sen yine bir şey yemedin değil mi?', 'You sound tired. You have not eaten again, have you?');
    if (weather === 'rain' || weather === 'snow' || weather === 'storm') return text('Dışarısı buz gibi, atkını taktın mı?', 'It is freezing outside, are you wearing your scarf?');
    return text('Ara sıra ara da sesini duyalım. Hadi, dikkat et kendine.', 'Call more often so we hear your voice. Take care of yourself.');
  }

  dispose(): void {
    this.#courier?.bring.handle.release();
  }
}
