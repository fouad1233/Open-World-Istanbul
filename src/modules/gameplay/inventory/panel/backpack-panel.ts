import type { GameContext, InventoryService, ItemDef, LocalText, UiService, Unsubscribe } from '@contracts';
import type { Throwing } from '../throwing.ts';
import './backpack-panel.css';
import { CATEGORIES, pick, verb, type Category } from './categories.ts';
import { el, picture, say } from './dom.ts';
import { Meters } from './meters.ts';

const ENJOY: LocalText = { tr: 'Afiyet olsun', en: 'Enjoy' };

/**
 * The backpack: tabs, things, and one thing in detail. The game goes on behind it, so eating is seen while the bag is open.
 * Keys: arrows move, Enter uses, Q and E turn the tabs, X lays down, C throws away, I and Escape close.
 */
export class BackpackPanel {
  readonly #ctx: GameContext;
  readonly #ui: UiService;
  readonly #bag: InventoryService;
  readonly #throwing: Throwing;
  readonly #root = el('section', 'bag ui-panel ui-hit');
  readonly #tabs = el('nav', 'bag-tabs');
  readonly #grid = el('div', 'bag-grid');
  readonly #detail = el('footer', 'bag-detail');
  readonly #money = el('span', 'bag-money ui-number');
  readonly #meters: Meters;
  #category: Category = CATEGORIES[0]!;
  #chosen: string | null = null;
  #shown = '';
  #off: Unsubscribe[] = [];

