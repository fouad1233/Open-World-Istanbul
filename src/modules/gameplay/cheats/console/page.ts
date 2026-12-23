import type { CheatDef, GameContext, LocalText } from '@contracts';
import type { MenuPage } from '@contracts/ext/menus.ts';
import '@contracts/ext/ui.ts';
import './console.css';
import type { Cheats } from '../cheats.ts';
import { plain } from '../matcher.ts';
import { CATEGORIES } from '../words.ts';

const SEARCH: LocalText = { tr: 'Ara: araba, hava, GALATA…', en: 'Search: car, weather, GALATA…' };

/** Does the search text fit? Names in both languages, codes and aliases. */
export function finds(cheat: CheatDef, text: string): boolean {
  const wanted = plain(text);
  return !wanted || [cheat.code, ...(cheat.aliases ?? []), cheat.name.tr, cheat.name.en].some((t) => plain(t).includes(wanted));
}

/** All codes with search and categories; one tap runs a code. For phones, gamepads and people who have earned it. */
export function consolePage(ctx: GameContext, cheats: Cheats): MenuPage {
  return {
    id: 'cheat-console', title: { tr: 'Hile defteri', en: 'Cheat book' }, order: 410,
    open(host) {
      const ui = ctx.services.tryGet('ui')!, language = ctx.settings.get('language');
      const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: LocalText): HTMLElementTagNameMap[K] => {
        const e = document.createElement(tag);
        e.className = className;
        if (text) ui.write(e, text);
        return e;
      };
      let category: CheatDef['category'] | null = null;
      const head = make('div', 'cheatbook-head'), search = make('input', 'cheatbook-search'), tabs = make('div', 'cheatbook-tabs'), list = make('div', 'cheatbook-list'), count = make('p', 'menu-text menu-note');
      search.type = 'search';
      search.placeholder = SEARCH[language];
      search.setAttribute('aria-label', SEARCH[language]);
      search.addEventListener('input', () => fill());

      const tab = (id: typeof category, name: LocalText): HTMLButtonElement => {
        const b = make('button', 'cheatbook-tab', name);
        b.addEventListener('click', () => {
          category = id;
          fill();
        });
        b.dataset.id = id ?? '';
        return b;
      };
      const allTabs = [tab(null, { tr: 'Hepsi', en: 'All' }), ...CATEGORIES.filter((c) => cheats.all.some((d) => d.category === c.id)).map((c) => tab(c.id, c.name))];
      tabs.append(...allTabs);

      const row = (cheat: CheatDef): HTMLButtonElement => {
        const b = make('button', 'cheatbook-row'), code = make('code', 'cheatbook-code');
        code.textContent = cheat.code;
        b.append(make('span', 'cheatbook-name', cheat.name), code);
        if (cheat.toggle) b.setAttribute('aria-pressed', String(cheats.active.has(cheat.code)));
        b.addEventListener('click', () => {
          ctx.services.tryGet('menus')?.close();
          cheats.run(cheat.code);
        });
        return b;
      };
      const fill = (): void => {
        for (const t of allTabs) t.setAttribute('aria-selected', String(t.dataset.id === (category ?? '')));
        const found = cheats.all.filter((c) => (!category || c.category === category) && finds(c, search.value));
        list.replaceChildren(...found.map(row));
        ui.write(count, found.length
          ? { tr: `${found.length} kod · bugüne kadar ${cheats.usedCount} hile`, en: `${found.length} codes · ${cheats.usedCount} cheats so far` }
          : { tr: 'Böyle bir hile yok. Belki de sen bulursun.', en: 'No such cheat. Maybe you will discover it.' });
      };
      head.append(search, tabs);
      host.append(head, count, list);
      fill();
    },
  };
}
