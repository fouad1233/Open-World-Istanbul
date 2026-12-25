import type { Blip, BlipIcon, LandmarkEntry, LocalText, Unsubscribe } from '@contracts';
import type { Glyph } from './icons.ts';
import type { PlaceKind } from './place-kinds.ts';
import { fold, type Findable } from './search.ts';

export type Category = 'tasks' | 'homes' | 'sights' | 'transit' | 'food' | 'shops' | 'services' | 'worship' | 'culture' | 'parks';

/** Filters of the big map, in the order of the list. */
export const CATEGORIES: ReadonlyArray<{ id: Category; title: LocalText; color: string; glyph: Glyph }> = [
  { id: 'tasks', title: { tr: 'İşler ve görevler', en: 'Jobs and missions' }, color: '#c98a12', glyph: 'mission' },
  { id: 'homes', title: { tr: 'Evlerin', en: 'Your homes' }, color: '#4c9249', glyph: 'home' },
  { id: 'sights', title: { tr: 'Gezilecek yerler', en: 'Sights' }, color: '#b8437f', glyph: 'landmark' },
  { id: 'transit', title: { tr: 'İskele ve istasyon', en: 'Piers and stations' }, color: '#2a5fb0', glyph: 'ferry' },
  { id: 'food', title: { tr: 'Yeme içme', en: 'Food and drink' }, color: '#c2572a', glyph: 'cafe' },
  { id: 'shops', title: { tr: 'Dükkânlar', en: 'Shops' }, color: '#8a5fb5', glyph: 'shop' },
  { id: 'services', title: { tr: 'Hastane ve polis', en: 'Hospitals and police' }, color: '#cf3f3a', glyph: 'hospital' },
  { id: 'worship', title: { tr: 'Cami, kilise, sinagog', en: 'Mosques, churches, synagogues' }, color: '#27857a', glyph: 'mosque' },
  { id: 'culture', title: { tr: 'Müze ve kültür', en: 'Museums and culture' }, color: '#7a5a3c', glyph: 'museum' },
  { id: 'parks', title: { tr: 'Parklar', en: 'Parks' }, color: '#5b9440', glyph: 'park' },
];
export const colorOf = (id: Category): string => CATEGORIES.find((c) => c.id === id)!.color;

const OF_ICON: Readonly<Record<BlipIcon, Category>> = {
  waypoint: 'tasks', mission: 'tasks', job: 'tasks', race: 'tasks', collectible: 'tasks', enemy: 'tasks', friend: 'tasks', car: 'homes', home: 'homes', garage: 'homes',
  shop: 'shops', clothes: 'shops', weapon: 'shops', dealer: 'shops', food: 'food', cafe: 'food', hospital: 'services', police: 'services',
  airport: 'transit', marina: 'transit', ferry: 'transit', station: 'transit', landmark: 'sights', viewpoint: 'sights',
};

export const OF_LANDMARK: Readonly<Record<LandmarkEntry['kind'], Glyph>> = {
  mosque: 'mosque', church: 'church', synagogue: 'synagogue', palace: 'palace', tower: 'tower', fortress: 'fortress', wall: 'fortress', bridge: 'bridge', square: 'landmark', monument: 'landmark',
  museum: 'museum', station: 'station', pier: 'ferry', stadium: 'stadium', skyscraper: 'tower', bazaar: 'shop', house: 'palace', school: 'book', hotel: 'landmark', park: 'park', fountain: 'fountain', airport: 'airport', ruin: 'landmark', other: 'landmark',
};

export interface PinLook {
  icon: BlipIcon;
  glyph: Glyph;
  category: Category;
  /** Metres per pixel up to which it is shown. */
  from: number;
  color?: string;
  radar?: boolean;
  /** Name for places the map knows without a name. */
  nameless?: LocalText;
}

