import type { DistrictStyle, TileBuildings, WorldIndex } from '@contracts';
import type { StyleBook } from './types.ts';

type Profile = 'historic' | 'rowhouses' | 'timber' | 'bazaar' | 'levantine' | 'central' | 'business' | 'avenue' | 'bosphorus' | 'islands' | 'outer' | 'dense' | 'newtown' | 'village';

const WARM = ['#e6d3ae', '#ecdcbc', '#d9bd8f', '#e2c9a2', '#f0e6d0', '#d6a77f', '#cfa98c', '#e9d9c6', '#dcd5c4', '#c9c0ae', '#b9c2bd', '#e3b99a'];
const PAINTED = ['#e6d3ae', '#d98f6a', '#7fa3b0', '#c9685a', '#e3c36f', '#8fae8b', '#d9a7a0', '#efe6d2', '#6f8fa8', '#c98a4e', '#b7c4c9', '#a86f8a', '#5f8f86', '#e9dcc0'];
const FACED = ['#e9dcc2', '#d8cbb0', '#cfd2cf', '#c7b299', '#efe8da', '#b7bcbd', '#dcc3a1', '#e3d6cf', '#a9a59b', '#d9b48f', '#e7e4dc'];
const STONE = ['#e2d5b8', '#d3c4a4', '#cdbfa6', '#e9dfca', '#c4b8a3', '#d8c09a', '#b8ab96', '#c9a98a', '#dcd2c2', '#b5a08b', '#cfd0c6'];
const LIVELY = ['#ead8b2', '#f0dfbe', '#e3b98a', '#d9d6c8', '#cfe0dc', '#b9cbd3', '#eec7a8', '#e2a88c', '#f3ecd9', '#c8d2b4', '#e8c86f', '#d7a5a0', '#9fb6bf', '#dcc9b6'];

