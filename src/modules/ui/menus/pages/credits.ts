import type { GameContext, LocalText } from '@contracts';
import type { MenuPage } from '@contracts/ext/menus.ts';
import { el, say } from '../dom.ts';
import { parseLicences } from '../licences.ts';

// A glob, not an import: the document belongs to nobody's module and may be missing in a cut-down copy.
const documents = import.meta.glob<string>('/docs/LICENSES.md', { query: '?raw', import: 'default' });

/** The table is written in English; its first column gets Turkish names for what it has today. */
const NAMES: Record<string, string> = {
  'Roads, buildings, places, coast': 'Yollar, binalar, mekânlar, kıyı', Elevation: 'Yükseklik', Textures: 'Dokular', 'Models, music, sounds': 'Modeller, müzik, sesler', Typeface: 'Yazı tipi',
};
const THANKS: LocalText = {
  tr: 'Bu şehir, haritayı elleriyle çizen gönüllülerin emeği üzerine kurulu. Kişiler, markalar ve olaylar uydurmadır; sokaklar gerçektir.',
  en: 'This city stands on the work of volunteers who drew the map by hand. People, brands and events are invented; the streets are real.',
};

export function creditsPage(ctx: GameContext): MenuPage {
  const ui = ctx.services.get('ui');
  return {
    id: 'credits', title: { tr: 'Künye', en: 'Credits' }, where: 'both',
    open(host) {
      const list = el('dl', 'menu-licences');
      host.append(say(ui, 'p', 'menu-text', THANKS), list);
      // Lets the pad and the arrow keys scroll: every entry can take the focus.
      void Object.values(documents)[0]?.().then((text) => {
        for (const row of parseLicences(text)) {
          const entry = el('div', '', say(ui, 'dt', '', { tr: NAMES[row.what] ?? row.what, en: row.what }), el('dd', '', `${row.source} · ${row.licence}`));
          if (row.obligation && row.obligation !== 'none') entry.append(el('dd', 'menu-row-hint', row.obligation));
          entry.tabIndex = 0;
          list.append(entry);
        }
      });
    },
  };
}
