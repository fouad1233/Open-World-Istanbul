/** Places that belong on the big map wherever the player is. `data/<world>.json` holds them for the whole city. */
export const PLACE_KINDS = ['hospital', 'police', 'fire', 'pier', 'station', 'museum', 'stadium', 'university', 'mall', 'sight', 'viewpoint', 'marina', 'theatre', 'mosque', 'church', 'synagogue', 'market', 'library', 'hall', 'park'] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

export interface PlaceFile {
  kinds: string[];
  /** Index into `kinds`, x, z, name (may be empty). */
  places: Array<[number, number, number, string]>;
}

const BY_TYPE: Readonly<Record<string, PlaceKind>> = {
  'amenity.hospital': 'hospital', 'amenity.police': 'police', 'amenity.fire_station': 'fire', 'amenity.ferry_terminal': 'pier',
  'railway.station': 'station', 'tourism.museum': 'museum', 'leisure.stadium': 'stadium', 'amenity.university': 'university', 'shop.mall': 'mall',
  'tourism.attraction': 'sight', 'tourism.viewpoint': 'viewpoint', 'leisure.marina': 'marina', 'amenity.theatre': 'theatre',
  'amenity.marketplace': 'market', 'amenity.library': 'library', 'amenity.townhall': 'hall', 'leisure.park': 'park', 'tourism.aquarium': 'sight', 'tourism.zoo': 'sight',
  'tourism.theme_park': 'sight', 'historic.castle': 'sight', 'historic.monument': 'sight', 'historic.archaeological_site': 'sight',
};
/** Without a name these still tell the player something. */
const NAMELESS: ReadonlySet<PlaceKind> = new Set(['hospital', 'police', 'fire', 'pier']);

/** OSM type and name of a point -> kind of place, null for everything the big map leaves out. */
export function placeKind(type: string, name?: string): PlaceKind | null {
  if (type === 'amenity.place_of_worship') {
    if (!name) return null;
    if (/kilise|church|manast[ıi]r|ayazma|şapel|katedral/i.test(name)) return 'church';
    if (/sinagog|synagogue|havra/i.test(name)) return 'synagogue';
    return /cami|mescid/i.test(name) ? 'mosque' : null;
  }
  const kind = BY_TYPE[type] ?? null;
  return kind && (name || NAMELESS.has(kind)) ? kind : null;
}