/** Defaults for the kinds of neighbourhood found in Istanbul; a district manifest replaces them. */
const PROFILES: Record<Profile, DistrictStyle> = {
  historic: { facades: { apartment: 74, rowhouse: 12, timber: 7, levantine: 4, ottoman: 3 }, palette: WARM, roofs: { hipped: 6, flat: 3, gabled: 1 }, floors: { min: 2, max: 6, typical: 4 }, shopfronts: 0.6, streets: 'mixed', wear: 0.6, greenery: 0.25 },
  rowhouses: { facades: { rowhouse: 62, apartment: 24, timber: 13, informal: 1 }, palette: PAINTED, roofs: { gabled: 5, flat: 3, hipped: 3 }, floors: { min: 2, max: 4, typical: 3 }, shopfronts: 0.5, streets: 'cobble', wear: 0.7, greenery: 0.2 },
  timber: { facades: { timber: 46, apartment: 28, rowhouse: 20, villa: 6 }, palette: PAINTED, roofs: { hipped: 6, gabled: 3, flat: 1 }, floors: { min: 2, max: 4, typical: 3 }, shopfronts: 0.4, streets: 'cobble', wear: 0.5, greenery: 0.6 },
  bazaar: { facades: { levantine: 34, ottoman: 26, apartment: 26, office: 12, rowhouse: 2 }, palette: STONE, roofs: { flat: 5, hipped: 4, metal: 1 }, floors: { min: 2, max: 6, typical: 4 }, shopfronts: 1, streets: 'cobble', wear: 0.75, greenery: 0.05 },
  levantine: { facades: { levantine: 52, apartment: 40, rowhouse: 4, office: 4 }, palette: STONE.concat(WARM), roofs: { flat: 5, hipped: 5 }, floors: { min: 4, max: 7, typical: 5 }, shopfronts: 0.8, streets: 'mixed', wear: 0.5, greenery: 0.2 },
  central: { facades: { apartment: 80, levantine: 9, office: 7, estate: 4 }, palette: WARM.concat(FACED), roofs: { hipped: 6, flat: 4 }, floors: { min: 4, max: 8, typical: 6 }, shopfronts: 0.7, streets: 'asphalt', wear: 0.45, greenery: 0.35 },
  business: { facades: { office: 40, apartment: 34, estate: 16, 'glass-tower': 10 }, palette: FACED, roofs: { flat: 7, hipped: 3 }, floors: { min: 3, max: 14, typical: 6 }, shopfronts: 0.6, streets: 'asphalt', wear: 0.2, greenery: 0.4 },
  avenue: { facades: { apartment: 58, estate: 40, villa: 2 }, palette: FACED, roofs: { hipped: 5, flat: 5 }, floors: { min: 4, max: 14, typical: 8 }, shopfronts: 0.6, streets: 'asphalt', wear: 0.15, greenery: 0.9 },
  bosphorus: { facades: { apartment: 56, villa: 20, timber: 12, estate: 12 }, palette: WARM, roofs: { hipped: 8, flat: 1, gabled: 1 }, floors: { min: 2, max: 5, typical: 3 }, shopfronts: 0.3, streets: 'asphalt', wear: 0.3, greenery: 0.8 },
  islands: { facades: { timber: 60, villa: 26, apartment: 12, rowhouse: 2 }, palette: ['#f4f0e4', '#efe6d0', '#dfe5df', '#e9d3a9', '#c9d6d8', '#d9a79a'], roofs: { hipped: 7, gabled: 3 }, floors: { min: 2, max: 4, typical: 3 }, shopfronts: 0.3, streets: 'asphalt', wear: 0.35, greenery: 1 },
  outer: { facades: { apartment: 84, informal: 6, estate: 8, industrial: 2 }, palette: LIVELY, roofs: { hipped: 6, flat: 4 }, floors: { min: 3, max: 7, typical: 5 }, shopfronts: 0.6, streets: 'asphalt', wear: 0.4, greenery: 0.25 },
  dense: { facades: { apartment: 88, informal: 9, estate: 3 }, palette: LIVELY, roofs: { hipped: 5, flat: 5 }, floors: { min: 3, max: 7, typical: 5 }, shopfronts: 0.8, streets: 'asphalt', wear: 0.55, greenery: 0.1 },
  newtown: { facades: { estate: 72, apartment: 22, office: 4, villa: 2 }, palette: FACED.concat(LIVELY), roofs: { flat: 6, hipped: 4 }, floors: { min: 4, max: 16, typical: 9 }, shopfronts: 0.4, streets: 'asphalt', wear: 0.1, greenery: 0.6 },
  village: { facades: { villa: 42, apartment: 34, informal: 22, timber: 2 }, palette: LIVELY, roofs: { hipped: 6, gabled: 3, flat: 1 }, floors: { min: 1, max: 4, typical: 2 }, shopfronts: 0.2, streets: 'asphalt', wear: 0.4, greenery: 0.8 },
};

const MUNICIPALITY: Record<string, Profile> = {
  Adalar: 'islands', Arnavutköy: 'village', Ataşehir: 'newtown', Avcılar: 'outer', Bahçelievler: 'dense', Bakırköy: 'avenue', Bayrampaşa: 'dense', Bağcılar: 'dense', Başakşehir: 'newtown', Beykoz: 'bosphorus',
  Beylikdüzü: 'newtown', Beyoğlu: 'levantine', Beşiktaş: 'central', Büyükçekmece: 'newtown', Çatalca: 'village', Çekmeköy: 'newtown', Esenler: 'dense', Esenyurt: 'newtown', Eyüpsultan: 'outer', Fatih: 'historic',
  Gaziosmanpaşa: 'dense', Güngören: 'dense', Kadıköy: 'central', Kâğıthane: 'outer', Kartal: 'outer', Küçükçekmece: 'dense', Maltepe: 'outer', Pendik: 'outer', Sancaktepe: 'outer', Sarıyer: 'bosphorus',
  Silivri: 'village', Sultanbeyli: 'outer', Sultangazi: 'dense', Şile: 'village', Şişli: 'central', Tuzla: 'outer', Ümraniye: 'outer', Üsküdar: 'outer', Zeytinburnu: 'dense',
};

