import type { GameContext, ShopType } from '@contracts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/inventory.ts';
import type { Icons } from '../panel/icons.ts';
import type { Desk, Offer } from './types.ts';

/** Shelves: everything goes into the backpack. */
export class GoodsDesk implements Desk {
  readonly #ctx: GameContext;
  readonly #type: ShopType;
  readonly #icons: Icons;

  constructor(ctx: GameContext, type: ShopType, icons: Icons) {
    this.#ctx = ctx;
    this.#type = type;
    this.#icons = icons;
  }

  offers(): Offer[] {
    const inventory = this.#ctx.services.tryGet('inventory');
    if (!inventory) return [];
    const goods = this.#type.stock.flatMap(({ item, price }): Offer[] => {
      const def = inventory.items.get(item);
      if (!def) return [];
      return [{
        id: item, name: def.name, about: def.about, svg: this.#icons.item(item), price, reason: `buy:${item}`, effect: def.effect, many: def.kind !== 'tool',
        edible: def.kind === 'food' || def.kind === 'drink', haggle: this.#type.haggle !== undefined && price >= 80,
        owned: () => inventory.count(item),
        give(count) {
          inventory.add(item, count);
          return true;
        },
      }];
    });
    return this.#type.blip === 'weapon' ? [...goods, ...this.#guns()] : goods;
  }

  /** The combat module knows the guns; only hunting and self-defence is legal over a counter. */
  #guns(): Offer[] {
    const combat = this.#ctx.services.tryGet('combat');
    return [...(combat?.weapons.values() ?? [])].filter((w) => w.price > 0 && w.kind !== 'launcher' && w.kind !== 'thrown' && w.kind !== 'smg').map((w): Offer => ({
      id: `gun.${w.id}`, name: w.name, svg: this.#icons.draw(w.kind === 'melee' ? 'bat' : w.kind === 'pistol' ? 'pistol' : 'rifle'), price: w.price, reason: `weapon:${w.id}`,
      facts: w.magazine ? [{ tr: `Hasar ${w.damage}`, en: `Damage ${w.damage}` }, { tr: `${w.magazine} fişek`, en: `${w.magazine} rounds` }] : [{ tr: `Hasar ${w.damage}`, en: `Damage ${w.damage}` }],
      give() {
        combat!.give(w.id, w.magazine * 3);
        return true;
      },
    }));
  }
}
