import type { InventoryService, ItemDef, LocalText } from '@contracts';

export type DishLook = 'borek' | 'pasta' | 'aubergine' | 'fish' | 'chicken' | 'cake' | 'buns' | 'pudding' | 'menemen' | 'eggs' | 'patties' | 'dumplings' | 'toast' | 'soup' | 'beans' | 'rice' | 'milk';

/** One pan of food: `id` goes in, `makes` comes out. */
export interface Dish {
  /** Item id of the prepared ingredients. */
  id: string;
  makes: string;
  name: LocalText;
  on: 'oven' | 'stove';
  look: DishLook;
  /** Best temperature, °C, and the seconds it needs there. */
  ideal: number;
  seconds: number;
  /** 0 = only half-way: goes back into the fridge, for the next step. */
  servings: number;
}

export type Dishes = ReadonlyMap<string, Dish>;

/** How the pans of the item packs look, by what comes out. Items unknown here still cook, with the look of the stove or the oven. */
const LOOKS: Readonly<Record<string, readonly [DishLook, ideal: number, servings: number]>> = {
  borek: ['borek', 190, 4], 'baked-macaroni': ['pasta', 200, 4], karniyarik: ['aubergine', 180, 3], 'roast-chicken': ['chicken', 210, 3], cake: ['cake', 170, 6],
  pogaca: ['buns', 185, 6], 'baked-sutlac': ['pudding', 220, 4], menemen: ['menemen', 170, 2], 'sucuk-eggs': ['eggs', 180, 2], kofte: ['patties', 190, 2],
  manti: ['dumplings', 150, 3], toast: ['toast', 175, 1], 'lentil-soup': ['soup', 150, 4], 'white-beans': ['beans', 150, 4], pilaf: ['rice', 145, 4],
  'fried-fish': ['fish', 200, 2], 'karniyarik-raw': ['aubergine', 180, 0], 'rice-pudding-raw': ['milk', 145, 0],
};

/** Everything the item packs say can be cooked (`ItemDef.cooksInto`). */
export function dishesOf(items: ReadonlyMap<string, ItemDef>): Map<string, Dish> {
  const dishes = new Map<string, Dish>();
  for (const { id, cooksInto: c } of items.values()) {
    const result = c && items.get(c.item);
    if (!c || !result) continue;
    const [look, ideal, servings] = LOOKS[c.item] ?? (c.on === 'oven' ? ['cake', 185, 2] : ['menemen', 165, 2]);
    dishes.set(id, { id, makes: c.item, name: result.name, on: c.on, look, ideal, seconds: c.seconds, servings: result.kind === 'ingredient' ? 0 : servings });
  }
  return dishes;
}

export function registerRubbish(inventory: InventoryService): void {
  if (!inventory.items.has('garbage-bag')) {
    inventory.registerItem({ id: 'garbage-bag', name: { tr: 'Çöp poşeti', en: 'Rubbish bag' }, icon: 'plastic-bag', kind: 'trash', price: 0, about: { tr: 'Ağzı bağlı. Konteynere kadar taşı.', en: 'Tied up. Carry it to the container.' } });
  }
}

/** Item id -> count. */
export type Stock = Record<string, number>;

/** From the fridge, otherwise from the bag of the player. */
export function takeOne(id: string, fridge: Stock, bag: { count(id: string): number; remove(id: string, n?: number): unknown }): boolean {
  if (fridge[id]) {
    if (--fridge[id] <= 0) delete fridge[id];
    return true;
  }
  if (!bag.count(id)) return false;
  bag.remove(id, 1);
  return true;
}