/** Neighbourhoods that differ from the rest of their municipality. */
const NEIGHBOURHOOD: Partial<Record<Profile, readonly string[]>> = {
  rowhouses: ['Fatih/Balat', 'Fatih/Ayvansaray', 'Fatih/Cibali', 'Fatih/Yavuz Sultan Selim', 'Beyoğlu/Yenişehir', 'Beyoğlu/Çukur', 'Beyoğlu/Bostan', 'Beyoğlu/Bülbül', 'Beyoğlu/Keçeci Piri'],
  timber: ['Fatih/Zeyrek', 'Fatih/Süleymaniye', 'Fatih/Cankurtaran', 'Fatih/Hoca Gıyasettin', 'Fatih/Sultan Ahmet', 'Fatih/Küçük Ayasofya', 'Üsküdar/Kuzguncuk', 'Üsküdar/Kandilli', 'Üsküdar/Çengelköy', 'Üsküdar/Beylerbeyi', 'Beşiktaş/Arnavutköy', 'Beşiktaş/Kuruçeşme'],
  bazaar: ['Fatih/Rüstempaşa', 'Fatih/Tahtakale', 'Fatih/Mercan', 'Fatih/Taya Hatun', 'Fatih/Beyazıt', 'Fatih/Sururi', 'Fatih/Hobyar', 'Fatih/Hocapaşa', 'Fatih/Sarıdemir', 'Fatih/Mimar Kemalettin', 'Fatih/Molla Fenari', 'Fatih/Alemdar', 'Fatih/Binbirdirek', 'Beyoğlu/Arap Cami', 'Beyoğlu/Emekyemez'],
  levantine: ['Şişli/Harbiye', 'Şişli/Teşvikiye', 'Şişli/Meşrutiyet', 'Şişli/Ergenekon', 'Şişli/Bozkurt', 'Şişli/Cumhuriyet'],
  central: ['Üsküdar/Mimar Sinan', 'Üsküdar/Aziz Mahmut Hüdayi', 'Üsküdar/Ahmediye', 'Üsküdar/Zeynep Kamil', 'Üsküdar/Selimiye', 'Beyoğlu/Cihangir', 'Beyoğlu/Gümüşsuyu', 'Beyoğlu/Ömer Avni', 'Bakırköy/Zeytinlik'],
  business: ['Şişli/Esentepe', 'Şişli/Mecidiyeköy', 'Beşiktaş/Levent', 'Beşiktaş/Levazım', 'Sarıyer/Maslak', 'Sarıyer/Huzur', 'Sarıyer/Ayazağa', 'Kadıköy/Kozyatağı', 'Ataşehir/Barbaros'],
  avenue: ['Kadıköy/Caddebostan', 'Kadıköy/Suadiye', 'Kadıköy/Bostancı', 'Kadıköy/Göztepe', 'Kadıköy/Erenköy', 'Kadıköy/Fenerbahçe', 'Kadıköy/Feneryolu', 'Kadıköy/Zühtüpaşa', 'Kadıköy/Sahrayıcedit', 'Kadıköy/19 Mayıs'],
  bosphorus: ['Beşiktaş/Bebek', 'Beşiktaş/Etiler', 'Beşiktaş/Ulus', 'Üsküdar/Küçük Çamlıca', 'Üsküdar/Kısıklı', 'Üsküdar/Burhaniye', 'Üsküdar/Kuleli', 'Üsküdar/Küçüksu'],
};

const BY_NAME = new Map(Object.entries(NEIGHBOURHOOD).flatMap(([profile, names]) => names.map((n) => [n, profile as Profile] as const)));

/** Building style of a neighbourhood nobody has described in a district manifest. */
export function defaultDistrictStyle(municipality: string, name: string): DistrictStyle {
  return PROFILES[BY_NAME.get(`${municipality}/${name.replace(/ Mahallesi$/, '')}`) ?? MUNICIPALITY[municipality] ?? 'outer'];
}

/**
 * Style of every neighbourhood of a tile, ready to be sent to a worker. `districts` is `TileSource.districts`; it wins
 * over the defaults.
 */
export function styleBook(b: Pick<TileBuildings, 'neighbourhood'>, districts: Readonly<Record<number, { style: DistrictStyle }>>, neighbourhoods: WorldIndex['neighbourhoods']): StyleBook {
  const out: Record<number, DistrictStyle> = {};
  for (const n of new Set(b.neighbourhood)) out[n] = districts[n]?.style ?? defaultDistrictStyle(neighbourhoods[n]?.municipality ?? '', neighbourhoods[n]?.name ?? '');
  return out;
}
