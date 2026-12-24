import type { GameContext, LocalText, Unsubscribe } from '@contracts';
import type { CollectibleKind } from '@contracts/ext/collectibles.ts';
import '@contracts/ext/ui.ts';
import { HINT_PRICE, REWARDS } from './catalogue.ts';
import type { Collection } from './collection.ts';

const NAMES: Readonly<Record<CollectibleKind, LocalText>> = { bead: { tr: 'Nazar boncukları', en: 'Blue beads' }, photo: { tr: 'Manzaralar', en: 'Views' }, cassette: { tr: 'Radyo kasetleri', en: 'Radio cassettes' } };
export const TITLE: LocalText = { tr: 'Koleksiyon', en: 'Collection' };
export const ICON = '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2"/>';

/** Counters, the next reward and a hint for money; the same page in the pause menu and on the phone. */
export function collectionPage(ctx: GameContext, collection: Collection, host: HTMLElement): Unsubscribe {
  const ui = ctx.services.tryGet('ui');
  if (!ui) return () => {};
  const root = document.createElement('div');
  root.className = 'clt';
  const line = (parent: HTMLElement, className: string, text: LocalText): HTMLElement => {
    const e = document.createElement('div');
    e.className = className;
    ui.write(e, text);
    parent.append(e);
    return e;
  };
  const fill = (): void => {
    root.replaceChildren();
    for (const kind of ['bead', 'photo', 'cassette'] as const) {
      const card = document.createElement('section'), found = collection.found(kind), total = collection.total(kind), next = REWARDS[kind].find((r) => r.count > found);
      card.className = 'clt-card';
      line(card, 'clt-name ui-name', NAMES[kind]);
      line(card, 'clt-count ui-number', { tr: `${found} / ${total}`, en: `${found} / ${total}` });
      const bar = document.createElement('div');
      bar.className = 'clt-bar';
      bar.style.setProperty('--k', String(found / Math.max(1, total)));
      card.append(bar);
      line(card, 'clt-next', next ? { tr: `Sıradaki ödül ${next.count} tanede: ${ui.money(next.money)}`, en: `Next reward at ${next.count}: ${ui.money(next.money)}` } : { tr: 'Hepsi sende. Helal olsun.', en: 'You have them all. Well done.' });
      if (found < total) {
        const button = document.createElement('button');
        button.className = 'ui-button';
        ui.write(button, { tr: `En yakınını göster (${HINT_PRICE[kind]} ₺)`, en: `Show the nearest (₺${HINT_PRICE[kind]})` });
        button.addEventListener('click', () => {
          const hint = collection.buyHint(kind);
          fill();
          root.querySelectorAll('button')[['bead', 'photo', 'cassette'].indexOf(kind)]?.focus({ preventScroll: true });
          if (hint) ctx.services.tryGet('map')?.setWaypoint(hint.position);
        });
        card.append(button);
      }
      for (const t of collection.all) if (t.kind === kind && collection.marked.has(t.id)) line(card, 'clt-hint', t.hint);
      root.append(card);
    }
  };
  fill();
  host.append(root);
  return () => root.remove();
}
