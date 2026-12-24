import { glyphElement, type Glyph } from '../icons.ts';
import type { Pin } from '../pins.ts';
import type { MapView } from '../projection.ts';
import { distinct, find, fold } from '../search.ts';
import { distance, el } from './dom.ts';
import type { MapParts } from './map-page.ts';

interface Hit { name: string; line: string; glyph: Glyph; color: string; x: number; z: number; scale: number; points: number; pin: Pin | null }
const SHOWN = 8;

/** One field for districts, landmarks, streets and places. */
export class SearchBox {
  readonly root = el('div', 'map-search ui-panel');
  readonly #p: MapParts;
  readonly #view: () => MapView;
  readonly #go: (at: { x: number; z: number }, scale: number, pin: Pin | null) => void;
  readonly #field = el('input');
  readonly #list = el('div', 'map-results');
  #asked = 0;

  constructor(parts: MapParts, view: () => MapView, go: (at: { x: number; z: number }, scale: number, pin: Pin | null) => void) {
    this.#p = parts;
    this.#view = view;
    this.#go = go;
    this.#field.type = 'text';
    this.#field.spellcheck = false;
    this.#field.autocomplete = 'off';
    this.#field.placeholder = parts.ui.t({ tr: 'Semt, sokak, cami, iskele ara…', en: 'Search districts, streets, sights…' });
    this.#field.setAttribute('aria-label', this.#field.placeholder);
    this.#field.addEventListener('input', () => void this.#search());
    this.#field.addEventListener('keydown', (e) => {
      if (e.code === 'Enter') this.#list.querySelector('button')?.click();
    });
    this.#list.hidden = true;
    this.root.append(this.#field, this.#list);
  }

  /** True when there was something to clear. */
  clear(): boolean {
    if (!this.#field.value && this.#list.hidden) return false;
    this.#field.value = '';
    this.#list.hidden = true;
    this.#asked++;
    return true;
  }

  async #search(): Promise<void> {
    const text = this.#field.value, mine = ++this.#asked, { atlas, pins, discovery, districts, ui } = this.#p, near = this.#view(), limit = SHOWN;
    if (fold(text).length < 2) {
      this.#list.hidden = true;
      return;
    }
    const areas = [
      ...discovery.municipalities.map((m) => ({ key: fold(m.name), x: m.x, z: m.z, weight: 14, name: m.name, line: ui.t({ tr: 'İlçe', en: 'Municipality' }), scale: 12 })),
      ...districts.map((d) => ({ key: `${fold(d.name.tr)} ${fold(d.name.en)}`, x: d.x, z: d.z, weight: 15, name: ui.t(d.name), line: ui.t({ tr: 'Semt', en: 'District' }), scale: 3 })),
      ...discovery.neighbourhoods.flatMap((n) => (n ? [{ key: fold(n.name), x: n.x, z: n.z, weight: 10, name: n.name, line: `${ui.t({ tr: 'Mahalle', en: 'Neighbourhood' })} · ${n.municipality}`, scale: 2.4 }] : [])),
    ];
    const hits: Hit[] = find(areas, text, near, limit).map(({ item, points }) => ({ ...item, points, glyph: 'waypoint', color: '#7b4a68', pin: null }));
    for (const { item, points } of find(pins.findable(), text, near, limit)) {
      const { pin } = item, place = discovery.neighbourhoods[discovery.at(item.x, item.z)];
      hits.push({ name: ui.t(pin.blip.label!), line: place ? `${place.name}, ${place.municipality}` : '', glyph: pin.glyph, color: pin.color, x: item.x, z: item.z, scale: pin.landmark ? 1.2 : 0.8, points, pin });
    }
    const streets = await atlas.ask('streets', { text, near: { x: near.x, z: near.z }, limit });
    if (mine !== this.#asked) return;
    for (const s of streets) {
      const place = discovery.neighbourhoods[s.neighbourhood];
      hits.push({ name: s.name, line: place ? `${place.name}, ${place.municipality}` : '', glyph: 'car', color: '#5e6a75', x: s.x, z: s.z, scale: 1.2, points: s.points, pin: null });
    }
    const at = this.#p.where(), language = this.#p.ctx.settings.get('language');
    this.#list.replaceChildren(...distinct(hits.sort((a, b) => b.points - a.points)).slice(0, limit).map((h) => {
      const button = el('button', 'map-result', glyphElement(h.glyph, h.color), el('span', '', el('b', '', h.name), el('small', '', h.line)), el('small', 'ui-number', at ? distance(Math.hypot(h.x - at.x, h.z - at.z), language) : ''));
      button.addEventListener('click', () => {
        this.clear();
        this.#go(h, h.scale, h.pin);
      });
      return button;
    }));
    if (!hits.length) this.#list.append(el('p', 'map-nothing', ui.t({ tr: 'Böyle bir yer bulamadım.', en: 'No such place.' })));
    this.#list.hidden = false;
  }
}
