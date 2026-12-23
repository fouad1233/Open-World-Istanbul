import type { GameContext, LocalText } from '@contracts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/economy.ts';

export interface Till {
  speaker: LocalText;
  greeting: LocalText;
  /** Said after every purchase. */
  more: LocalText;
  /** Item ids, at most five. */
  goods: readonly string[];
}

/** Over the counter into the backpack, until the customer has enough. */
export async function sell({ services, events }: GameContext, { speaker, greeting, more, goods }: Till): Promise<void> {
  const dialog = services.tryGet('dialog'), inventory = services.tryGet('inventory'), economy = services.tryGet('economy');
  const list = goods.flatMap((id) => inventory?.items.get(id) ?? []);
  if (!dialog || !inventory || !list.length) return events.emit('ui:subtitle', { speaker: speaker.tr, text: { tr: 'Kusura bakma, kasa kapalı.', en: 'Sorry, the till is closed.' }, seconds: 3 });
  const price = (id: string): number => economy?.price?.(id) ?? inventory.items.get(id)!.price;
  for (let text = greeting; ; text = more) {
    const pick = await dialog.ask({
      speaker, text,
      options: [...list.map(({ id, name }) => ({ text: { tr: `${name.tr}, ${price(id)} ₺`, en: `${name.en}, ${price(id)} ₺` }, disabled: Boolean(economy && economy.money < price(id)) })), { text: { tr: 'Bu kadar, sağ ol', en: 'That is all, thanks' } }],
    }), item = list[pick];
    if (!item || (economy && !economy.spend(price(item.id), `buy:${item.id}`))) return;
    inventory.add(item.id);
  }
}
