import type { GameContext, UiService } from '@contracts';
import type { MenuPage } from '@contracts/ext/menus.ts';
import '@contracts/ext/input.ts';
import { byTouch, el, icon, say } from '../dom.ts';
import { gestureList } from './gestures.ts';
import { changeKey, KEY_GROUPS, keysOf, type KeyRow } from '../keys.ts';
import { confirmPress } from '../rows.ts';

let lastGroup = KEY_GROUPS[0]!.id;

/** What each key does; choosing a line waits for a new key. */
export function controlsPage(ctx: GameContext): MenuPage {
  const ui = ctx.services.get('ui');
  return { id: 'controls', title: byTouch() ? { tr: 'Kontroller', en: 'Controls' } : { tr: 'Tuşlar', en: 'Controls' }, where: 'both', open: (host) => (byTouch() ? gestureList(host, ui) : fill(host, ctx, ui)) };
}

function fill(host: HTMLElement, ctx: GameContext, ui: UiService): () => void {
  const input = ctx.services.tryGet('input');
  if (!input) {
    host.append(say(ui, 'p', 'menu-text', { tr: 'Tuş ayarları şu anda kullanılamıyor.', en: 'Key settings are not available right now.' }));
    return () => {};
  }
  const tabs = el('div', 'menu-tabs'), list = el('div', 'menu-rows menu-keys');
  const note = say(ui, 'p', 'menu-text menu-note', { tr: 'Değiştirmek için bir satır seç, sonra yeni tuşa bas.', en: 'Choose a line, then press the new key.' });
  let open = true;
  const label = (key: string): string => input.keyLabel?.(key) ?? key.replace(/^(Key|Digit|Pad)/, '');
  const caps = (keys: readonly string[]): HTMLElement => el('span', 'menu-caps', ...keys.slice(0, 2).map((k) => el('kbd', 'ui-key', label(k))));

  const line = (row: KeyRow): HTMLElement => {
    const { board, pad } = keysOf(row, input.bindings());
    const cells = el('span', 'menu-key-cells', caps(board), caps(pad));
    const button = el('button', 'menu-row', say(ui, 'span', 'menu-row-words', row.name), cells);
    button.disabled = !input.capture;
    button.addEventListener('click', async () => {
      if (button.dataset.captureKeys !== undefined) return;
      button.dataset.captureKeys = '';
      cells.replaceChildren(say(ui, 'span', 'menu-wait', { tr: 'Bir tuşa bas · Esc: vazgeç', en: 'Press a key · Esc: cancel' }));
      const key = await input.capture!();
      // The Escape that ended it must not also close the page.
      setTimeout(() => delete button.dataset.captureKeys, 0);
      if (!open) return;
      if (key) {
        const { changes, swapped } = changeKey(row, key.replace(/^[+-]/, ''), input.bindings());
        for (const [id, keys] of Object.entries(changes)) input.rebind(id as KeyRow['id'], keys);
        ui.write(note, swapped
          ? { tr: `Yer değiştirdi: ${row.name.tr} ↔ ${swapped.name.tr}`, en: `Swapped: ${row.name.en} ↔ ${swapped.name.en}` }
          : { tr: `Kaydedildi: ${row.name.tr}`, en: `Saved: ${row.name.en}` });
      }
      const at = [...list.children].indexOf(button);
      show(lastGroup);
      (list.children[at] as HTMLElement | undefined)?.focus({ preventScroll: true });
    });
    return button;
  };
  const show = (id: typeof lastGroup): void => {
    lastGroup = id;
    list.replaceChildren(...KEY_GROUPS.find((g) => g.id === id)!.rows.map(line));
    for (const tab of tabs.children) tab.setAttribute('aria-current', String((tab as HTMLElement).dataset.id === id));
  };
  for (const group of KEY_GROUPS) {
    const tab = say(ui, 'button', 'menu-tab', group.title);
    tab.dataset.id = group.id;
    tab.addEventListener('click', () => show(group.id));
    tabs.append(tab);
  }
  const foot = el('div', 'menu-foot');
  if (input.resetBindings) {
    const normal = { tr: 'Varsayılan tuşlar', en: 'Default keys' };
    const reset = say(ui, 'button', 'ui-button', normal);
    reset.addEventListener('click', () => confirmPress(ui, reset, normal, { tr: 'Tüm tuşlar sıfırlansın mı? Tekrar bas', en: 'Reset all keys? Press again' }, () => {
      input.resetBindings!();
      show(lastGroup);
    }));
    foot.append(reset);
  }
  const head = el('div', 'menu-key-head', el('span'), el('span', 'menu-key-cells', el('span', '', icon('controls')), el('span', '', icon('gamepad'))));
  host.append(tabs, note, head, list, foot);
  show(lastGroup);
  return () => (open = false);
}
