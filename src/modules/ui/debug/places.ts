import type { LatLon } from '@contracts';

/** Reading what somebody typed into the teleport box. No DOM, tested. */

export interface Place {
  name: string;
  /** District or kind, for telling equal names apart. */
  about: string;
  at: LatLon;
}

/** Lower case without Turkish marks: `Kız Kulesi`, `KIZ KULESİ` and `kiz kulesi` are the same. */
export function fold(text: string): string {
  return text.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

/** `41.0256, 28.9741`, `41.0256 28.9741`, also from a map link or with `°N`. Null when it is not a place on Earth near here. */
export function parseLatLon(text: string): LatLon | null {
  const numbers = [...text.matchAll(/-?\d{1,3}\.\d+|-?\d{1,3}(?=\s*[°,;\s]|$)/g)].map((m) => Number(m[0]));
  for (let i = 0; i + 1 < numbers.length; i++) {
    const lat = numbers[i]!, lon = numbers[i + 1]!;
    if (lat > 35 && lat < 43 && lon > 25 && lon < 45) return [lat, lon];
  }
  return null;
}

/** Best matches first: whole name, beginning of the name, beginning of a word, anywhere. */
export function findPlaces(query: string, places: readonly Place[], limit = 7): Place[] {
  const q = fold(query);
  if (!q) return [];
  const rank = (p: Place): number => {
    const name = fold(p.name);
    if (name === q) return 0;
    if (name.startsWith(q)) return 1;
    if (name.includes(` ${q}`)) return 2;
    return name.includes(q) ? 3 : fold(p.about).startsWith(q) ? 4 : 9;
  };
  return places.map((p) => ({ p, r: rank(p) })).filter((x) => x.r < 9).sort((a, b) => a.r - b.r || a.p.name.length - b.p.name.length).slice(0, limit).map((x) => x.p);
}
