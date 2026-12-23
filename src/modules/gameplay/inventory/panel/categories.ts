import type { ItemDef, LocalText } from '@contracts';

export interface Category {
  id: string;
  name: LocalText;
  /** Absent = everything. */
  kinds?: ReadonlySet<ItemDef['kind']>;
  empty: LocalText;
}

const of = (...kinds: Array<ItemDef['kind']>): ReadonlySet<ItemDef['kind']> => new Set(kinds);

export const CATEGORIES: readonly Category[] = [
  { id: 'all', name: { tr: 'Hepsi', en: 'All' }, empty: { tr: 'Çantan bomboş. İlk simitçide durma vakti.', en: 'Your bag is empty. Time to find a simit seller.' } },
  { id: 'food', name: { tr: 'Yiyecek', en: 'Food' }, kinds: of('food', 'drink'), empty: { tr: 'Yiyecek bir şey kalmamış.', en: 'Nothing left to eat.' } },
  { id: 'kitchen', name: { tr: 'Malzeme', en: 'Ingredients' }, kinds: of('ingredient'), empty: { tr: 'Mutfak için bakkala uğra.', en: 'Stop at a grocer for the kitchen.' } },
  { id: 'tools', name: { tr: 'Eşya', en: 'Things' }, kinds: of('tool', 'weapon', 'key', 'gift'), empty: { tr: 'Ne alet var ne hediye.', en: 'No tools, no presents.' } },
  { id: 'trash', name: { tr: 'Çöp', en: 'Litter' }, kinds: of('trash'), empty: { tr: 'Tertemizsin. Aferin.', en: 'Spotless. Well done.' } },
];

/** Useful things first, litter last, otherwise in the order in which they came. */
const RANK: Readonly<Record<ItemDef['kind'], number>> = { food: 0, drink: 0, ingredient: 1, tool: 2, weapon: 2, key: 2, gift: 3, trash: 4 };

export function pick<T extends { item: ItemDef }>(stacks: readonly T[], category: Category): T[] {
  return stacks.filter((s) => !category.kinds || category.kinds.has(s.item.kind)).sort((a, b) => RANK[a.item.kind] - RANK[b.item.kind]);
}

/** Word on the main button; null = nothing to do with it here. */
export function verb(item: ItemDef, equipped: boolean, binNear: boolean): LocalText | null {
  switch (item.kind) {
    case 'food': return { tr: 'Ye', en: 'Eat' };
    case 'drink': return { tr: 'İç', en: 'Drink' };
    // A parachute stays in the bag until it is needed.
    case 'tool': return !item.prop ? null : equipped ? { tr: 'Çantaya koy', en: 'Put away' } : { tr: 'Eline al', en: 'Take in hand' };
    case 'gift': return { tr: 'Hediye et', en: 'Give' };
    case 'trash': return binNear ? { tr: 'Çöp kutusuna at', en: 'Put in the bin' } : { tr: 'Yere at', en: 'Throw on the street' };
    default: return null;
  }
}
