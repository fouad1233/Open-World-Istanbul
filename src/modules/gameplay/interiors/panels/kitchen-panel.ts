import type { LocalText } from '@contracts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/inventory.ts';
import type { Dish } from '../cooking/dishes.ts';
import { BURNT, secondsLeft, stage, type Hob, type Stage } from '../cooking/heat.ts';
import type { Kitchen } from '../devices/kitchen.ts';
import { button, el, say, SidePanel, slider } from './dom.ts';

const STAGES: Record<Stage, LocalText> = {
  empty: { tr: 'Boş', en: 'Empty' }, raw: { tr: 'Çiğ', en: 'Raw' }, cooking: { tr: 'Pişiyor', en: 'Cooking' },
  ready: { tr: 'Tam kıvamında, al!', en: 'Just right, take it out!' }, over: { tr: 'Fazla pişiyor', en: 'Getting too dark' }, burnt: { tr: 'Yandı', en: 'Burnt' },
};
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.ceil(s % 60) % 60).padStart(2, '0')}`;
const degrees = (v: number): string => `${Math.round(v)} °C`;

/** The bakkal round the corner brings one more for a little extra. */
const DELIVERY = 1.15;

/** Oven, pan and fridge on one card. */
export class KitchenPanel {
  readonly #kitchen: Kitchen;
  readonly #side: SidePanel;
  #mode: 'oven' | 'stove' | 'fridge' = 'fridge';
  #live: { hob: Hob; dish: Dish; stage: HTMLElement; mark: HTMLElement; left: HTMLElement; temp: HTMLElement; last: string } | null = null;

  constructor(kitchen: Kitchen) {
    this.#kitchen = kitchen;
    this.#side = new SidePanel(kitchen.room.ctx, 'kitchen');
  }

  get isOpen(): boolean {
    return this.#side.isOpen;
  }

  openHob(on: 'oven' | 'stove', closed?: () => void): boolean {
    this.#mode = on;
    if (!this.#side.open(on === 'oven' ? { tr: 'Fırın', en: 'Oven' } : { tr: 'Ocak', en: 'Stove' }, closed)) return false;
    this.#draw();
    return true;
  }

  openFridge(closed?: () => void): boolean {
    this.#mode = 'fridge';
    if (!this.#side.open({ tr: 'Buzdolabı', en: 'Fridge' }, closed)) return false;
    this.#draw();
    return true;
  }

  close(): void {
    this.#side.close();
  }

  dispose(): void {
    this.#side.close();
  }

  /** Values that move by themselves. */
  update(): void {
    const l = this.#live, { ui } = this.#side;
    if (!l || !ui || !this.isOpen) return;
    const { hob } = l, now = stage(hob);
    l.mark.style.left = `${Math.min(100, (Math.max(hob.done, hob.crust) / (BURNT + 0.2)) * 100).toFixed(1)}%`;
    l.temp.textContent = degrees(hob.temp);
    const left = secondsLeft(hob, l.dish), text = !hob.on ? '–' : left ? clock(left) : '0:00';
    if (l.left.textContent !== text) l.left.textContent = text;
    if (now !== l.last) {
      l.last = now;
      ui.write(l.stage, STAGES[now]);
      l.stage.dataset.stage = now;
    }
  }

  #draw(): void {
    this.#live = null;
    if (this.#mode === 'fridge') return this.#fridge();
    const { home } = this.#kitchen.room, hob = this.#mode === 'oven' ? home.oven : home.pan, dish = this.#kitchen.dishIn(hob);
    if (dish) this.#watch(hob, dish);
    else this.#choose(hob, this.#mode);
  }

  #tile(id: string, name: LocalText, note: string | LocalText, press: () => void, disabled = false): HTMLButtonElement {
    const ui = this.#side.ui!, icon = el('span', 'home-icon');
    // The markup comes from the icon renderer of the game only.
    icon.innerHTML = this.#kitchen.room.ctx.services.tryGet('inventory')?.iconSvg?.(id) ?? '';
    const tile = el('button', 'home-tile', icon, say(ui, 'b', '', name), typeof note === 'string' ? el('small', 'ui-number', note) : say(ui, 'small', '', note));
    tile.dataset.key = id;
    tile.disabled = disabled;
    tile.addEventListener('click', press);
    return tile;
  }

  #choose(hob: Hob, on: 'oven' | 'stove'): void {
    const ui = this.#side.ui!, k = this.#kitchen, all = [...k.dishes.values()].filter((d) => d.on === on).sort((a, b) => Number(k.stock(b.id) > 0) - Number(k.stock(a.id) > 0));
    const tiles = all.map((d) => {
      const n = k.stock(d.id), name = d.servings ? d.name : k.room.ctx.services.tryGet('inventory')?.items.get(d.makes)?.name ?? d.name;
      return this.#tile(n ? d.makes : d.id, name, n ? { tr: `${n} tepsilik malzeme`, en: `ingredients for ${n}` } : { tr: 'Malzemesi yok', en: 'no ingredients' }, () => {
        if (!k.fill(hob, d)) return;
        // Starts at a sensible setting; everything can be turned afterwards.
        Object.assign(hob, { on: true, set: d.ideal, timer: 0 });
        this.#play('home.switch');
        this.#draw();
      }, !n);
    });
    this.#side.show(say(ui, 'p', 'home-lead', tiles.length ? { tr: 'Bugün ne pişiriyoruz?', en: 'What are we cooking today?' } : { tr: 'Tarif bulunamadı.', en: 'No recipes found.' }), el('div', 'home-grid', ...tiles));
  }

  #watch(hob: Hob, dish: Dish): void {
    const ui = this.#side.ui!, k = this.#kitchen;
    const mark = el('i'), state = el('p', 'home-stage'), left = el('b', 'ui-number'), temp = el('b', 'ui-number');
    const power = button(ui, 'home-power', hob.on ? { tr: 'Kapat', en: 'Switch off' } : { tr: 'Yak', en: 'Switch on' }, () => {
      hob.on = !hob.on;
      this.#play('home.switch');
      this.#draw();
    });
    power.dataset.key = 'power';
    const take = button(ui, 'home-main', { tr: 'Çıkar', en: 'Take it out' }, () => {
      k.takeOut(hob);
      hob.on = false;
      this.#side.close();
    });
    take.dataset.key = 'take';
    const parts = [
      say(ui, 'h2', '', dish.name), state, el('div', 'home-scale', mark),
      el('dl', 'home-facts', say(ui, 'dt', '', { tr: 'Şu an', en: 'Now' }), el('dd', '', temp), say(ui, 'dt', '', { tr: 'Pişmesine', en: 'Ready in' }), el('dd', '', left)),
      slider(ui, { tr: 'Sıcaklık', en: 'Heat' }, { min: 100, max: 280, step: 5, value: hob.set }, degrees, (v) => (hob.set = v)),
    ];
    if (this.#mode === 'oven') parts.push(slider(ui, { tr: 'Zil', en: 'Timer' }, { min: 0, max: 90, step: 5, value: Math.ceil(hob.timer / 5) * 5 }, (v) => (v ? clock(v) : '–'), (v) => (hob.timer = v)));
    this.#side.show(...parts, el('div', 'home-actions', take, power));
    this.#live = { hob, dish, stage: state, mark, left, temp, last: '' };
    this.update();
  }

  #fridge(): void {
    const ui = this.#side.ui!, k = this.#kitchen, { ctx, home } = k.room, bag = ctx.services.tryGet('inventory'), economy = ctx.services.tryGet('economy');
    const name = (id: string): LocalText => bag?.items.get(id)?.name ?? { tr: id, en: id };
    const move = (from: () => void): (() => void) => () => {
      from();
      this.#draw();
    };
    const cold = Object.entries(home.fridge).filter(([, n]) => n > 0);
    const inside = cold.map(([id, n]) => this.#tile(id, name(id), `×${n}`, move(() => {
      if (n > 1) home.fridge[id] = n - 1;
      else delete home.fridge[id];
      bag?.add(id);
    })));
    const carried = (bag?.list() ?? []).filter((s) => s.item.kind === 'food' || s.item.kind === 'drink' || s.item.kind === 'ingredient');
    const mine = carried.map(({ item, count }) => this.#tile(item.id, item.name, `×${count}`, move(() => {
      if (bag?.remove(item.id, 1)) home.fridge[item.id] = (home.fridge[item.id] ?? 0) + 1;
    })));
    // Raw things only: half-way steps are made at home.
    const made = new Set([...k.dishes.values()].map((d) => d.makes)), shop = economy ? [...k.dishes.keys()].filter((id) => !home.fridge[id] && !made.has(id)) : [];
    const order = shop.map((id) => {
      const price = Math.round(((bag?.items.get(id)?.price ?? 100) * DELIVERY) / 5) * 5;
      return this.#tile(id, name(id), ui.money(price), move(() => {
        if (!economy!.spend(price, `buy:${id}`)) return void k.room.toast('Paran yetmiyor', 'Not enough money', 'money');
        home.fridge[id] = 1;
      }), economy!.money < price);
    });
    const group = (title: LocalText, tiles: HTMLElement[], empty: LocalText): HTMLElement[] => [say(ui, 'h2', '', title), tiles.length ? el('div', 'home-grid', ...tiles) : say(ui, 'p', 'home-lead', empty)];
    this.#side.show(
      ...group({ tr: 'Dolapta', en: 'In the fridge' }, inside, { tr: 'Bir limon bile kalmamış.', en: 'Not even a lemon left.' }),
      ...group({ tr: 'Çantanda', en: 'In your bag' }, mine, { tr: 'Çantanda yiyecek yok.', en: 'No food in your bag.' }),
      ...(order.length ? group({ tr: 'Bakkaldan sepetle gelsin', en: 'Have the bakkal send it up' }, order, { tr: '', en: '' }) : []),
    );
  }

  #play(id: string): void {
    this.#kitchen.room.ctx.services.tryGet('audio')?.play(id, { bus: 'ui', volume: 0.6 });
  }
}