export const OF_PLACE: Readonly<Record<PlaceKind, PinLook>> = {
  hospital: { icon: 'hospital', glyph: 'hospital', category: 'services', from: 7, radar: true, nameless: { tr: 'Hastane', en: 'Hospital' } },
  police: { icon: 'police', glyph: 'police', category: 'services', from: 7, color: '#27488f', radar: true, nameless: { tr: 'Karakol', en: 'Police station' } },
  fire: { icon: 'landmark', glyph: 'fire', category: 'services', from: 4, color: '#c4501f', nameless: { tr: 'İtfaiye', en: 'Fire station' } },
  pier: { icon: 'ferry', glyph: 'ferry', category: 'transit', from: 14, radar: true, nameless: { tr: 'İskele', en: 'Pier' } },
  station: { icon: 'station', glyph: 'station', category: 'transit', from: 9, radar: true },
  marina: { icon: 'marina', glyph: 'marina', category: 'transit', from: 14 },
  sight: { icon: 'landmark', glyph: 'landmark', category: 'sights', from: 6 },
  viewpoint: { icon: 'viewpoint', glyph: 'viewpoint', category: 'sights', from: 10, radar: true },
  stadium: { icon: 'landmark', glyph: 'stadium', category: 'culture', from: 14 },
  museum: { icon: 'landmark', glyph: 'museum', category: 'culture', from: 6 },
  theatre: { icon: 'landmark', glyph: 'mask', category: 'culture', from: 3 },
  library: { icon: 'landmark', glyph: 'book', category: 'culture', from: 2 },
  university: { icon: 'landmark', glyph: 'book', category: 'culture', from: 5 },
  hall: { icon: 'landmark', glyph: 'landmark', category: 'culture', from: 3 },
  mosque: { icon: 'landmark', glyph: 'mosque', category: 'worship', from: 2.6 },
  church: { icon: 'landmark', glyph: 'church', category: 'worship', from: 3.2 },
  synagogue: { icon: 'landmark', glyph: 'synagogue', category: 'worship', from: 3.2 },
  market: { icon: 'shop', glyph: 'shop', category: 'shops', from: 3 },
  mall: { icon: 'shop', glyph: 'shop', category: 'shops', from: 5 },
  park: { icon: 'landmark', glyph: 'park', category: 'parks', from: 2.2 },
};

export interface Pin {
  blip: Blip;
  glyph: Glyph;
  category: Category;
  color: string;
  from: number;
  /** Folded names in both languages. */
  key: string;
  /** Landmark of a district file. */
  landmark?: LandmarkEntry;
}

/** Everything that has a place on the map: the blips of all modules and the built-in places. */
export class Pins {
  readonly blips = new Set<Blip>();
  readonly #pins = new Map<Blip, Pin>();
  /** Grows with every change, so that lists know when to count again. */
  version = 0;

  add(blip: Blip, look?: Partial<PinLook> & { landmark?: LandmarkEntry }): Unsubscribe {
    const category = look?.category ?? OF_ICON[blip.icon];
    this.blips.add(blip);
    this.#pins.set(blip, {
      blip, category, glyph: look?.glyph ?? blip.icon, color: blip.color ?? look?.color ?? colorOf(category), landmark: look?.landmark,
      from: look?.from ?? (category === 'food' || category === 'shops' ? 1.6 : Infinity), key: blip.label ? [...new Set([fold(blip.label.tr), fold(blip.label.en)])].join(' ') : '',
    });
    this.version++;
    return () => {
      this.blips.delete(blip);
      if (this.#pins.delete(blip)) this.version++;
    };
  }

  get all(): Iterable<Pin> {
    return this.#pins.values();
  }

  *findable(): Generator<Findable & { pin: Pin }> {
    for (const pin of this.#pins.values()) {
      if (pin.key && pin.blip.show !== 'radar') yield { key: pin.key, x: pin.blip.position.x, z: pin.blip.position.z, weight: pin.landmark ? 16 : Math.min(9, 2 + pin.from * 0.6), pin };
    }
  }
}
