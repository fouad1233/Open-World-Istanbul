import type { GameContext, LocalText, UiService } from '@contracts';
import type { MenuPage } from '@contracts/ext/menus.ts';
import { el, say } from './dom.ts';
import { AUTO, SLOTS, type Saves } from './saves.ts';
import './saves-page.css';

const slotName = (slot: string): LocalText => (slot === AUTO ? { tr: 'Otomatik kayıt', en: 'Autosave' } : { tr: `${slot}. kayıt`, en: `Save ${slot}` });

/** Autosave and three slots: write, load, keep as a file, bring back from a file, delete. */
export function savesPage(ctx: GameContext, saves: Saves): MenuPage {
  return {
    id: 'saves', order: 75, where: 'pause', title: { tr: 'Kayıtlı oyunlar', en: 'Saved games' },
    open(host) {
      const ui = ctx.services.tryGet('ui');
      if (!ui) return;
      const view = new SavesView(ctx, ui, saves);
      host.append(view.root);
      return () => view.root.remove();
    },
  };
}

class SavesView {
  readonly root = el('div', 'saves');
  readonly #ctx: GameContext;
  readonly #ui: UiService;
  readonly #saves: Saves;

  constructor(ctx: GameContext, ui: UiService, saves: Saves) {
    this.#ctx = ctx;
    this.#ui = ui;
    this.#saves = saves;
    void this.#draw();
  }

  async #draw(focus?: string): Promise<void> {
    const known = new Map((await this.#saves.slots()).map((s) => [s.slot, s]));
    this.root.replaceChildren(...[AUTO, ...SLOTS].map((slot) => this.#row(slot, known.get(slot))));
    if (focus) this.root.querySelector<HTMLElement>(`[data-slot="${focus}"] button`)?.focus({ preventScroll: true });
  }

  #row(slot: string, file: { date: number; label: string } | undefined): HTMLElement {
    const ui = this.#ui, saves = this.#saves;
    const when = (locale: string): string => new Date(file!.date).toLocaleString(locale, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    const words = el('div', 'saves-words', say(ui, 'h3', 'ui-name', slotName(slot)),
      say(ui, 'p', '', file ? { tr: `${file.label} · ${when('tr')}`, en: `${file.label} · ${when('en-GB')}` } : { tr: 'Boş', en: 'Empty' }));
    const actions = el('div', 'saves-actions');
    if (file) actions.append(this.#button({ tr: 'Yükle', en: 'Load' }, () => this.#load(slot)));
    if (slot !== AUTO) {
      const write = { tr: file ? 'Üzerine yaz' : 'Buraya kaydet', en: file ? 'Overwrite' : 'Save here' };
      actions.append(this.#button(write, () => saves.save(slot).then(() => this.#draw(slot)), Boolean(file)));
    }
    if (file) actions.append(this.#button({ tr: 'Dosyaya al', en: 'Keep as file' }, () => this.#download(slot)));
    // The program without a browser cannot ask for a file.
    if (slot !== AUTO && 'files' in HTMLInputElement.prototype) actions.append(this.#button({ tr: 'Dosyadan al', en: 'From file' }, () => this.#upload(slot), Boolean(file)));
    if (file) actions.append(this.#button({ tr: 'Sil', en: 'Delete' }, () => saves.remove(slot).then(() => this.#draw(slot)), true));
    const row = el('section', 'saves-row', words, actions);
    row.dataset.slot = slot;
    return row;
  }

  /** `sure` = something would be lost: the first press only asks. */
  #button(text: LocalText, run: () => unknown, sure = false): HTMLButtonElement {
    const label = say(this.#ui, 'span', '', text), button = el('button', 'ui-button', label);
    let asked = !sure;
    button.addEventListener('blur', () => {
      if (!sure || !asked) return;
      asked = false;
      this.#ui.write(label, text);
    });
    button.addEventListener('click', () => {
      if (asked) {
        Promise.resolve(run()).catch((error: unknown) => {
          this.#ctx.log('save').error(error);
          this.#ui.write(label, { tr: 'Olmadı', en: 'Failed' });
        });
        return;
      }
      asked = true;
      this.#ui.write(label, { tr: 'Emin misin?', en: 'Are you sure?' });
    });
    return button;
  }

  #load(slot: string): void {
    const { services } = this.#ctx;
    services.tryGet('menus')?.close();
    const work = this.#saves.load(slot), loading = services.tryGet('loading');
    void loading?.during(work, { title: slotName(slot) });
  }

  async #download(slot: string): Promise<void> {
    const file = await this.#saves.exportFile(slot);
    if (!file) return;
    const link = el('a'), url = URL.createObjectURL(file);
    link.href = url;
    link.download = `istanbul-${slot}-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  #upload(slot: string): void {
    const input = el('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      const good = await this.#saves.importFile(file, slot);
      await this.#draw(slot);
      if (!good) this.root.querySelector(`[data-slot="${slot}"] .saves-words`)?.append(say(this.#ui, 'p', 'saves-bad', { tr: 'Bu dosya bir kayıt değil ya da bozulmuş.', en: 'That file is not a saved game, or it is damaged.' }));
    });
    input.click();
  }
}
