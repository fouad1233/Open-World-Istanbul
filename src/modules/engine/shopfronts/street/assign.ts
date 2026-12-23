/** Which shop stands in which slot. Pure and the same in every worker: fronts, signs and goods all ask here. */
import type { TileData } from '@contracts';
import type { ShopCard, ShopfrontInput } from '@contracts/ext/shopfronts.ts';
import { hash2 } from '@core/math/rng.ts';
import { storefrontSlots, type StorefrontSlot } from '@kit/facade/index.ts';
import { pickTrade, quarterOf } from './mix.ts';
import { LOOKS, STREET_TRADES, type Font, type Pair, type StreetTrade, type TradeLook } from './trades.ts';

export interface Shop {
  slot: StorefrontSlot;
  building: number;
  /** Id of the shop type or of the street trade; `vacant` = closed for good. */
  trade: string;
  look: TradeLook;
  name: string;
  board: Pair;
  font: Font;
  opens: number;
  closes: number;
  /** Middle of the door from the middle of the front, metres to the right seen from outside. */
  door: number;
  /** Slots its sign spans; 0 = belongs to the shop on the left. */
  span: number;
  seed: number;
  /** Known to the map: the `shops` module opens its door. */
  mapped: boolean;
  terrace: boolean;
}

const FOOD = new Set(['kebab-house', 'eatery', 'coffee-house', 'patisserie', 'tea-house', 'lahmacun-pide', 'meyhane', 'fish-restaurant', 'tea-garden', 'borek-shop', 'snack-bar', 'meatball-shop', 'ice-cream', 'kokorec-shop', 'lokum-shop', 'bakery']);
/** Trades that like to take two fronts. */
const WIDE: Readonly<Record<string, number>> = { supermarket: 1, bank: 0.8, 'fish-restaurant': 0.7, eatery: 0.4, 'kebab-house': 0.35, patisserie: 0.4, clothes: 0.25, 'car-dealer': 1, 'carpets-souvenirs': 0.25, 'coffee-house': 0.25, 'corner-shop': 0.15, hardware: 0.2 };
/** An empty shop: shutter down, faded board. */
const VACANT: TradeLook = { theme: 'vacant', words: ['KİRALIK', 'DEVREN KİRALIK', 'SATILIK DÜKKÂN'] };
const PLAIN: TradeLook = { theme: 'market', words: [] };

const TRADE_OF_PLACE = new Map(STREET_TRADES.flatMap((t) => (t.places ?? []).map((p) => [p, t] as const)));

/** Unit vector to the right along the front, seen from outside. */
export const rightOf = (yaw: number): readonly [number, number] => [-Math.cos(yaw), Math.sin(yaw)];

