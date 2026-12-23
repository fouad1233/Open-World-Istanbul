import type { CharacterHandle, GameContext, LocalText, ShopType, Vec3 } from '@contracts';
import type { SeatOrder } from '@contracts/ext/seating.ts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import '@contracts/ext/seating.ts';

const PACE = 1.35;
/** Seconds between the order and the first step out of the door. */
const KITCHEN = 3;

const COMING: readonly LocalText[] = [
  { tr: 'Hemen getiriyorum!', en: 'Right away!' }, { tr: 'Bir tane, geliyooor!', en: 'One, coming uuup!' }, { tr: 'Baş üstüne, iki dakika.', en: 'With pleasure, two minutes.' },
];
const SERVED: readonly LocalText[] = [
  { tr: 'Buyurun, afiyet olsun.', en: 'Here you are, enjoy.' }, { tr: 'Sıcak, dikkat edin. Afiyet olsun.', en: 'Careful, it is hot. Enjoy.' }, { tr: 'Afiyet olsun, başka bir arzunuz?', en: 'Enjoy. Anything else?' },
];

interface Errand {
  site: ShopSite;
  /** Feet of the guest. */
  guest: Vec3;
  wait: number;
  phase: 'kitchen' | 'out' | 'back';
  /** Metres walked on this way. */
  way: number;
  figure: CharacterHandle | null;
  serve(): void;
}

/** Carries orders from the door to the tables outside, tray in hand. */
export class Waiter {
  readonly #ctx: GameContext;
  readonly #errands: Errand[] = [];
  #words = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  get busy(): number {
    return this.#errands.length;
  }

  /** An order the `seating` module raised at one of our tables. */
  take(order: SeatOrder, site: ShopSite, type: ShopType): void {
    const { services, events } = this.#ctx, economy = services.tryGet('economy');
    const price = type.stock.find((s) => s.item === order.item)?.price ?? economy?.price?.(order.item) ?? services.tryGet('inventory')?.items.get(order.item)?.price ?? 0;
    order.accept();
    this.send(site, order.position, () => {
      if (economy && !economy.spend(price, `buy:${order.item}`)) {
        events.emit('ui:toast', { text: { tr: 'Paran yetmedi, garson çayı geri götürdü.', en: 'Not enough money. The waiter took the glass back.' } });
        events.emit('seat:served', { order: order.id, item: null });
        return;
      }
      events.emit('seat:served', { order: order.id, item: order.item });
      events.emit('shop:bought', { shop: site, item: order.item, count: 1, price });
    });
  }

  send(site: ShopSite, guest: Vec3, serve: () => void): void {
    this.#errands.push({ site, guest, serve, wait: KITCHEN, phase: 'kitchen', way: 0, figure: null });
    this.#say(COMING);
  }

  update(dt: number): void {
    for (let i = this.#errands.length - 1; i >= 0; i--) if (this.#step(this.#errands[i]!, dt)) this.#errands.splice(i, 1);
  }

  #step(e: Errand, dt: number): boolean {
    if (e.phase === 'kitchen') {
      if ((e.wait -= dt) > 0) return false;
      e.phase = 'out';
      e.figure = this.#figure(e.site);
    }
    const [dx, , dz] = e.site.position, gx = e.guest[0] - dx, gz = e.guest[2] - dz, length = Math.hypot(gx, gz), reach = Math.max(0.2, length - 0.75);
    e.way += dt * PACE;
    const done = e.way >= reach, along = Math.min(e.way, reach), t = (e.phase === 'out' ? along : reach - along) / Math.max(length, 0.01);
    if (e.figure) {
      const x = dx + gx * t, z = dz + gz * t, world = this.#ctx.services.tryGet('world');
      Object.assign(e.figure.position, { x, y: world?.surfaceHeight(x, z) ?? e.guest[1], z });
      e.figure.yaw = e.phase === 'out' ? Math.atan2(-gx, -gz) : Math.atan2(gx, gz);
    }
    if (!done) return false;
    if (e.phase === 'out') {
      e.serve();
      this.#say(SERVED);
      this.#ctx.services.tryGet('audio')?.play('home.tea-spoon', { position: { x: e.guest[0], y: e.guest[1] + 0.7, z: e.guest[2] } });
      e.figure?.hold(null, 'right');
      e.phase = 'back';
      e.way = 0;
      return false;
    }
    e.figure?.dispose();
    return true;
  }

  #figure(site: ShopSite): CharacterHandle | null {
    const characters = this.#ctx.services.tryGet('characters');
    if (!characters?.archetypes.has('waiter')) return null;
    const figure = characters.create(characters.randomLook('waiter', site.name.length * 31 + site.owner.length), { detail: 'hero' });
    Object.assign(figure.position, { x: site.position[0], y: site.position[1], z: site.position[2] });
    figure.play('walk');
    figure.hold('tray-teas', 'right');
    return figure;
  }

  #say(lines: readonly LocalText[]): void {
    this.#ctx.events.emit('ui:subtitle', { speaker: 'Garson', text: lines[this.#words++ % lines.length]!, seconds: 2.5 });
  }

  dispose(): void {
    for (const e of this.#errands.splice(0)) e.figure?.dispose();
  }
}
