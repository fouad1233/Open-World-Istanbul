import type { CharacterLook, GameContext, LocalText, PlayerMode, PoiRecord, Point3, ShopType, Unsubscribe, Vec3 } from '@contracts';
import '@contracts/ext/interaction.ts';
import '@contracts/ext/save.ts';
import '@contracts/ext/spots.ts';
import type { ShopIdentity, ShopService, ShopSite } from '@contracts/ext/shops.ts';
import { hash32 } from '@core/math/rng.ts';
import { openDesk } from './desks/index.ts';
import type { Savings } from './desks/money.ts';
import type { Offer } from './desks/types.ts';
import { clock, isOpen } from './hours.ts';
import { Names } from './naming.ts';
import { Icons } from './panel/icons.ts';
import { ShopCamera } from './panel/shop-camera.ts';
import { ShopPanel } from './panel/shop-panel.ts';
import type { Stall } from './street/stall.ts';
import { Street } from './street/street.ts';

const VERBS: Readonly<Record<string, LocalText>> = {
  goods: { tr: 'Bir şeyler al', en: 'Buy something' }, wear: { tr: 'Bak, dene', en: 'Have a look, try on' }, vehicles: { tr: 'Araçlara bak', en: 'Look at the vehicles' }, garage: { tr: 'Ustayla konuş', en: 'Talk to the mechanic' },
  fuel: { tr: 'Pompaya yanaş', en: 'Use the pump' }, hotel: { tr: 'Resepsiyona git', en: 'Go to the reception' }, bank: { tr: 'Para işleri', en: 'Money matters' }, barber: { tr: 'Tıraş ol', en: 'Get a haircut' }, boat: { tr: 'Teknelere bak', en: 'Look at the boats' }, atm: { tr: 'Bankamatik', en: 'Cash machine' },
};

export interface ShopsSave {
  savings: Savings;
  look: CharacterLook | null;
}

/** All shops: who is where, what happens at the door. */
export class Shops implements ShopService {
  readonly types: ReadonlyMap<string, ShopType>;
  readonly street: Street;
  readonly #ctx: GameContext;
  readonly #names: Names;
  readonly #icons: Icons;
  readonly #camera: ShopCamera;
  readonly #panel: ShopPanel | null;
  /** Day a till was emptied. */
  readonly #robbed = new Map<string, number>();
  readonly #sulks = new Map<string, Set<string>>();
  saved: ShopsSave = { savings: { amount: 0, day: 0 }, look: null };
  #visits = 0;

  constructor(ctx: GameContext, types: ReadonlyMap<string, ShopType>) {
    this.#ctx = ctx;
    this.types = types;
    this.#names = new Names(types);
    this.#icons = new Icons(types.values(), () => ctx.services.tryGet('inventory'));
    this.#camera = new ShopCamera(ctx);
    const ui = ctx.services.tryGet('ui');
    this.#panel = ui ? new ShopPanel(ctx, ui) : null;
    this.street = new Street(ctx, { names: this.#names, types, offer: (site, type, stall) => this.#offer(site, type, stall) });
  }

  get panelOpen(): boolean {
    return this.#panel?.isOpen ?? false;
  }

  identify(poi: Pick<PoiRecord, 'id' | 'type'>): ShopIdentity | null {
    return this.#names.identify(poi);
  }

  isOpen(type: string, hour = this.#ctx.services.tryGet('environment')?.timeOfDay ?? 12): boolean {
    const t = this.types.get(type);
    return t !== undefined && isOpen(t, hour);
  }

  nearest(at: Point3, radius: number, filter?: (site: ShopSite) => boolean): ShopSite | null {
    return this.street.nearest(at, radius, filter);
  }

  /** The shop a table on the pavement belongs to; null upstairs, on benches and in rooms. */
  tableAt([x, y, z]: Vec3): { site: ShopSite; type: ShopType } | null {
    const site = this.nearest({ x, y, z }, 9, (s) => s.id.startsWith('p') && Math.abs(s.position[1] - y) < 4 && ['food', 'cafe'].includes(this.types.get(s.type)?.blip ?? '') && this.isOpen(s.type));
    const type = site && this.types.get(site.type), table = this.#ctx.services.tryGet('spots')?.near(x, z, 1.2, 'seat').some((s) => s.tags?.includes('cafe'));
    return site && type && table ? { site, type } : null;
  }

  #offer(site: ShopSite, type: ShopType, stall: Stall | null): Unsubscribe {
    const [x, y, z] = site.position, drive = type.trade === 'fuel' || type.trade === 'garage', modes: PlayerMode[] = drive ? ['foot', 'vehicle'] : ['foot'];
    // A cash machine never sleeps; its place on the map is the only thing it shares with the bank.
    const always = type.trade === 'bank', open = (): boolean => always || this.isOpen(type.id);
    const verb = type.id === 'barber' ? VERBS.barber! : type.id === 'boat-dealer' ? VERBS.boat! : VERBS[type.trade ?? 'goods']!;
    const till: LocalText = { tr: 'Kasayı boşalt!', en: 'Empty the till!' }, first = type.stock[0], item = stall && first ? this.#ctx.services.tryGet('inventory')?.items.get(first.item) : undefined;
    const prompt: LocalText = item && first ? { tr: `${item.name.tr} al (${first.price} ₺)`, en: `Buy ${item.name.en.toLowerCase()} (${first.price} ₺)` } : verb;
    return this.#ctx.services.get('interaction').add({
      id: `shops/${site.id}`, position: { x, y: y + 1.15, z }, radius: drive ? 8 : 1.9, modes,
      prompt: () => (this.#armed() && open() ? till : prompt),
      detail: () => (open() ? { tr: `${site.name} · ${site.owner}`, en: `${site.name} · ${site.owner}` } : { tr: `${site.name} · kapalı, açılış ${clock(type.opens)}`, en: `${site.name} · closed, opens at ${clock(type.opens)}` }),
      enabled: () => !this.panelOpen && (!stall || stall.out) && Math.abs(this.#ctx.services.tryGet('player')?.vehicle?.speed ?? 0) < 2,
      use: () => {
        if (!open()) return this.#closed(type);
        if (this.#armed()) return void this.rob(site);
        this.open(site);
      },
    });
  }

  #armed(): boolean {
    const gun = this.#ctx.services.tryGet('combat')?.current;
    return Boolean(gun && gun.def.kind !== 'melee');
  }

  #closed(type: ShopType): void {
    this.#ctx.services.tryGet('audio')?.play('impact.wood', { volume: 0.4 });
    this.#ctx.events.emit('ui:toast', { text: { tr: `Kapalı. ${clock(type.opens)} ile ${clock(type.closes)} arası açık.`, en: `Closed. Open from ${clock(type.opens)} to ${clock(type.closes)}.` } });
  }

