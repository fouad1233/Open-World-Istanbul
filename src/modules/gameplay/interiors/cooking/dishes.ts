import type { InventoryService, ItemDef, LocalText } from '@contracts';

export type DishLook = 'borek' | 'pasta' | 'aubergine' | 'fish' | 'kebab' | 'cookies' | 'menemen' | 'soup' | 'rice' | 'eggs';

export interface Dish {
  /** Also the id of the finished item in the inventory. */
  id: string;
  name: LocalText;
  on: 'oven' | 'stove';
  look: DishLook;
  /** Best temperature, °C, and the seconds it needs there. */
  ideal: number;
  seconds: number;
  needs: Readonly<Record<string, number>>;
  servings: number;
  /** One serving, perfectly cooked: share of the hunger it stills, and health points. */
  fills: number;
  heals: number;
}

export const DISHES: readonly Dish[] = [
  { id: 'su-boregi', name: { tr: 'Su böreği', en: 'Water börek' }, on: 'oven', look: 'borek', ideal: 190, seconds: 42, needs: { yufka: 2, 'white-cheese': 1, egg: 2, milk: 1 }, servings: 4, fills: 0.45, heals: 14 },
  { id: 'firin-makarna', name: { tr: 'Fırın makarna', en: 'Baked pasta' }, on: 'oven', look: 'pasta', ideal: 200, seconds: 34, needs: { pasta: 1, milk: 1, 'white-cheese': 1, egg: 1 }, servings: 4, fills: 0.5, heals: 12 },
  { id: 'karniyarik', name: { tr: 'Karnıyarık', en: 'Stuffed aubergines' }, on: 'oven', look: 'aubergine', ideal: 180, seconds: 48, needs: { aubergine: 3, mince: 1, tomato: 1, onion: 1 }, servings: 3, fills: 0.6, heals: 20 },
  { id: 'firin-levrek', name: { tr: 'Fırında levrek', en: 'Oven-baked sea bass' }, on: 'oven', look: 'fish', ideal: 210, seconds: 30, needs: { 'sea-bass': 2, lemon: 1, onion: 1 }, servings: 2, fills: 0.6, heals: 26 },
  { id: 'tepsi-kebabi', name: { tr: 'Tepsi kebabı', en: 'Tray kebab' }, on: 'oven', look: 'kebab', ideal: 220, seconds: 36, needs: { mince: 2, potato: 2, tomato: 2, pepper: 1 }, servings: 4, fills: 0.7, heals: 18 },
  { id: 'un-kurabiyesi', name: { tr: 'Un kurabiyesi', en: 'Shortbread cookies' }, on: 'oven', look: 'cookies', ideal: 165, seconds: 24, needs: { flour: 1, butter: 1 }, servings: 6, fills: 0.15, heals: 4 },
  { id: 'menemen', name: { tr: 'Menemen', en: 'Menemen' }, on: 'stove', look: 'menemen', ideal: 170, seconds: 18, needs: { tomato: 2, pepper: 2, egg: 2 }, servings: 2, fills: 0.4, heals: 12 },
  { id: 'mercimek-corbasi', name: { tr: 'Mercimek çorbası', en: 'Lentil soup' }, on: 'stove', look: 'soup', ideal: 150, seconds: 32, needs: { lentils: 1, onion: 1, butter: 1 }, servings: 4, fills: 0.35, heals: 16 },
  { id: 'tereyagli-pilav', name: { tr: 'Tereyağlı pilav', en: 'Buttered rice' }, on: 'stove', look: 'rice', ideal: 145, seconds: 28, needs: { rice: 1, butter: 1 }, servings: 4, fills: 0.35, heals: 6 },
  { id: 'sucuklu-yumurta', name: { tr: 'Sucuklu yumurta', en: 'Eggs with sucuk' }, on: 'stove', look: 'eggs', ideal: 180, seconds: 14, needs: { sucuk: 1, egg: 2 }, servings: 2, fills: 0.45, heals: 10 },
];

const BY_ID = new Map(DISHES.map((d) => [d.id, d]));
export const dishOf = (id: string | null): Dish | null => (id ? (BY_ID.get(id) ?? null) : null);

const INGREDIENTS: ReadonlyArray<[id: string, tr: string, en: string, price: number]> = [
  ['yufka', 'Yufka', 'Yufka pastry', 60], ['white-cheese', 'Beyaz peynir', 'White cheese', 140], ['egg', 'Yumurta', 'Egg', 8], ['milk', 'Süt', 'Milk', 45],
  ['pasta', 'Makarna', 'Pasta', 30], ['aubergine', 'Patlıcan', 'Aubergine', 20], ['mince', 'Kıyma', 'Minced meat', 260], ['tomato', 'Domates', 'Tomato', 12],
  ['onion', 'Soğan', 'Onion', 6], ['potato', 'Patates', 'Potato', 7], ['pepper', 'Sivri biber', 'Green pepper', 8], ['sea-bass', 'Levrek', 'Sea bass', 180],
  ['lemon', 'Limon', 'Lemon', 6], ['flour', 'Un', 'Flour', 40], ['butter', 'Tereyağı', 'Butter', 110], ['lentils', 'Kırmızı mercimek', 'Red lentils', 55],
  ['rice', 'Pirinç', 'Rice', 60], ['sucuk', 'Sucuk', 'Sucuk sausage', 170],
];

/** Adds what no content pack has brought yet, so that the kitchen works without shops. */
export function registerFood(inventory: InventoryService): void {
  const add = (def: ItemDef): void => {
    if (!inventory.items.has(def.id)) inventory.registerItem(def);
  };
  for (const [id, tr, en, price] of INGREDIENTS) add({ id, name: { tr, en }, icon: 'food', kind: 'ingredient', price });
  for (const d of DISHES) add({ id: d.id, name: d.name, icon: 'food', kind: 'food', price: 0, effect: { hunger: d.fills, health: d.heals } });
  add({ id: 'garbage-bag', name: { tr: 'Çöp poşeti', en: 'Rubbish bag' }, icon: 'food', kind: 'trash', price: 0 });
}

export type Stock = Record<string, number>;

/** What is missing for a dish, from several places together. */
export function missing(dish: Dish, ...from: ReadonlyArray<(id: string) => number>): Array<[id: string, count: number]> {
  return Object.entries(dish.needs).flatMap(([id, n]) => {
    const lack = n - from.reduce((sum, count) => sum + count(id), 0);
    return lack > 0 ? [[id, lack] as [string, number]] : [];
  });
}

/** Takes the ingredients: the fridge first, the rest from the bag of the player. False and no change when something is missing. */
export function takeIngredients(dish: Dish, fridge: Stock, bag: { count(id: string): number; remove(id: string, n?: number): unknown }): boolean {
  if (missing(dish, (id) => fridge[id] ?? 0, (id) => bag.count(id)).length) return false;
  for (const [id, n] of Object.entries(dish.needs)) {
    const cold = Math.min(n, fridge[id] ?? 0);
    if (cold) fridge[id] = fridge[id]! - cold;
    if (!fridge[id]) delete fridge[id];
    if (n > cold) bag.remove(id, n - cold);
  }
  return true;
}
