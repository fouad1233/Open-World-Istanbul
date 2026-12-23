import type { Vec3 } from '@contracts';
import '@contracts/ext/interiors.ts';
import '@contracts/ext/inventory.ts';
import { dishesOf, registerRubbish, takeOne, type Dish, type Dishes } from '../cooking/dishes.ts';
import { quality, stage, type Hob } from '../cooking/heat.ts';
import { addRubbish, forgetUnknown, type Served } from '../cooking/home-state.ts';
import { KitchenPanel } from '../panels/kitchen-panel.ts';
import type { Room } from '../room/room.ts';
import { DishProp } from './dish-prop.ts';

/** What cooker, fridge and table of one room share: the recipes, the panel, and the pan in the hands of the player. */
export class Kitchen {
  readonly room: Room;
  readonly dishes: Dishes;
  readonly panel: KitchenPanel;
  /** Pan in the hands, on its way to the table. */
  carried: Served | null = null;
  /** Middle of the table top, room metres; null = this room has no table. */
  table: Vec3 | null = null;
  readonly #hands = new DishProp();

  constructor(room: Room) {
    this.room = room;
    const inventory = room.ctx.services.tryGet('inventory');
    if (inventory) registerRubbish(inventory);
    this.dishes = dishesOf(inventory?.items ?? new Map());
    if (inventory) forgetUnknown(room.home, this.dishes);
    this.panel = new KitchenPanel(this);
    room.root.add(this.#hands.root);
  }

  dishIn(hob: Hob): Dish | null {
    return this.dishes.get(hob.dish ?? '') ?? null;
  }

  /** How many pans of this could be put on the fire. */
  stock(id: string): number {
    return (this.room.home.fridge[id] ?? 0) + (this.room.ctx.services.tryGet('inventory')?.count(id) ?? 0);
  }

  /** Takes the ingredients and puts them into the cold or hot hob. */
  fill(hob: Hob, dish: Dish): boolean {
    const { home, ctx } = this.room, bag = ctx.services.tryGet('inventory');
    if (hob.dish || !takeOne(dish.id, home.fridge, bag ?? { count: () => 0, remove: () => false })) return false;
    Object.assign(hob, { dish: dish.id, done: 0, crust: 0 });
    this.rubbish(0.09);
    return true;
  }

  rubbish(amount: number): void {
    if (addRubbish(this.room.home, amount)) this.room.toast('Çöp doldu, aşağı indirmek lazım', 'The bin is full, somebody has to take it down');
  }

  /** The pan leaves the fire. Half-way steps go back to the ingredients, everything else into the hands. */
  takeOut(hob: Hob): void {
    const dish = this.dishIn(hob), { ctx, home } = this.room;
    if (!dish || this.carried) return;
    const q = quality(hob), at = stage(hob);
    Object.assign(hob, { dish: null, done: 0, crust: 0, timer: 0 });
    ctx.events.emit('home:cooked', { dish: dish.makes, quality: q });
    ctx.services.tryGet('save')?.statistics?.add('cooked');
    if (at === 'burnt') {
      home.dirtyPlates++;
      this.rubbish(0.2);
      this.room.toast('Kömür olmuş… Doğru çöpe.', 'Burnt to a cinder. Straight into the bin.');
    } else if (!dish.servings) {
      if (at === 'raw' || at === 'cooking') home.fridge[dish.id] = (home.fridge[dish.id] ?? 0) + 1;
      else {
        home.fridge[dish.makes] = (home.fridge[dish.makes] ?? 0) + 1;
        this.room.toast('Bu tamam. Sıra fırında.', 'That part is done. Now the oven.');
      }
    } else {
      this.carried = { dish: dish.id, quality: q, servings: dish.servings };
      if (!this.table) this.pack();
    }
  }

  serve(): void {
    const { home, ctx } = this.room;
    if (!this.carried) return;
    if (home.served) home.dirtyPlates++;
    home.served = this.carried;
    this.carried = null;
    const dish = this.dishes.get(home.served.dish), q = home.served.quality;
    if (dish) ctx.events.emit('ui:toast', { text: q > 0.88 ? { tr: `${dish.name.tr}: eline sağlık!`, en: `${dish.name.en}: perfect!` } : q > 0.6 ? { tr: `${dish.name.tr}: fena değil`, en: `${dish.name.en}: not bad` } : { tr: `${dish.name.tr}: idare eder`, en: `${dish.name.en}: it will do` } });
  }

  /** Portions into boxes and into the bag of the player. */
  pack(): void {
    const c = this.carried, dish = c && this.dishes.get(c.dish);
    this.carried = null;
    if (!c || !dish) return;
    this.room.ctx.services.tryGet('inventory')?.add(dish.makes, c.servings);
    this.room.home.dirtyPlates++;
    this.room.toast(`${dish.name.tr}: ${c.servings} porsiyon çantada`, `${dish.name.en}: ${c.servings} portions packed`);
  }

  update(): void {
    const c = this.carried, player = this.room.ctx.services.tryGet('player');
    this.#hands.show(c ? (this.dishes.get(c.dish) ?? null) : null, c && c.quality < 0.5 ? 'over' : 'ready');
    if (!c || !player) return;
    const { x, y, z } = player.position, local = this.room.frame.toLocal([x, y, z]), turn = player.yaw - this.room.frame.yaw;
    this.#hands.root.position.set(local[0] - Math.sin(turn) * 0.42, local[1] + 1.02, local[2] - Math.cos(turn) * 0.42);
    this.#hands.root.rotation.y = turn;
  }

  dispose(): void {
    // Whoever leaves with a hot pan puts it down first.
    if (this.carried) this.serve();
    this.panel.dispose();
    this.#hands.dispose();
  }
}