export function assignShops(tile: TileData, { source, styles, places, cards, mapped }: Pick<ShopfrontInput, 'styles' | 'places' | 'cards' | 'mapped'> & { source: Pick<ShopfrontInput['source'], 'overrides'> }): Shop[] {
  const types = new Map(cards.map((c) => [c.id, c])), trades = new Map(STREET_TRADES.map((t) => [t.id, t])), byBuilding = new Map<number, Array<{ poi: number; type: string; name: string }>>();
  const wanted = (i: number, type: string, name: string): void => {
    const b = tile.pois[i]!.building, list = byBuilding.get(b);
    if (b < 0) return;
    if (list) list.push({ poi: i, type, name });
    else byBuilding.set(b, [{ poi: i, type, name }]);
  };
  for (const m of mapped) wanted(m.poi, m.type, m.name);
  tile.pois.forEach((p, i) => {
    const trade = TRADE_OF_PLACE.get(p.type);
    if (trade) wanted(i, trade.id, trade.names[Math.floor(hash2(p.id, 1, 5) * trade.names.length)]!);
  });

  const out: Shop[] = [], known = (id: string): boolean => types.has(id) || trades.has(id);
  let lastNames: string[] = [];
  for (let b = 0; b < tile.buildings.count; b++) {
    const slots = storefrontSlots(tile, b, styles, source.overrides);
    if (!slots.length) continue;
    const quarter = quarterOf(places[tile.buildings.neighbourhood[b]!] ?? ''), taken = matchPlaces(tile, slots, byBuilding.get(b) ?? []);
    let before = '';
    for (let s = 0; s < slots.length; s++) {
      const slot = slots[s]!, seed = Math.floor(hash2(tile.buildings.osm[b]! % 1e6, s * 131 + slot.edge, 41) * 1e6), r = (k: number): number => hash2(seed, k, 17), place = taken.get(s), next = slots[s + 1];
      if (!place && slot.kind === 'shutter' && r(1) < 0.75) {
        out.push({ slot, building: b, trade: 'vacant', look: VACANT, name: '', board: r(2) < 0.5 ? ['#b9b4aa', '#8c867b'] : ['#8f9699', '#6d7376'], font: 'sans', opens: 0, closes: 0, door: 0, span: 1, seed, mapped: false, terrace: false });
        before = '';
        continue;
      }
      const skip = new Set([before]), cafe = slot.kind === 'cafe';
      // Traders of one kind like to sit side by side in the bazaar.
      const id = place?.type ?? (quarter === 'bazaar' && before && r(3) < 0.3 && known(before) ? before : pickTrade(quarter, r(4), quarter === 'bazaar' ? new Set() : skip, (t) => known(t) && (!cafe || FOOD.has(t))));
      const card: ShopCard | StreetTrade | undefined = types.get(id) ?? trades.get(id), look = LOOKS[id] ?? trades.get(id) ?? PLAIN;
      if (!card) continue;
      let name = place?.name ?? '';
      for (let k = 0; !name || (!place && k < 6 && lastNames.includes(name)); k++) name = card.names[Math.floor(r(5 + k) * card.names.length)] ?? 'Dükkân';
      lastNames = [...lastNames.slice(-24), name];
      const own: Pair[] = 'sign' in card ? [[card.sign.background, card.sign.color]] : [], boards = [...own, ...(look.boards ?? [])], fonts: readonly Font[] = look.fonts ?? ('sign' in card ? [card.sign.font, card.sign.font, 'sans', 'display'] : ['sans', 'display', 'sans', 'serif']);
      const free = Math.max(0, slot.width / 2 - 0.62), door = place ? clamp(place.along, -free, free) : (r(12) < 0.4 ? -1 : r(12) < 0.8 ? 1 : 0) * free * 0.96;
      const wide = next && next.edge === slot.edge && next.index === slot.index + 1 && !taken.has(s + 1) && next.kind !== 'shutter' && r(13) < (WIDE[id] ?? 0);
      const late = (r(14) - 0.5) * 1.1, always = card.closes - card.opens >= 24;
      const shop: Shop = {
        slot, building: b, trade: id, look, name, board: boards[Math.floor(r(15) * boards.length)] ?? ['#ffffff', '#222222'], font: fonts[Math.floor(r(16) * fonts.length)]!, opens: always ? 0 : card.opens + late * 0.5, closes: always ? 24 : (card.closes + late + 24) % 24,
        door, span: wide ? 2 : 1, seed, mapped: place !== undefined, terrace: 'terrace' in card && card.terrace && place !== undefined,
      };
      out.push(shop);
      if (wide) out.push({ ...shop, slot: slots[++s]!, span: 0, door: free * 0.96, seed: seed + 7, mapped: false });
      before = id;
    }
  }
  return out;
}

const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));

/** Closest pairs first; a place without a front within 9 m stays without a sign. */
function matchPlaces(tile: TileData, slots: readonly StorefrontSlot[], wishes: ReadonlyArray<{ poi: number; type: string; name: string }>): Map<number, { type: string; name: string; along: number }> {
  const pairs: Array<{ d: number; s: number; w: number; along: number }> = [];
  wishes.forEach((wish, w) => {
    const p = tile.pois[wish.poi]!, x = p.x - tile.x, z = p.z - tile.z;
    slots.forEach((slot, s) => {
      const d = Math.hypot(slot.x - x, slot.z - z), [tx, tz] = rightOf(slot.yaw);
      if (d < 9) pairs.push({ d, s, w, along: (x - slot.x) * tx + (z - slot.z) * tz });
    });
  });
  const out = new Map<number, { type: string; name: string; along: number }>(), done = new Set<number>();
  for (const { s, w, along } of pairs.sort((a, b) => a.d - b.d || a.w - b.w)) {
    if (out.has(s) || done.has(w)) continue;
    done.add(w);
    out.set(s, { type: wishes[w]!.type, name: wishes[w]!.name, along });
  }
  return out;
}
