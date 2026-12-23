import type { ItemDef, LocalText } from '@contracts';

export type SeatChoice = { do: 'consume' | 'order'; item: string } | { do: 'view' };
export interface SeatEntry {
  text: LocalText;
  choice: SeatChoice;
  disabled?: boolean;
}

export interface SeatState {
  /** Backpack. */
  bag: ReadonlyArray<{ item: ItemDef; count: number }>;
  /** Shop id or `cafe` when somebody serves here. */
  table: string | null;
  /** What can be ordered, with today's price. */
  drinks: ReadonlyArray<{ item: ItemDef; price: number }>;
  money: number;
  watching: boolean;
}

/** Six answers fit into a dialog: two orders, three things from the backpack, the view. */
const FROM_BAG = 3;

/** What somebody can do on this seat, best first. */
export function seatMenu(state: SeatState): SeatEntry[] {
  const entries: SeatEntry[] = [];
  if (state.table) {
    for (const { item, price } of state.drinks) {
      entries.push({
        text: { tr: `${item.name.tr} söyle (${price} ₺)`, en: `Order ${item.name.en.toLowerCase()} (₺${price})` },
        choice: { do: 'order', item: item.id }, disabled: state.money < price,
      });
    }
  }
  const edible = state.bag.filter(({ item, count }) => count > 0 && (item.kind === 'food' || item.kind === 'drink'));
  // The most filling first: nobody unpacks chewing gum when there is a sandwich.
  edible.sort((a, b) => (a.item.effect?.hunger ?? 0) - (b.item.effect?.hunger ?? 0));
  for (const { item, count } of edible.slice(0, FROM_BAG)) {
    const n = count > 1 ? ` (${count})` : '', drink = item.kind === 'drink';
    entries.push({
      text: { tr: `${item.name.tr} ${drink ? 'iç' : 'ye'}${n}`, en: `${drink ? 'Drink' : 'Eat'} ${item.name.en.toLowerCase()}${n}` },
      choice: { do: 'consume', item: item.id },
    });
  }
  if (!state.watching) entries.push({ text: { tr: 'Manzarayı seyret', en: 'Watch the view' }, choice: { do: 'view' } });
  return entries;
}