  constructor(ctx: GameContext, ui: UiService, bag: InventoryService, throwing: Throwing) {
    this.#ctx = ctx;
    this.#ui = ui;
    this.#bag = bag;
    this.#throwing = throwing;
    this.#meters = new Meters(this.#ui);
    const close = el('button', 'bag-close', el('i', 'ui-icon'));
    close.firstElementChild!.setAttribute('data-icon', 'cross');
    close.addEventListener('click', () => this.close());
    this.#root.append(el('header', 'bag-head', say(this.#ui, 'h1', 'ui-name', { tr: 'Çanta', en: 'Backpack' }), this.#money, close), this.#meters.root, this.#tabs, this.#grid, this.#detail);
    this.#root.addEventListener('ui:cancel', () => this.close());
    this.#root.addEventListener('keydown', (e) => this.#key(e));
    this.#grid.addEventListener('focusin', (e) => this.#choose((e.target as HTMLElement).closest<HTMLElement>('[data-item]')?.dataset.item ?? null));
    this.#grid.addEventListener('click', (e) => {
      // Enter and the gamepad arrive as clicks without a pointer: they use the thing at once, a finger or a mouse first looks at it.
      if (e.detail === 0 || e.detail === 2) this.#act('use');
    });
    // One highlight only: the mouse moves the same focus as the keys.
    this.#root.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'mouse') (e.target as Element).closest<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true });
    });
  }

  get isOpen(): boolean {
    return this.#off.length > 0;
  }

  open(): void {
    if (this.isOpen) return;
    const ui = this.#ui, hud = ui.hudVisible;
    ui.hudVisible = false;
    this.#off = [
      ui.mount('menu', this.#root), ui.openMenu('inventory', { pause: false }), () => (ui.hudVisible = hud),
      this.#ctx.events.on('inventory:changed', () => this.#draw()), this.#ctx.events.on('inventory:equipped', () => this.#draw()),
      this.#ctx.events.on('economy:changed', () => this.#showMoney()), this.#ctx.events.on('settings:changed', () => this.#showMoney()),
    ];
    this.#showMoney();
    this.#draw();
    this.#focus();
    this.#sound('ui.open');
  }

  close(): void {
    if (!this.isOpen) return;
    const off = this.#off;
    this.#off = [];
    for (const f of off) f();
    this.#sound('ui.close');
  }

  /** Bars and progress change without an event. */
  update(): void {
    if (!this.isOpen) return;
    const item = this.#item;
    this.#meters.show(this.#ctx.services.tryGet('player'), item);
    const busy = this.#bag.busy;
    this.#root.toggleAttribute('data-busy', Boolean(busy));
    if (busy) this.#root.style.setProperty('--progress', busy.progress.toFixed(3));
    // A bin comes into reach, a meal begins or ends: the buttons say something else.
    if (this.#signature() !== this.#shown) this.#drawDetail();
  }

  get #item(): ItemDef | null {
    return (this.#chosen && this.#bag.count(this.#chosen) && this.#bag.items.get(this.#chosen)) || null;
  }

  #showMoney(): void {
    const economy = this.#ctx.services.tryGet('economy');
    this.#money.textContent = economy ? this.#ui.money(economy.money) : '';
  }

  #draw(): void {
    if (!this.isOpen && !this.#root.isConnected) return;
    const stacks = this.#bag.list();
    this.#tabs.replaceChildren(...CATEGORIES.map((c) => {
      const n = pick(stacks, c).reduce((sum, s) => sum + s.count, 0);
      const tab = el('button', 'bag-tab', say(this.#ui, 'span', '', c.name), el('small', 'ui-number', c.kinds && n ? String(n) : ''));
      tab.setAttribute('aria-current', String(c === this.#category));
      tab.addEventListener('click', () => this.#turn(c, false));
      return tab;
    }));
    const had = (document.activeElement as HTMLElement | null)?.dataset.item;
    const here = pick(stacks, this.#category);
    if (!here.some((s) => s.item.id === this.#chosen)) {
      // Take the neighbour of what has just been eaten up.
      const tiles = [...this.#grid.querySelectorAll<HTMLElement>('[data-item]')].map((t) => t.dataset.item);
      const at = tiles.indexOf(this.#chosen ?? '');
      this.#chosen = here[Math.min(Math.max(at, 0), here.length - 1)]?.item.id ?? null;
    }
    const scroll = this.#grid.scrollTop;
    this.#grid.replaceChildren(...(here.length ? here.map((s) => this.#tile(s.item, s.count)) : [say(this.#ui, 'p', 'bag-empty', this.#category.empty)]));
    this.#grid.scrollTop = scroll;
    this.#drawDetail();
    if (had !== undefined || !this.#root.contains(document.activeElement)) this.#focus();
  }

  #tile(item: ItemDef, count: number): HTMLElement {
    const tile = el('button', 'bag-item', picture('bag-icon', this.#bag.iconSvg?.(item.id) ?? ''), say(this.#ui, 'span', 'bag-name', item.name));
    if (count > 1) tile.append(el('b', 'bag-count ui-number', `×${count}`));
    tile.dataset.item = item.id;
    tile.toggleAttribute('data-equipped', this.#bag.equipped === item.id);
    if (item.id === this.#chosen) tile.setAttribute('aria-current', 'true');
    return tile;
  }

  #choose(id: string | null): void {
    if (!id || id === this.#chosen) return;
    this.#grid.querySelector('[aria-current]')?.removeAttribute('aria-current');
    this.#grid.querySelector(`[data-item="${id}"]`)?.setAttribute('aria-current', 'true');
    this.#chosen = id;
    this.#drawDetail();
  }

  #signature(): string {
    const item = this.#item;
    return `${item?.id}|${this.#bag.busy?.item}|${this.#bag.equipped}|${item?.kind === 'trash' && this.#throwing.binNear}`;
  }

  #drawDetail(): void {
    this.#shown = this.#signature();
    const item = this.#item, ui = this.#ui;
    this.#detail.hidden = !item;
    if (!item) return;
    const words = el('div', 'bag-words', say(ui, 'h2', 'ui-name', item.name));
    if (item.about) words.append(say(ui, 'p', 'bag-about', item.about));
    const dish = item.cooksInto && this.#bag.items.get(item.cooksInto.item);
    if (item.cooksInto && dish) {
      const oven = item.cooksInto.on === 'oven';
      words.append(el('p', 'bag-dish', picture('bag-dish-icon', this.#bag.iconSvg?.(dish.id) ?? ''), say(ui, 'span', '', {
        tr: `${oven ? 'Fırında' : 'Ocakta'} pişince: ${dish.name.tr}`, en: `${oven ? 'In the oven' : 'On the stove'} it becomes: ${dish.name.en}`,
      })));
    }
    const main = verb(item, this.#bag.equipped === item.id, item.kind === 'trash' && this.#throwing.binNear);
    const actions = el('div', 'bag-actions');
    if (main) {
      const eating = this.#bag.busy?.item === item.id;
      const button = this.#button('use', '↵', eating ? ENJOY : main);
      button.classList.add('bag-main');
      button.toggleAttribute('data-eating', eating);
      button.disabled = Boolean(this.#bag.busy);
      actions.append(button);
    }
    const drop = this.#button('drop', 'X', { tr: 'Yere bırak', en: 'Put down' });
    drop.disabled = !this.#ctx.services.tryGet('worldItems');
    actions.append(drop);
    if (item.kind !== 'trash') actions.append(this.#button('throw', 'C', { tr: 'Çöpe at', en: 'Throw away' }));
    const old = this.#detail.querySelector<HTMLElement>(':focus')?.dataset.act;
    this.#detail.replaceChildren(picture('bag-portrait', this.#bag.iconSvg?.(item.id) ?? ''), words, actions);
    if (old) (this.#detail.querySelector<HTMLElement>(`[data-act="${old}"]:not(:disabled)`) ?? this.#tileOf(item.id))?.focus({ preventScroll: true });
  }

  #button(act: 'use' | 'drop' | 'throw', key: string, text: { tr: string; en: string }): HTMLButtonElement {
    const button = el('button', 'ui-button', el('kbd', 'ui-key', key), say(this.#ui, 'span', '', text));
    button.dataset.act = act;
    button.addEventListener('click', () => this.#act(act));
    return button;
  }

  #act(act: 'use' | 'drop' | 'throw'): void {
    const item = this.#item;
    if (!item || (this.#bag.busy && act === 'use')) return;
    if (act === 'drop') this.#bag.drop?.(item.id);
    else if (act === 'throw' || item.kind === 'trash') this.#bag.throwAway?.(item.id);
    // The answers of `use` (hands busy, nobody near) are toasts of the HUD, which is hidden behind the bag.
    else if (verb(item, false, false) && !this.#bag.use(item.id)) this.close();
  }

  #turn(category: Category, focus: boolean): void {
    this.#category = category;
    this.#grid.scrollTop = 0;
    this.#draw();
    if (focus) this.#focus();
    else this.#tabs.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true });
    this.#sound('ui.click');
  }

  #key(e: KeyboardEvent): void {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.code === 'KeyE' ? 1 : e.code === 'KeyQ' ? -1 : 0;
    if (step) this.#turn(CATEGORIES[(CATEGORIES.indexOf(this.#category) + step + CATEGORIES.length) % CATEGORIES.length]!, true);
    else if (e.code === 'KeyX' && !e.repeat) this.#act('drop');
    else if ((e.code === 'KeyC' || e.code === 'Delete') && !e.repeat) this.#act('throw');
    else return;
    e.preventDefault();
  }

  #tileOf(id: string | null): HTMLElement | null {
    return id ? this.#grid.querySelector<HTMLElement>(`[data-item="${id}"]`) : null;
  }

  #focus(): void {
    const target = this.#tileOf(this.#chosen) ?? this.#tabs.querySelector<HTMLElement>('[aria-current="true"]');
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest' });
  }

  #sound(id: string): void {
    this.#ctx.services.tryGet('audio')?.play(id);
  }
}
