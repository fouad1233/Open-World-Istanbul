import type { GameContext, GameModule, InventoryService, ItemDef, Unsubscribe } from '@contracts';
import { Bag } from './bag.ts';
import { Flashlight } from './flashlight.ts';
import { IconBook } from './icons.ts';
import { ICONS, ITEMS } from './packs.ts';
import { BackpackPanel } from './panel/backpack-panel.ts';
import { Throwing } from './throwing.ts';
import { Using } from './using.ts';

/** In the pockets of a new player. */
const POCKETS: Readonly<Record<string, number>> = { simit: 1, water: 1 };

class Inventory implements InventoryService {
  readonly #ctx: GameContext;
  readonly #bag: Bag;
  readonly #using: Using;
  readonly #throwing: Throwing;
  readonly #light: Flashlight;
  readonly #icons = new IconBook(ICONS);
  readonly #off: Unsubscribe[] = [];
  #panel: BackpackPanel | null = null;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.#bag = new Bag((item, count) => {
      if (!count && this.equipped === item) this.#using.equip(null);
      ctx.events.emit('inventory:changed', { item, count });
    });
    this.#using = new Using(ctx, this.#bag);
    this.#throwing = new Throwing(ctx, this.#bag);
    this.#light = new Flashlight(ctx);
    for (const item of ITEMS) this.#bag.register(item);
    this.#bag.load(POCKETS);
    this.#off.push(
      ctx.events.on('player:mode', ({ mode }) => mode !== 'foot' && mode !== 'activity' && this.#using.interrupt()),
      ctx.events.on('player:died', () => {
        this.#using.interrupt();
        this.#panel?.close();
      }),
    );
  }

  start(): void {
    const { services } = this.#ctx;
    const ui = services.tryGet('ui');
    if (ui) this.#panel = new BackpackPanel(this.#ctx, ui, this, this.#throwing);
    const off = services.tryGet('save')?.section('inventory', {
      save: () => ({ items: this.#bag.save(), equipped: this.equipped }),
      load: (data) => {
        const saved = data as { items?: unknown; equipped?: unknown } | null;
        this.#using.interrupt();
        this.#bag.load(saved?.items);
        if (typeof saved?.equipped === 'string' && this.count(saved.equipped)) this.#using.equip(saved.equipped);
      },
    });
    if (off) this.#off.push(off);
  }

  get items(): ReadonlyMap<string, ItemDef> {
    return this.#bag.items;
  }
  get equipped(): string | null {
    return this.#using.equipped;
  }
  get busy(): { item: string; progress: number } | null {
    return this.#using.busy;
  }

  registerItem(def: ItemDef): void {
    this.#bag.register(def);
  }
  count(id: string): number {
    return this.#bag.count(id);
  }
  add(id: string, n = 1): void {
    this.#bag.add(id, n);
  }
  remove(id: string, n = 1): boolean {
    return this.#bag.remove(id, n);
  }
  list(): ReadonlyArray<{ item: ItemDef; count: number }> {
    return this.#bag.list();
  }
  use(id: string): boolean {
    return this.#using.use(id);
  }
  drop(id: string, n = 1): boolean {
    return this.#throwing.drop(id, n);
  }
  throwAway(id: string): 'bin' | 'street' | null {
    return this.#throwing.throwAway(id);
  }
  iconSvg(id: string): string {
    return this.#icons.svg(this.items.get(id)?.icon ?? id);
  }
  open(): void {
    this.#panel?.open();
  }

  update(dt: number): void {
    this.#using.update(dt);
    this.#light.switch(this.equipped === 'flashlight');
    this.#light.update();
    const panel = this.#panel;
    if (!panel) return;
    if (this.#ctx.services.tryGet('input')?.pressed('inventory')) {
      if (panel.isOpen) panel.close();
      else if (!this.#ctx.services.tryGet('ui')?.menuOpen) panel.open();
    }
    panel.update();
  }

  dispose(): void {
    this.#panel?.close();
    this.#light.switch(false);
    for (const off of this.#off) off();
  }
}

let inventory: Inventory | null = null;

export default {
  init(ctx) {
    inventory = new Inventory(ctx);
    ctx.services.provide('inventory', inventory);
    ctx.debug.value('inventory', 'things', () => inventory?.list().reduce((n, s) => n + s.count, 0) ?? 0);
    ctx.debug.action('inventory', 'one of everything', () => inventory?.items.forEach((item) => inventory?.add(item.id)));
  },
  start: () => inventory?.start(),
  update: (dt) => inventory?.update(dt),
  dispose() {
    inventory?.dispose();
    inventory = null;
  },
} satisfies GameModule;
