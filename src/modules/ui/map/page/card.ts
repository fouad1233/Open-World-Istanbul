import type { LocalText } from '@contracts';
import { glyphElement } from '../icons.ts';
import { CATEGORIES, type Pin } from '../pins.ts';
import { WAYPOINT } from '../radar.ts';
import type { Ride } from '../travel.ts';
import { distance, el } from './dom.ts';
import type { MapParts } from './map-page.ts';

/** What is known about the chosen place: name, way, taxi. */
export class Card {
  readonly root = el('section', 'map-card ui-panel');
  readonly #p: MapParts;
  readonly #clear: () => void;
  readonly #close: () => void;
  readonly #way = el('p', 'map-way ui-number');
  readonly #taxi = el('button', 'ui-button map-taxi');
  readonly #note = el('p', 'map-note');
  #offer = 0;

  constructor(parts: MapParts, clear: () => void, close: () => void) {
    this.#p = parts;
    this.#clear = clear;
    this.#close = close;
    this.root.hidden = true;
  }

  hide(): void {
    this.root.hidden = true;
    this.#offer++;
  }

  showPin(pin: Pin): void {
    const { ui, discovery } = this.#p, { x, z } = pin.blip.position, place = discovery.neighbourhoods[discovery.at(x, z)], kind = CATEGORIES.find((c) => c.id === pin.category)!.title;
    this.#fill(glyphElement(pin.glyph, pin.color), pin.blip.label ?? kind, `${ui.t(kind)}${place ? ` · ${place.name}, ${place.municipality}` : ''}`, pin.landmark?.about, { x, z, landmark: pin.landmark?.id });
  }

  showPoint(at: { x: number; z: number }): void {
    const { atlas, discovery } = this.#p, place = discovery.neighbourhoods[discovery.at(at.x, at.z)], area = place ? `${place.name}, ${place.municipality}` : '', name = place?.name ?? null;
    const title: LocalText = name ? { tr: name, en: name } : { tr: 'Denizin ortası', en: 'Out on the water' };
    this.#fill(glyphElement('waypoint', WAYPOINT), title, area, undefined, at);
    const mine = this.#offer;
    if (place) void atlas.ask('street', { ...at, reach: 40 }).then((street) => {
      if (street && mine === this.#offer) this.root.querySelector('h3')!.textContent = street;
    });
  }

  #fill(sign: SVGElement, title: LocalText, line: string, about: LocalText | undefined, at: { x: number; z: number; landmark?: string }): void {
    const { ui } = this.#p, heading = el('h3', 'ui-name'), remove = el('button', 'ui-button map-remove');
    ui.write(heading, title);
    ui.write(remove, { tr: 'İşareti kaldır', en: 'Remove marker' });
    remove.addEventListener('click', this.#clear);
    const text = about && el('p', 'map-about');
    if (text) ui.write(text, about!);
    this.#taxi.disabled = true;
    ui.write(this.#taxi, { tr: 'Taksi aranıyor…', en: 'Calling a taxi…' });
    this.#note.textContent = '';
    this.root.replaceChildren(el('header', '', sign, el('div', '', heading, el('p', 'map-line', line))), ...(text ? [text] : []), this.#way, el('div', 'map-buttons', this.#taxi, remove), this.#note);
    this.root.hidden = false;
    this.refresh();
    void this.#call(title, at);
  }

  async #call(title: LocalText, at: { x: number; z: number; landmark?: string }): Promise<void> {
    const mine = ++this.#offer, { ui, taxi } = this.#p, answer = await taxi.offer(at);
    if (mine !== this.#offer) return;
    if ('tr' in answer) {
      ui.write(this.#taxi, { tr: 'Taksiyle hızlı git', en: 'Fast travel by taxi' });
      ui.write(this.#note, answer);
      return;
    }
    const ride: Ride = answer, price = ui.money(ride.price);
    ui.write(this.#taxi, { tr: `Taksiyle hızlı git · ${price}`, en: `Fast travel by taxi · ${price}` });
    ui.write(this.#note, { tr: `Yaklaşık ${ride.minutes} dakika sürer.`, en: `Takes about ${ride.minutes} minutes.` });
    this.#taxi.disabled = false;
    this.#taxi.onclick = () => {
      this.#taxi.disabled = true;
      if (!taxi.pay(ride)) return ui.write(this.#note, { tr: 'Paran yetmiyor.', en: 'You cannot afford it.' });
      this.#close();
      void taxi.ride(ride, title);
    };
  }

  /** The way changes while the route is searched and while the player moves. */
  refresh(): void {
    if (this.root.hidden) return;
    const { guide, ui, ctx } = this.#p, language = ctx.settings.get('language'), at = this.#p.where(), to = guide.waypoint;
    if (guide.left) {
      const minutes = Math.max(1, Math.round(guide.left.seconds / 60)), way = distance(guide.left.metres, language);
      ui.write(this.#way, { tr: `${way} yol · ${minutes} dk`, en: `${way} by road · ${minutes} min` });
    } else if (at && to) {
      const air = distance(Math.hypot(to.x - at.x, to.z - at.z), language);
      ui.write(this.#way, guide.state === 'none' ? { tr: `Kuş uçuşu ${air} · karayolu yok`, en: `${air} as the crow flies · no road` } : { tr: `Kuş uçuşu ${air}`, en: `${air} as the crow flies` });
    } else this.#way.textContent = '';
  }
}
