import type { PoiRecord, ShopType } from '@contracts';
import type { ShopIdentity } from '@contracts/ext/shops.ts';
import { hash2, hash32 } from '@core/math/rng.ts';

const MEN = ['Hasan', 'Mustafa', 'İbrahim', 'Yusuf', 'Kemal', 'Orhan', 'Cemal', 'Rıza', 'Nuri', 'Salih', 'Metin', 'Erol', 'Ferit', 'Tuncay', 'Bekir', 'Halil', 'Sinan', 'Yaşar', 'Agop', 'Niko', 'Baran', 'Kadir', 'Zeki', 'Vedat', 'İsmail', 'Selim', 'Cevat', 'Burhan'];
const WOMEN = ['Ayşe', 'Fatma', 'Emine', 'Zeynep', 'Hatice', 'Nermin', 'Sevim', 'Gülten', 'Meryem', 'Leyla', 'Nuray', 'Songül', 'Eleni', 'Şükran', 'Perihan', 'Dilek'];
const TITLES = new Set(['Usta', 'Dede', 'Hanım', 'Abla', 'Baba', 'Amca', 'Teyze', 'Dayı', 'Reis', 'Efendi', 'Bey', 'Kaptan']);
const FEMALE = new Set([...WOMEN, 'Gülizar', 'Bahriye', 'Nazmiye', 'Pembe', 'Serpil', 'Belgin', 'Nurten', 'Melahat', 'Şefika', 'Despina', 'Zehra', 'Gülsüm']);
/** What a company adds to the name of its founder. */
const COMPANY = new Set(['Market', 'Denizcilik', 'Yat', 'Tasarruf', 'Sütü', 'Tanesi']);
/** `Kasap Ekrem`, `Midyeci Azad`: a trade followed by the name of the man. */
const TRADE = /^(?!İkinci|Üçüncü|Şalgamcı|Gece)(\p{L}+[cç][iıuü]|Bakkal|Kasap|Manav|Berber|Kuaför|Sahaf|Terzi|Kaptan|Sarraf|Aktar|Nalbur|Bluetooth)$/u;

/** Who stands behind the counter: the person on the sign, otherwise somebody the number decides. */
export function ownerOf(name: string, craft: boolean, r: number): string {
  const words = name.split(' '), last = words.at(-1)!, polite = (first: string): string => (FEMALE.has(first.split(' ')[0]!) ? 'Hanım' : craft ? 'Usta' : 'Bey');
  if (words.length > 1 && TITLES.has(last)) return `${words.at(-2)} ${last}`;
  if (words.length > 1 && TRADE.test(words[0]!)) {
    const rest = words.slice(1).filter((w) => !COMPANY.has(w)).join(' ');
    if (rest) return `${rest} ${words[0] === 'Kaptan' ? 'Kaptan' : polite(rest)}`;
  }
  const people = r < 0.72 ? MEN : WOMEN, first = people[Math.floor(((r * 997) % 1) * people.length)]!;
  return `${first} ${polite(first)}`;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Which place is which shop. Pure: the same id and type give the same answer in every session. */
export class Names {
  readonly #types: ReadonlyMap<string, ShopType>;
  readonly #byPlace = new Map<string, Array<{ type: ShopType; share: number }>>();

  constructor(types: ReadonlyMap<string, ShopType>) {
    this.#types = types;
    for (const type of [...types.values()].sort((a, b) => (a.id < b.id ? -1 : 1))) for (const place of type.poiTypes) {
      const list = this.#byPlace.get(place) ?? [];
      list.push({ type, share: type.share?.[place] ?? 1 });
      this.#byPlace.set(place, list);
    }
  }

  /** Types of places on the map that are shops. */
  get places(): ReadonlySet<string> {
    return new Set(this.#byPlace.keys());
  }

  identify(poi: Pick<PoiRecord, 'id' | 'type'>): ShopIdentity | null {
    const list = this.#byPlace.get(poi.type);
    if (!list) return null;
    // Places of one tile are numbered in a row: a step without a common divisor keeps neighbours from sharing a name.
    const tile = Math.floor(poi.id / 65536), n = poi.id % 65536;
    let r = hash2(tile, n, 7) * list.reduce((sum, e) => sum + e.share, 0);
    const { type } = list.find((e) => (r -= e.share) < 0) ?? list[0]!;
    const size = type.names.length, step = [11, 7, 5, 3, 1].find((s) => gcd(s, size) === 1)!;
    return this.#card(type, (Math.floor(hash2(tile, hash32(type.id), 3) * size) + n * step) % size, hash2(n, tile, 11));
  }

  /** Stalls and places of the district files, known by a name instead of a number. */
  invent(typeId: string, key: string): ShopIdentity {
    const type = this.#types.get(typeId)!, h = hash32(key);
    return this.#card(type, h % type.names.length, hash2(h, 1, 11));
  }

  #card(type: ShopType, index: number, r: number): ShopIdentity {
    const name = type.names[index]!;
    return { type: type.id, name, owner: ownerOf(name, type.craft ?? false, r), sign: type.sign };
  }
}