  open(site: ShopSite): void {
    this.#show(site);
  }

  menu(site: ShopSite, order: (offer: Offer) => void): void {
    this.#show(site, order);
  }

  #show(site: ShopSite, order?: (offer: Offer) => void): void {
    const type = this.types.get(site.type), { services, events } = this.#ctx;
    if (!type || !this.#panel || this.panelOpen) return;
    const step = this.#doorstep(site), rooms = services.tryGet('interiors'), lines = [type.greeting, ...(type.greetings ?? [])], greeting = lines[(hash32(site.id) + this.#visits++) % lines.length]!;
    const desk = openDesk(this.#ctx, type, site, {
      icons: this.#icons, camera: this.#camera, savings: this.saved.savings, step,
      dressed: (look) => {
        this.saved.look = look;
        services.tryGet('save')?.requestAutosave?.('shop');
      },
    });
    const sulks = this.#sulks.get(site.id) ?? new Set<string>();
    this.#sulks.set(site.id, sulks);
    const walkIn = type.interior && type.trade !== 'hotel' && !order && !/^[sa]/.test(site.id) && services.tryGet('player')?.mode === 'foot' ? type.interior : null;
    this.#panel.open({
      site, type, desk, greeting, sulks, order,
      enter: rooms && walkIn ? () => void rooms.enter(walkIn, { seed: hash32(site.id) % 1000, exitTo: step, exitYaw: site.yaw }) : undefined,
      bought: (offer, count, price) => {
        events.emit('shop:bought', { shop: site, item: offer.id, count, price });
        if (price > 5000) services.tryGet('save')?.requestAutosave?.('shop');
      },
    });
    events.emit('shop:opened', { shop: site });
    services.tryGet('audio')?.play('home.door-open', { position: { x: site.position[0], y: site.position[1] + 1.2, z: site.position[2] }, volume: 0.5 });
  }

  /** Feet of somebody who has just stepped out. */
  #doorstep({ position: [x, y, z], yaw }: ShopSite): Vec3 {
    const px = x - Math.sin(yaw) * 0.9, pz = z - Math.cos(yaw) * 0.9;
    return [px, this.#ctx.services.tryGet('world')?.surfaceHeight(px, pz) ?? y, pz];
  }

  rob(site: ShopSite): number {
    const { services, events } = this.#ctx, day = services.tryGet('environment')?.day ?? 0, [x, y, z] = site.position, at = { x, y, z };
    services.tryGet('wanted')?.crime('theft', at);
    services.tryGet('npcs')?.panic(at, 18);
    if (this.#robbed.get(site.id) === day) {
      events.emit('ui:subtitle', { speaker: site.owner, text: { tr: 'Kasada kuruş kalmadı, yemin ederim!', en: 'Not a penny left in the till, I swear!' }, seconds: 3 });
      return 0;
    }
    this.#robbed.set(site.id, day);
    const amount = 600 + (hash32(`${site.id}/${day}`) % 58) * 100;
    services.tryGet('economy')?.earn(amount, 'pickup:till');
    events.emit('ui:subtitle', { speaker: site.owner, text: { tr: 'Al, al hepsi senin! Çocuğum var benim!', en: 'Take it, take it all! I have children!' }, seconds: 3 });
    events.emit('shop:robbed', { shop: site, amount });
    return amount;
  }

  /** A new day: nobody bears a grudge. */
  newDay(): void {
    this.#sulks.clear();
  }

  dispose(): void {
    this.#panel?.close();
    this.street.dispose();
    this.#camera.release();
  }
}
