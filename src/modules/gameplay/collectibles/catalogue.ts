import type { DistrictManifest, LatLon, LocalText } from '@contracts';
import type { CollectibleKind } from '@contracts/ext/collectibles.ts';
import { BEADS, place, TAPES, VIEWS, type Tape } from './places.ts';

export const TOTAL: Readonly<Record<CollectibleKind, number>> = { bead: 100, photo: 50, cassette: 30 };

export interface Item { id: string; kind: CollectibleKind; at: LatLon; /** Metres over the ground. */ y: number; hint: LocalText; tape?: Tape }

/** About 25 m, so a district and the list below do not hide the same thing twice. */
const same = (a: LatLon, b: LatLon): boolean => Math.abs(a[0] - b[0]) < 0.00022 && Math.abs(a[1] - b[1]) < 0.0003;

/**
 * The districts hide things first, our own list fills up. Ids do not depend on the order, and what a save has found stays in the
 * list when new districts arrive.
 */
export function catalogue(districts: Iterable<DistrictManifest>, found: ReadonlySet<string>): Item[] {
  const all = [...districts].sort((a, b) => a.id.localeCompare(b.id));
  const beads = all.flatMap((d) => (d.beads ?? []).map((b, i): Item => ({ id: `bead-${d.id}-${i}`, kind: 'bead', ...b })));
  const views = all.flatMap((d) => (d.places ?? []).filter((p) => p.type === 'viewpoint').map((p): Item => ({ id: `photo-${d.id}-${p.id}`, kind: 'photo', at: p.at, y: 0, hint: p.name })));
  const fill = (kind: CollectibleKind, first: Item[], more: Item[]): Item[] => {
    const own = more.filter((m) => !first.some((f) => same(f.at, m.at))), known = (i: Item): number => Number(found.has(i.id));
    return [...first, ...own].map((item, i) => ({ item, i })).sort((a, b) => known(b.item) - known(a.item) || a.i - b.i).slice(0, TOTAL[kind]).map(({ item }) => item);
  };
  return [
    ...fill('bead', beads, BEADS.map((r, i): Item => ({ id: `bead-${i}`, kind: 'bead', ...place(r) }))),
    ...fill('photo', views, VIEWS.map((r, i): Item => ({ id: `photo-${i}`, kind: 'photo', ...place(r) }))),
    ...fill('cassette', [], TAPES.map(([lat, lon, y, tr, en, title, artist], i): Item => ({ id: `cassette-${i}`, kind: 'cassette', ...place([lat, lon, y, tr, en]), tape: { title, artist } }))),
  ];
}

export interface Reward { count: number; money: number; items?: readonly string[]; text: LocalText }

export const REWARDS: Readonly<Record<CollectibleKind, readonly Reward[]>> = {
  bead: [
    { count: 10, money: 1000, text: { tr: 'Nazar değmez artık', en: 'No evil eye can touch you' } }, { count: 25, money: 3000, text: { tr: 'Boncukçu çırağı', en: 'Bead-maker’s apprentice' } },
    { count: 50, money: 10000, items: ['binoculars'], text: { tr: 'Boncukçu ustası', en: 'Master of beads' } }, { count: 100, money: 50000, items: ['camera'], text: { tr: 'Şehrin gözü sensin', en: 'You are the eye of the city' } },
  ],
  photo: [
    { count: 10, money: 1000, text: { tr: 'Turist değil, seyyah', en: 'No tourist, a traveller' } }, { count: 25, money: 4000, text: { tr: 'Kartpostalcı', en: 'Postcard maker' } }, { count: 50, money: 20000, text: { tr: 'İstanbul albümü tamam', en: 'The Istanbul album is complete' } },
  ],
  cassette: [
    { count: 10, money: 1500, text: { tr: 'Kalemle kaset saran', en: 'Winds tapes with a pencil' } }, { count: 25, money: 6000, text: { tr: 'Plakçının dostu', en: 'Friend of the record shop' } }, { count: 30, money: 15000, text: { tr: 'Bütün arşiv sende', en: 'The whole archive is yours' } },
  ],
};

export const HINT_PRICE: Readonly<Record<CollectibleKind, number>> = { bead: 150, photo: 80, cassette: 200 };
