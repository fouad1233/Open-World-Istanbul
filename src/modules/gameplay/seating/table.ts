import type { AnimationId, GameContext, LocalText, PlayerService } from '@contracts';
import type { SeatOrder } from '@contracts/ext/seating.ts';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import '@contracts/ext/inventory.ts';
import '@contracts/ext/economy.ts';
import { seatMenu, type SeatChoice, type SeatEntry } from './menu.ts';
import { tableOf } from './offers.ts';

const DRINKS = ['tea', 'turkish-coffee'];
const FALLBACK_PRICE: Readonly<Record<string, number>> = { tea: 30, 'turkish-coffee': 110 };
/** A shop that has accepted gets this long before the guest gives up. */
const PATIENCE = 60;
const SIPS = 5, SIP_SECONDS = 6;

const COMING: readonly LocalText[] = [
  { tr: 'Hemen geliyor!', en: 'Coming right up!' }, { tr: 'Getiriyorum abi, taze demledim.', en: 'On its way, freshly brewed.' }, { tr: 'Bir tane, hemen!', en: 'One, right away!' },
];
const SERVED: readonly LocalText[] = [{ tr: 'Afiyet olsun.', en: 'Enjoy.' }, { tr: 'Buyurun, sıcak sıcak.', en: 'Here you are, nice and hot.' }, { tr: 'Afiyet olsun, şekeri yanında.', en: 'Enjoy, sugar is on the side.' }];

interface Drinking {
  item: string;
  sips: number;
  wait: number;
}

/** Everything that is eaten, drunk and ordered on one seat. */
export class Table {
  readonly #ctx: GameContext;
  readonly #player: PlayerService;
  readonly #pose: AnimationId;
  readonly #table: string | null;
  readonly #off: () => void;
  #order: { id: number; item: string; accepted: boolean; wait: number; price: number } | null = null;
  #drinking: Drinking | null = null;
  static #next = 1;

  constructor(ctx: GameContext, player: PlayerService, spot: WorldSpot, pose: AnimationId) {
    this.#ctx = ctx;
    this.#player = player;
    this.#pose = pose;
    this.#table = tableOf(spot);
    this.#off = ctx.events.on('seat:served', ({ order, item }) => {
      if (order !== this.#order?.id) return;
      this.#order = null;
      if (item) this.#drink(item);
    });
  }

  /** Hands or waiter are busy. */
  get busy(): boolean {
    return this.#order !== null || this.#drinking !== null || Boolean(this.#ctx.services.tryGet('inventory')?.busy);
  }

  entries(watching: boolean): SeatEntry[] {
    const { services } = this.#ctx, inventory = services.tryGet('inventory'), economy = services.tryGet('economy');
    const drinks = DRINKS.map((id) => ({
      item: inventory?.items.get(id) ?? { id, name: id === 'tea' ? { tr: 'Çay', en: 'Tea' } : { tr: 'Türk kahvesi', en: 'Turkish coffee' }, icon: id, kind: 'drink' as const, price: FALLBACK_PRICE[id]! },
      price: this.#price(id),
    }));
    return seatMenu({ bag: inventory?.list() ?? [], table: this.#table, drinks, money: economy?.money ?? Infinity, watching });
  }

  #price(id: string): number {
    const { services } = this.#ctx;
    return services.tryGet('economy')?.price?.(id) ?? services.tryGet('inventory')?.items.get(id)?.price ?? FALLBACK_PRICE[id] ?? 0;
  }

  choose(choice: Exclude<SeatChoice, { do: 'view' }>): void {
    // The inventory moves the arms, feeds the player and leaves the wrapper.
    if (choice.do === 'consume') this.#ctx.services.tryGet('inventory')?.use(choice.item);
    else this.#ask(choice.item);
  }

  #ask(item: string): void {
    const { position } = this.#player;
    const pending = { id: Table.#next++, item, accepted: false, wait: 5 + this.#ctx.rng(`tea/${Table.#next}`).next() * 4, price: this.#price(item) };
    const order: SeatOrder = {
      id: pending.id, shop: this.#table ?? 'cafe', item, position: [position.x, position.y, position.z],
      accept() {
        pending.accepted = true;
        pending.wait = PATIENCE;
      },
    };
    this.#order = pending;
    this.#ctx.events.emit('seat:order', { order });
    if (!pending.accepted) this.#waiter(COMING);
  }

  #waiter(lines: readonly LocalText[]): void {
    this.#ctx.events.emit('ui:subtitle', { speaker: 'Garson', text: lines[Table.#next % lines.length]!, seconds: 2.5 });
  }

  #drink(item: string): void {
    this.#drinking = { item, sips: SIPS, wait: 2.5 };
    this.#player.character.hold(this.#ctx.services.tryGet('inventory')?.items.get(item)?.prop ?? 'tea', 'right');
    this.#player.character.play('sit-tea', { fade: 0.4 });
    this.#ctx.services.tryGet('audio')?.play('home.tea-spoon', { position: this.#player.position });
  }

  update(dt: number): void {
    const { services } = this.#ctx;
    const order = this.#order;
    if (order && (order.wait -= dt) <= 0) {
      this.#order = null;
      if (order.accepted) this.#ctx.events.emit('ui:toast', { text: { tr: 'Sipariş gelmedi, boş ver.', en: 'The order never came. Never mind.' } });
      else if (services.tryGet('economy')?.spend(order.price, `buy:${order.item}`) !== false) {
        this.#waiter(SERVED);
        this.#drink(order.item);
      }
    }
    const cup = this.#drinking;
    if (!cup || (cup.wait -= dt) > 0) return;
    cup.wait = SIP_SECONDS;
    cup.sips--;
    const effect = services.tryGet('inventory')?.items.get(cup.item)?.effect;
    this.#player.heal((effect?.health ?? 4) / SIPS);
    this.#player.hunger = Math.max(0, this.#player.hunger + (effect?.hunger ?? 0) / SIPS);
    services.tryGet('audio')?.play('home.drink', { position: this.#player.position, volume: 0.6 });
    if (cup.sips > 0) return;
    this.#drinking = null;
    this.#player.character.hold(null, 'right');
    this.#player.character.play(this.#pose, { fade: 0.5 });
  }

  /** The glass stays on the table. */
  leave(): void {
    this.#off();
    if (this.#drinking) this.#player.character.hold(null, 'right');
  }
}
