import type { GameContext, LocalText } from '@contracts';
import '@contracts/ext/loading.ts';
import { el, say } from './dom.ts';
import type { MenuEntry } from './screen.ts';

/** Entries that only the start screen has. `leave` closes it; `fresh` = new game. */
export async function startEntries(ctx: GameContext, leave: (fresh: boolean) => void): Promise<MenuEntry[]> {
  const save = ctx.services.tryGet('save');
  const slots = await save?.slots().catch(() => []);
  const newest = slots?.length ? slots.reduce((a, b) => (b.date > a.date ? b : a)) : null;
  const entries: MenuEntry[] = [];
  if (save && newest) {
    entries.push({
      id: 'continue', plays: true, icon: 'play', order: 10, title: { tr: 'Devam et', en: 'Continue' }, note: describe(newest),
      run() {
        const work = save.load(newest.slot);
        const loading = ctx.services.tryGet('loading');
        // A damaged save says so itself; the player then simply starts where the city put them.
        void (loading ? loading.during(work, { title: { tr: 'Kaldığın yer', en: 'Where you left off' } }) : work).then((ok) => leave(!ok), () => leave(true));
      },
    });
  }
  entries.push({ id: 'new', plays: true, icon: newest ? 'flag' : 'play', order: 20, title: { tr: 'Yeni oyun', en: 'New game' }, run: () => leave(true) });
  return entries;
}

function describe(slot: { date: number; label: string }): LocalText {
  const when = (locale: string): string => new Date(slot.date).toLocaleString(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  return { tr: [slot.label, when('tr')].filter(Boolean).join(' · '), en: [slot.label, when('en-GB')].filter(Boolean).join(' · ') };
}

export function startHead(ctx: GameContext): HTMLElement {
  const ui = ctx.services.get('ui');
  const mark = el('h1', 'ui-wordmark');
  mark.setAttribute('aria-label', 'Open World İstanbul');
  mark.append(el('small', '', 'Open World'), el('b', '', el('i', '', 'I'), 'stanbul'));
  return el('header', 'menu-head', mark, say(ui, 'p', 'menu-claim', { tr: 'Gerçek sokaklar, bire bir ölçek.', en: 'Real streets, at full scale.' }));
}
