import { glyphElement } from '../icons.ts';
import { CATEGORIES } from '../pins.ts';
import { el } from './dom.ts';
import type { MapParts } from './map-page.ts';

/** What the map shows, with the number of places of each kind. */
export class Filters {
  readonly root = el('details', 'map-filters ui-panel');
  readonly #p: MapParts;
  readonly #counts = new Map<string, HTMLElement>();
  #version = -1;

  constructor(parts: MapParts, changed: () => void) {
    this.#p = parts;
    const { ui, hidden } = parts, summary = el('summary', 'ui-caps'), list = el('div', 'map-filter-list');
    summary.tabIndex = 0;
    ui.write(summary, { tr: 'Haritada göster', en: 'Show on the map' });
    for (const c of CATEGORIES) {
      const title = el('span', 'map-filter-name'), count = el('span', 'ui-number'), button = el('button', 'map-filter', glyphElement(c.glyph, c.color), title, count);
      ui.write(title, c.title);
      const mark = (): void => button.setAttribute('aria-pressed', String(!hidden.has(c.id)));
      button.addEventListener('click', () => {
        if (!hidden.delete(c.id)) hidden.add(c.id);
        mark();
        changed();
      });
      mark();
      this.#counts.set(c.id, count);
      list.append(button);
    }
    this.root.append(summary, list);
    // On a phone the list would cover the map.
    this.root.open = innerWidth > 760 && innerHeight > 560;
  }

  close(): boolean {
    if (innerWidth > 760 || !this.root.open) return false;
    this.root.open = false;
    return true;
  }

  refresh(): void {
    if (this.#version === this.#p.pins.version) return;
    this.#version = this.#p.pins.version;
    const n = new Map<string, number>();
    for (const pin of this.#p.pins.all) if (pin.blip.show !== 'radar') n.set(pin.category, (n.get(pin.category) ?? 0) + 1);
    for (const [id, e] of this.#counts) e.textContent = (n.get(id) ?? 0).toLocaleString('tr');
  }
}
