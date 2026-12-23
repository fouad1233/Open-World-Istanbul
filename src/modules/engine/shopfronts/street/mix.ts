/** Which trades fill the shops the map does not know, by character of the quarter. */

type Weights = Readonly<Record<string, number>>;

/** Found in every quarter of the city. */
const EVERYDAY: Weights = {
  'corner-shop': 9, barber: 8, electronics: 6, clothes: 8, 'kebab-house': 6, bakery: 4, butcher: 3.5, greengrocer: 4.5, pharmacy: 3.5, hardware: 6, 'estate-agent': 4, 'tea-house': 4, patisserie: 3, 'lahmacun-pide': 3, eatery: 3,
  'dried-fruit-spices': 2.5, 'dry-cleaner': 2.5, tailor: 2.5, curtains: 3, optician: 2, shoes: 3, haberdashery: 2, cosmetics: 2, appliances: 2.5, bank: 1.5, 'snack-bar': 1.5, florist: 1.2, jeweller: 1.6, supermarket: 1.5, bookshop: 1.5,
  lottery: 1, 'borek-shop': 1.5, 'coffee-house': 2, 'repair-garage': 1.5, 'toys-party': 0.8,
};
const QUARTERS: Readonly<Record<string, Weights>> = {
  /** Wholesale streets behind the bazaars. */
  bazaar: {
    hardware: 12, haberdashery: 10, 'wholesale-bags': 9, packaging: 9, 'toys-party': 9, 'dried-fruit-spices': 9, clothes: 8, jeweller: 7, curtains: 6, shoes: 5, 'kebab-house': 4, 'tea-house': 3, eatery: 4, appliances: 5, 'lokum-shop': 3, 'carpets-souvenirs': 3,
    cosmetics: 4, bank: 1.5, exchange: 2, 'snack-bar': 1.5, bookshop: 2,
  },
  tourist: {
    'carpets-souvenirs': 16, 'lokum-shop': 8, 'kebab-house': 7, eatery: 5, 'coffee-house': 6, jeweller: 6, travel: 7, exchange: 4, hotel: 5, 'corner-shop': 5, 'dried-fruit-spices': 5, 'ice-cream': 2, clothes: 3, patisserie: 3, pharmacy: 1.5, 'fish-restaurant': 2, 'tea-garden': 2,
  },
  night: {
    meyhane: 13, 'coffee-house': 10, clothes: 11, 'kebab-house': 8, 'snack-bar': 5, bookshop: 5, 'music-shop': 5, 'carpets-souvenirs': 5, barber: 5, shoes: 4, 'lokum-shop': 4, exchange: 3, patisserie: 4, 'corner-shop': 5, electronics: 3, hotel: 4, 'kokorec-shop': 3, cosmetics: 3, jeweller: 2.5, optician: 2, pharmacy: 1.5, 'ice-cream': 2, eatery: 3,
  },
  chic: {
    clothes: 26, 'coffee-house': 12, jeweller: 7, shoes: 8, patisserie: 6, optician: 6, cosmetics: 5, bank: 5, florist: 3, curtains: 4, barber: 5, 'estate-agent': 3, pharmacy: 3, 'corner-shop': 2.5, 'fish-restaurant': 1.5, eatery: 3, 'kebab-house': 2, electronics: 2, 'ice-cream': 2, bookshop: 2, 'dry-cleaner': 2,
  },
  market: {
    'coffee-house': 9, fishmonger: 5, greengrocer: 6, 'dried-fruit-spices': 6, meyhane: 7, clothes: 8, bookshop: 5, butcher: 3, bakery: 3, 'borek-shop': 3, patisserie: 4, 'lokum-shop': 3, 'kebab-house': 6, 'fish-restaurant': 3, barber: 5, electronics: 3, shoes: 4, 'corner-shop': 5, jeweller: 3, optician: 2, pharmacy: 2, 'music-shop': 2, cosmetics: 3,
    tailor: 2, florist: 2, 'kokorec-shop': 1.5, 'dry-cleaner': 1,
  },
  workshop: { 'repair-garage': 26, hardware: 12, appliances: 6, 'tea-house': 6, 'corner-shop': 6, eatery: 4, 'kebab-house': 4, barber: 4, packaging: 4, curtains: 4, bakery: 2, electronics: 2, tailor: 3, 'estate-agent': 2 },
};

/** First match wins; texts are in lower case. */
const WHERE: ReadonlyArray<readonly [quarter: keyof typeof QUARTERS, places: RegExp]> = [
  ['bazaar', /rüstempaşa|tahtakale|hobyar|mercan|beyazıt|tayahatun|molla fenari|mimar hayrettin|sururi|şehsuvar bey|süleymaniye|sarıdemir|laleli/],
  ['tourist', /alemdar|binbirdirek|cankurtaran|sultanahmet|hocapaşa|küçükayasofya|şahkulu|bereketzade|müeyyetzade|balat|ortaköy/],
  ['workshop', /bülbül|kalyoncu kulluğu|yenişehir|bostan|çukur mah|sanayi|maslak|ikitelli|keçeci piri|perşembe|arap cami|emekyemez|yahya kahya/],
  ['night', /hüseyinağa|kuloğlu|şehit muhtar|katip mustafa|kocatepe|gümüşsuyu|asmalı|evliya çelebi|tomtom|cihangir|kılıçali|kemankeş|firuzağa|çatma mescit|kamer hatun|istiklal/],
  ['chic', /teşvikiye|harbiye|halaskargazi|meşrutiyet|nişantaşı|caddebostan|suadiye|erenköy|göztepe|fenerbahçe|bebek|etiler|levent|arnavutköy|yeşilköy|moda|florya|akat/],
  ['market', /osmanağa|caferağa|rasimpaşa|sinanpaşa|türkali|mimar sinan mah|valide-i atik|çarşı|kumkapı|samatya/],
];

const DAILY = Object.entries(EVERYDAY), TABLES = new Map(Object.entries(QUARTERS).map(([id, w]) => {
  // A tenth of the shops serves the neighbours everywhere.
  const all = new Map(Object.entries(w)), own = Object.values(w).reduce((a, b) => a + b, 0), daily = DAILY.reduce((a, [, v]) => a + v, 0);
  for (const [trade, v] of DAILY) all.set(trade, (all.get(trade) ?? 0) + (v / daily) * own * 0.12);
  return [id, [...all]] as const;
}));

export function quarterOf(place: string): string {
  const name = place.toLocaleLowerCase('tr');
  return WHERE.find(([, places]) => places.test(name))?.[0] ?? 'everyday';
}

/** Trade for the random number `r`; `skip` = trades that would repeat the neighbour, `filter` narrows the choice. */
export function pickTrade(quarter: string, r: number, skip: ReadonlySet<string>, filter?: (trade: string) => boolean): string {
  const list = (TABLES.get(quarter) ?? DAILY).filter(([id]) => !skip.has(id) && (!filter || filter(id)));
  let left = r * list.reduce((sum, [, w]) => sum + w, 0);
  for (const [id, w] of list) if ((left -= w) <= 0) return id;
  return list.at(-1)?.[0] ?? 'corner-shop';
}
