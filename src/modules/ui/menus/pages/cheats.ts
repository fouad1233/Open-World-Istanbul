import type { CheatDef, GameContext } from '@contracts';
import type { MenuPage } from '@contracts/ext/menus.ts';
import { el, say } from '../dom.ts';

const KEY = 'owi.cheats-seen';

/** Codes the player has found. Knowledge belongs to the person, not to a save, so it sits beside the settings. */
export class SeenCheats {
  readonly #codes: Set<string>;

  constructor() {
    let codes: unknown = [];
    try {
      codes = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    } catch {
      // Private window or damaged entry: start empty.
    }
    this.#codes = new Set(Array.isArray(codes) ? codes.filter((c) => typeof c === 'string') : []);
  }

  add(code: string): void {
    if (this.#codes.has(code)) return;
    this.#codes.add(code);
    try {
      localStorage.setItem(KEY, JSON.stringify([...this.#codes]));
    } catch {
      // Remembered until the page closes.
    }
  }

  has(cheat: CheatDef): boolean {
    return this.#codes.has(cheat.code) || (cheat.aliases?.some((a) => this.#codes.has(a)) ?? false);
  }
}

/** Only what was typed before; the others stay a number. `playable` = a world is there to run them in. */
export function cheatsPage(ctx: GameContext, seen: SeenCheats, playable: boolean, used: () => void): MenuPage {
  const ui = ctx.services.get('ui');
  return {
    id: 'cheats', title: { tr: 'Hileler', en: 'Cheats' }, where: 'both',
    open(host) {
      const cheats = ctx.services.tryGet('cheats');
      const all = cheats?.all ?? [], known = all.filter((c) => seen.has(c));
      host.append(say(ui, 'p', 'menu-text', {
        tr: 'Hileler oynarken yazılır: kodu harf harf bas, kutu açılmaz, Enter gerekmez.', en: 'Cheats are typed while playing: press the letters one after another. No box opens, no Enter needed.',
      }));
      const list = el('div', 'menu-rows');
      for (const cheat of known) {
        const row = el('button', 'menu-row', say(ui, 'span', 'menu-row-words', cheat.name), el('code', 'menu-code ui-number', cheat.code.toUpperCase()));
        row.disabled = !playable;
        row.addEventListener('click', () => {
          used();
          cheats?.run(cheat.code);
        });
        list.append(row);
      }
      const hidden = all.length - known.length;
      host.append(list, say(ui, 'p', 'menu-text menu-note', known.length || !all.length
        ? { tr: `Bulduğun: ${known.length} / ${all.length}`, en: `Found: ${known.length} of ${all.length}` }
        : { tr: `Şehirde ${hidden} kod saklı. Henüz birini bulmadın.`, en: `${hidden} codes are hidden in the city. You have not found one yet.` }));
    },
  };
}
