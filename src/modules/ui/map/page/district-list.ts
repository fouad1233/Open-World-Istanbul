import { el } from './dom.ts';
import type { MapParts } from './map-page.ts';

/** How much of every municipality the player knows. */
export class DistrictList {
  readonly root = el('section', 'map-districts ui-panel');
  readonly #p: MapParts;
  readonly #go: (at: { x: number; z: number }, scale: number) => void;

  constructor(parts: MapParts, go: (at: { x: number; z: number }, scale: number) => void) {
    this.#p = parts;
    this.#go = go;
    this.root.hidden = true;
  }

  close(): boolean {
    if (this.root.hidden) return false;
    this.root.hidden = true;
    return true;
  }

  toggle(): void {
    if (this.close()) return;
    this.#fill();
    this.root.hidden = false;
    this.root.querySelector('button')?.focus({ preventScroll: true });
  }

  #fill(): void {
    const { discovery, ui, pins } = this.#p, sights = new Map<string, { all: number; seen: number }>();
    for (const pin of pins.all) {
      const place = pin.landmark && discovery.neighbourhoods[discovery.at(pin.blip.position.x, pin.blip.position.z)];
      if (!place) continue;
      const s = sights.get(place.municipality) ?? { all: 0, seen: 0 };
      s.all++;
      s.seen += Number(discovery.landmarks.has(pin.landmark!.id));
      sights.set(place.municipality, s);
    }
    const share = discovery.count / Math.max(1, discovery.total), percent = (share * 100).toLocaleString(this.#p.ctx.settings.get('language'), { maximumFractionDigits: share < 0.1 ? 1 : 0 });
    const head = el('header', '', el('h3', 'ui-name', ui.t({ tr: `İstanbul'un %${percent} kadarını gördün`, en: `You have seen ${percent}% of Istanbul` })), el('p', 'map-line', ui.t({ tr: `${discovery.count} / ${discovery.total} mahalle`, en: `${discovery.count} / ${discovery.total} neighbourhoods` })));
    const rows = discovery.municipalities.map((m) => ({ m, seen: discovery.visitedOf(m) })).sort((a, b) => b.seen / b.m.neighbourhoods.length - a.seen / a.m.neighbourhoods.length || a.m.name.localeCompare(b.m.name, 'tr')).map(({ m, seen }) => {
      const s = sights.get(m.name), minutes = Math.round((discovery.time.get(m.name) ?? 0) / 60), facts = [ui.t({ tr: `${seen}/${m.neighbourhoods.length} mahalle`, en: `${seen}/${m.neighbourhoods.length} neighbourhoods` })];
      if (s) facts.push(ui.t({ tr: `${s.seen}/${s.all} simge yapı`, en: `${s.seen}/${s.all} landmarks` }));
      if (minutes) facts.push(ui.t({ tr: `${minutes} dk gezdin`, en: `${minutes} min spent` }));
      const bar = el('i', 'map-share');
      bar.style.setProperty('--share', String(seen / m.neighbourhoods.length));
      const button = el('button', 'map-district', el('b', '', m.name), el('small', '', facts.join(' · ')), bar);
      button.addEventListener('click', () => this.#go(m, 9));
      return button;
    });
    this.root.replaceChildren(head, el('div', 'map-district-rows', ...rows));
  }
}
