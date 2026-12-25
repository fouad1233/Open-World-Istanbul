import type { GameContext, LocalText, ShopType, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/ui.ts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import './shop-panel.css';
import type { Desk, Offer } from '../desks/types.ts';
import { Haggle } from '../haggle.ts';
import { button, el, picture, say } from './dom.ts';
import { HaggleView } from './haggle-view.ts';

const BUY: LocalText = { tr: 'Al', en: 'Buy' };
const POOR: readonly LocalText[] = [{ tr: 'Paran yetmiyor. Veresiye yok.', en: 'Not enough money. No credit.' }, { tr: 'Cebin delik galiba, yetmedi.', en: 'Seems there is a hole in your pocket.' }];
const THANKS: LocalText = { tr: 'Bereketini gör.', en: 'Much obliged.' };

export interface PanelGuest {
  site: ShopSite;
  type: ShopType;
  desk: Desk;
  greeting: LocalText;
  /** Buying means ordering to the table: the waiter brings it. */
  order?(offer: Offer): void;
  enter?(): void;
  bought(offer: Offer, count: number, price: number): void;
  /** Haggling is over for today after a quarrel. */
  sulks: Set<string>;
}

/**
 * The counter: a shelf of goods with price tags, one of them in detail. The game goes on behind it.
 * Keys: arrows choose, Enter buys, 1-9 buy at once, Q and E change the number, X buys and eats, H haggles, F goes inside.
 */
export class ShopPanel {
  readonly #ctx: GameContext;
  readonly #ui: UiService;
  readonly #root = el('section', 'shop ui-panel ui-hit');
  readonly #sign = el('header', 'shop-sign');
  readonly #speech = el('p', 'shop-speech');
  readonly #status = el('p', 'shop-status');
  readonly #money = el('span', 'shop-money ui-number');
  readonly #grid = el('div', 'shop-grid');
  readonly #detail = el('footer', 'shop-detail');
  #guest: PanelGuest | null = null;
  #offers: Offer[] = [];
  #chosen = 0;
  #count = 1;
  #color: string | null = null;
  #haggle: HaggleView | null = null;
  #busy = false;
  #sales = 0;
  #off: Unsubscribe[] = [];

  constructor(ctx: GameContext, ui: UiService) {
    this.#ctx = ctx;
    this.#ui = ui;
    const close = el('button', 'shop-close', el('i', 'ui-icon'));
    close.firstElementChild!.setAttribute('data-icon', 'cross');
    close.addEventListener('click', () => this.close());
    this.#root.append(this.#sign, el('div', 'shop-words', this.#speech, el('div', 'shop-purse', this.#money, close)), this.#status, this.#grid, this.#detail);
    this.#root.addEventListener('ui:cancel', () => (this.#haggle ? this.#endHaggle(null) : this.close()));
    this.#root.addEventListener('keydown', (e) => this.#key(e));
    this.#grid.addEventListener('focusin', (e) => this.#choose(Number((e.target as HTMLElement).closest<HTMLElement>('[data-n]')?.dataset.n ?? this.#chosen)));
    this.#grid.addEventListener('click', (e) => {
      // Enter and the gamepad come without a pointer: buy. A finger or the mouse looks first.
      if ((e.detail === 0 || e.detail === 2) && (e.target as Element).closest('[data-n]')) void this.#buy();
    });
    this.#root.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'mouse' && !this.#haggle) (e.target as Element).closest<HTMLElement>('.shop-item')?.focus({ preventScroll: true });
    });
  }

  get isOpen(): boolean {
    return this.#guest !== null;
  }

  open(guest: PanelGuest): void {
    if (this.isOpen) return;
    const { site, type } = guest, ui = this.#ui, hud = ui.hudVisible;
    this.#guest = guest;
    this.#chosen = 0;
    this.#sales = 0;
    this.#color = null;
    this.#sign.dataset.font = site.sign.font;
    this.#sign.style.setProperty('--sign', site.sign.background);
    this.#sign.style.setProperty('--letters', site.sign.color);
    this.#sign.replaceChildren(el('h1', '', site.name), el('p', '', say(ui, 'span', '', type.name), el('span', '', site.owner)));
    ui.hudVisible = false;
    this.#off = [
      ui.mount('menu', this.#root), ui.openMenu('shop', { pause: false }), () => (ui.hudVisible = hud),
      this.#ctx.events.on('inventory:changed', () => this.#marks()), this.#ctx.events.on('economy:changed', () => this.#purse()), this.#ctx.events.on('player:damaged', () => this.close()),
    ];
    this.#say(guest.greeting);
    this.#purse();
    this.#stock();
    this.#sound('ui.open');
  }

  close(): void {
    const guest = this.#guest;
    if (!guest) return;
    this.#guest = null;
    this.#haggle?.root.remove();
    this.#haggle = null;
    this.#root.removeAttribute('data-haggling');
    guest.desk.close?.();
    for (const off of this.#off.splice(0)) off();
    this.#sound('ui.close');
  }

  #stock(): void {
    const { desk } = this.#guest!, ui = this.#ui;
    this.#offers = desk.offers();
    this.#chosen = Math.min(this.#chosen, Math.max(0, this.#offers.length - 1));
    const status = desk.status?.();
    this.#status.hidden = !status;
    if (status) ui.write(this.#status, status);
    this.#grid.replaceChildren(...this.#offers.map((o, n) => {
      const tag = el('span', 'shop-tag', ...(o.price ? [el('b', 'ui-number', ui.money(o.price).replace('₺', '').trim()), el('i', '', '₺')] : [say(ui, 'b', '', { tr: 'bedava', en: 'free' })]));
      const tile = el('button', 'shop-item', picture('shop-icon', o.svg), say(ui, 'span', 'shop-name', o.name), tag);
      if (n < 9) tile.append(el('kbd', 'ui-key shop-quick', String(n + 1)));
      tile.append(el('b', 'shop-owned ui-number'));
      tile.dataset.n = String(n);
      // Hung up by hand, none of them straight.
      tag.style.setProperty('--lean', `${((n * 37) % 7) - 3}deg`);
      return tile;
    }), ...(this.#offers.length ? [] : [say(ui, 'p', 'shop-empty', { tr: 'Raflar boş, mal yarın gelecek.', en: 'Empty shelves. The delivery comes tomorrow.' })]));
    this.#marks();
    this.#pick();
    this.#focus();
  }

  #marks(): void {
    const money = this.#ctx.services.tryGet('economy')?.money ?? Infinity;
    for (const tile of this.#grid.querySelectorAll<HTMLElement>('[data-n]')) {
      const o = this.#offers[Number(tile.dataset.n)], own = o?.owned?.() ?? 0;
      tile.querySelector('.shop-owned')!.textContent = own ? `×${own}` : '';
      tile.toggleAttribute('data-dear', Boolean(o && o.price > money));
      tile.toggleAttribute('data-blocked', Boolean(o?.blocked?.()));
    }
    const own = this.#detail.querySelector('.shop-have'), o = this.#offers[this.#chosen];
    const n = o?.owned?.() ?? 0;
    if (own) this.#ui.write(own as HTMLElement, n ? { tr: `Sende ${n} tane var`, en: `You have ${n}` } : { tr: '', en: '' });
  }

  #purse(): void {
    const economy = this.#ctx.services.tryGet('economy');
    this.#money.textContent = economy ? this.#ui.money(economy.money) : '';
    this.#marks();
  }

  #choose(n: number): void {
    if (n === this.#chosen || !this.#offers[n]) return;
    this.#chosen = n;
    this.#count = 1;
    this.#pick();
  }

  #pick(): void {
    this.#color = this.#offers[this.#chosen]?.colors?.[0] ?? null;
    for (const tile of this.#grid.children) tile.toggleAttribute('data-chosen', (tile as HTMLElement).dataset.n === String(this.#chosen));
    this.#draw();
    this.#offers[this.#chosen]?.show?.(this.#color);
  }

  #draw(): void {
    const o = this.#offers[this.#chosen], guest = this.#guest, ui = this.#ui;
    this.#detail.hidden = !o;
    if (!o || !guest) return;
    const words = el('div', 'shop-about', say(ui, 'h2', 'ui-name', o.name)), chips = el('div', 'shop-chips');
    if (o.about) words.append(say(ui, 'p', '', o.about));
    for (const t of this.#effects(o)) chips.append(say(ui, 'span', 'shop-chip', t));
    if (o.owned) chips.append(el('span', 'shop-have'));
    words.append(chips);
    if (o.colors?.length) words.append(el('div', 'shop-colors', ...o.colors.map((c) => {
      const dot = el('button', 'shop-color');
      dot.style.setProperty('--c', c);
      dot.setAttribute('aria-pressed', String(c === this.#color));
      dot.addEventListener('click', () => this.#paint(c));
      return dot;
    })));
    const blocked = o.blocked?.() ?? null, total = o.price * this.#count, actions = el('div', 'shop-actions');
    const verb = guest.order ? { tr: 'Masaya iste', en: 'Order to the table' } : (o.verb ?? BUY);
    const main = button(ui, 'shop-main', '↵', { tr: `${verb.tr}${total ? ` · ${ui.money(total)}` : ''}`, en: `${verb.en}${total ? ` · ${ui.money(total)}` : ''}` }, () => void this.#buy());
    main.disabled = Boolean(blocked);
    if (o.many && !guest.order) actions.append(el('div', 'shop-count', this.#step(-1, 'Q', '−'), el('output', 'ui-number', String(this.#count)), this.#step(1, 'E', '+')));
    actions.append(main);
    if (o.edible && !guest.order) actions.append(button(ui, '', 'X', { tr: 'Al ve ye', en: 'Buy and eat' }, () => void this.#buy(true)));
    if (o.haggle && !guest.order && !guest.sulks.has(o.id) && guest.type.haggle !== undefined) actions.append(button(ui, 'shop-deal', 'H', { tr: 'Pazarlık et', en: 'Haggle' }, () => this.#startHaggle()));
    if (guest.enter) actions.append(button(ui, '', 'F', { tr: 'İçeri gir', en: 'Go inside' }, () => this.#goIn()));
    if (blocked) words.append(say(ui, 'p', 'shop-blocked', blocked));
    this.#detail.replaceChildren(picture('shop-portrait', o.svg), words, actions);
    this.#marks();
  }

  #step(by: 1 | -1, key: string, sign: string): HTMLButtonElement {
    const b = el('button', 'shop-step', sign);
    b.title = key;
    b.addEventListener('click', () => this.#number(by));
    return b;
  }

  #effects(o: Offer): LocalText[] {
    const { health = 0, hunger = 0, stamina = 0, armor = 0 } = o.effect ?? {}, signed = (n: number): string => `${n > 0 ? '+' : '−'}${Math.abs(Math.round(n))}`, out: LocalText[] = [];
    if (health) out.push({ tr: `Can ${signed(health)}`, en: `Health ${signed(health)}` });
    if (hunger) out.push({ tr: `Tokluk ${signed(-hunger * 100)}`, en: `Food ${signed(-hunger * 100)}` });
    if (stamina) out.push({ tr: `Enerji ${signed(stamina * 100)}`, en: `Stamina ${signed(stamina * 100)}` });
    if (armor) out.push({ tr: `Zırh ${signed(armor)}`, en: `Armour ${signed(armor)}` });
    return [...out, ...(o.facts ?? [])];
  }

  #number(by: 1 | -1): void {
    if (!this.#offers[this.#chosen]?.many) return;
    this.#count = Math.min(20, Math.max(1, this.#count + by));
    this.#sound('ui.click');
    this.#draw();
  }

  #paint(color: string): void {
    this.#color = color;
    for (const dot of this.#detail.querySelectorAll<HTMLElement>('.shop-color')) dot.setAttribute('aria-pressed', String(dot.style.getPropertyValue('--c') === color));
    this.#offers[this.#chosen]?.show?.(color);
  }

  async #buy(eat = false, price = this.#offers[this.#chosen]?.price ?? 0): Promise<void> {
    const guest = this.#guest, o = this.#offers[this.#chosen], { services } = this.#ctx, economy = services.tryGet('economy');
    if (!guest || !o || this.#busy) return;
    const no = o.blocked?.();
    if (no) return this.#refuse(no);
    if (guest.order) {
      if (economy && economy.money < o.price) return this.#refuse(POOR[0]!);
      this.close();
      return guest.order(o);
    }
    const count = o.many ? this.#count : 1, total = price * count;
    if (economy && total > 0 && !economy.spend(total, o.reason)) return this.#refuse(POOR[this.#sales % POOR.length]!);
    this.#busy = true;
    const done = await Promise.resolve(o.give(count, this.#color)).catch(() => false).finally(() => (this.#busy = false));
    if (!done) {
      if (total > 0) economy?.earn(total, o.reason);
      return this.#refuse({ tr: 'Bir aksilik oldu, paran geri.', en: 'Something went wrong, here is your money back.' });
    }
    this.#sales++;
    guest.bought(o, count, total);
    if (this.#guest !== guest) return;
    const thanks = guest.type.thanks ?? [];
    this.#say(thanks[this.#sales % Math.max(1, thanks.length)] ?? THANKS);
    this.#flash();
    this.#count = 1;
    if (o.leaves) return this.close();
    // What a purchase changes: savings, a full tank, a painted car.
    if (guest.type.trade && guest.type.trade !== 'goods') this.#stock();
    else this.#draw();
    // The answers of the backpack (hands full) are toasts behind the panel, so step away from the counter.
    if (eat && services.tryGet('inventory')?.use(o.id)) this.close();
  }

  #refuse(why: LocalText): void {
    this.#say(why);
    this.#speech.dataset.mood = 'insulted';
    this.#sound('ui.error');
  }

  #flash(): void {
    const tile = this.#grid.children[this.#chosen], icon = tile?.querySelector('.shop-icon');
    icon?.animate?.([{ transform: 'none' }, { transform: 'translateY(-.6em) scale(1.18) rotate(-6deg)', offset: 0.35 }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    this.#sound('ui.pickup');
  }

  #startHaggle(): void {
    const guest = this.#guest, o = this.#offers[this.#chosen];
    if (!guest || !o?.haggle || guest.sulks.has(o.id) || this.#haggle || guest.type.haggle === undefined) return;
    const rng = this.#ctx.rng(`haggle/${guest.site.id}/${o.id}/${this.#ctx.time.frame}`);
    this.#haggle = new HaggleView(this.#ui, guest.site.owner, o, new Haggle(o.price, guest.type.haggle, () => rng.next()), (id) => this.#sound(id), (price) => this.#endHaggle(price));
    this.#root.setAttribute('data-haggling', '');
    this.#root.append(this.#haggle.root);
  }

  #endHaggle(price: number | null): void {
    const o = this.#offers[this.#chosen], lost = this.#haggle?.root.dataset.result === 'lost';
    this.#haggle?.root.remove();
    this.#haggle = null;
    this.#root.removeAttribute('data-haggling');
    if (o && lost) this.#guest?.sulks.add(o.id);
    this.#count = 1;
    this.#draw();
    this.#focus();
    if (price !== null) void this.#buy(false, price);
  }

  #goIn(): void {
    const enter = this.#guest?.enter;
    this.close();
    enter?.();
  }

  #say(text: LocalText): void {
    delete this.#speech.dataset.mood;
    this.#ui.write(this.#speech, text);
  }

  #key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const { code } = e, digit = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
    if (this.#haggle) {
      if (!this.#haggle.key(code)) return;
    } else if (digit) {
      const n = Number(digit) - 1;
      if (e.repeat || !this.#offers[n]) return;
      this.#choose(n);
      this.#focus();
      void this.#buy();
    } else if (code === 'KeyQ' || code === 'KeyE') this.#number(code === 'KeyE' ? 1 : -1);
    else if (code === 'KeyX' && !e.repeat && this.#offers[this.#chosen]?.edible) void this.#buy(true);
    else if (code === 'KeyH' && !e.repeat) this.#startHaggle();
    else if (code === 'KeyF' && !e.repeat && this.#guest?.enter) this.#goIn();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  #focus(): void {
    const tile = this.#grid.children[this.#chosen] as HTMLElement | undefined;
    tile?.focus({ preventScroll: true });
    tile?.scrollIntoView({ block: 'nearest' });
  }

  #sound(id: string): void {
    this.#ctx.services.tryGet('audio')?.play(id);
  }
}
