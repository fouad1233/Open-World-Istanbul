/** What stands where, as data. Change the look of the streets here. */
import type { DistrictStyle, RoadClass } from '@contracts';

/** Character of a quarter, derived from its district style or, without one, from its municipality. */
export type Quarter = 'ottoman' | 'levantine' | 'dense' | 'modern';

const BY_MUNICIPALITY: Record<string, Quarter> = {
  Fatih: 'ottoman', Beyoğlu: 'levantine', Adalar: 'ottoman', Şişli: 'dense', Beşiktaş: 'modern', Kadıköy: 'modern', Sarıyer: 'modern', Üsküdar: 'dense',
  Bakırköy: 'modern', Ataşehir: 'modern', Zeytinburnu: 'dense', Eyüpsultan: 'dense', Maltepe: 'modern', Kartal: 'modern',
};

export function quarterOf(style: DistrictStyle | undefined, municipality: string | undefined): Quarter {
  if (!style) return BY_MUNICIPALITY[municipality ?? ''] ?? 'dense';
  const f = style.facades, sum = (...ids: Array<keyof typeof f>): number => ids.reduce((n, id) => n + (f[id] ?? 0), 0);
  const scores: Array<[Quarter, number]> = [
    ['ottoman', sum('timber', 'ottoman', 'rowhouse', 'yali')], ['levantine', sum('levantine', 'church')],
    ['modern', sum('office', 'glass-tower', 'estate', 'villa', 'mall')], ['dense', sum('apartment', 'informal', 'industrial')],
  ];
  return scores.sort((a, b) => b[1] - a[1])[0]![0];
}

/** Lamp of side streets and squares. */
export const OLD_LAMP: Record<Quarter, string> = { ottoman: 'lamp-sultanahmet', levantine: 'lamp-istiklal', dense: 'lamp-park', modern: 'lamp-park' };
export const LANE_LAMP: Record<Quarter, string> = { ottoman: 'lamp-istiklal-single', levantine: 'lamp-istiklal-single', dense: '@lamp-street', modern: '@lamp-street' };
export const WALL_LAMP: Record<Quarter, string> = { ottoman: 'lamp-wall', levantine: 'lamp-wall', dense: 'lamp-wall-shade', modern: 'lamp-wall-shade' };
export const BENCH: Record<Quarter, string> = { ottoman: 'bench-iron-green', levantine: 'bench-iron', dense: 'bench-painted', modern: 'bench-flat' };
export const BOLLARD: Record<Quarter, readonly string[]> = {
  ottoman: ['bollard-iron', 'bollard-stone', 'bollard-iron'], levantine: ['bollard-iron', 'bollard-steel'],
  dense: ['bollard-steel', 'bollard-plastic', 'bollard-iron', 'bollard-ball'], modern: ['bollard-steel', 'bollard-steel', 'bollard-ball'],
};

/** Kind of street as the furniture sees it. */
export type Walkway = 'major' | 'minor' | 'foot';
export const WALKWAY: Partial<Record<RoadClass, Walkway>> = {
  primary: 'major', secondary: 'major', tertiary: 'major', residential: 'minor', living: 'minor', service: 'minor', pedestrian: 'foot',
};

export interface Rule {
  /** One of these is chosen. */
  kinds: readonly string[];
  /** How many stand along 100 m of one side of the street. */
  per100: Partial<Record<Walkway, number>>;
  /** At the kerb or at the wall. In a street without cars the kerb row stands 2.4 m from the walls. */
  row: 'kerb' | 'wall';
  /** Direction of the front; `along` = one of both directions of the street. */
  face: 'street' | 'walls' | 'along' | 'any';
  /** Metres to the next one of the same rule. */
  gap: number;
  quarters?: readonly Quarter[];
  /** Only in front of shops (`true`), or never there (`false`). */
  shops?: boolean;
  /** Repeats along the street. */
  group?: { count: readonly [number, number]; step: number };
  /** Needed for the look of the street at any density. */
  basic?: boolean;
}

const OLD = ['ottoman', 'levantine'] as const;

export const RULES: readonly Rule[] = [
  { kinds: ['bin-litter', 'bin-litter', 'bin-square'], per100: { major: 2.4, minor: 0.9, foot: 3 }, row: 'kerb', face: 'walls', gap: 24, basic: true },
  { kinds: ['waste-container', 'waste-container', 'waste-container#3'], per100: { minor: 1.5, major: 0.3 }, row: 'kerb', face: 'walls', gap: 55, basic: true, group: { count: [1, 2], step: 1.75 } },
  { kinds: ['rubbish-bags', 'rubbish-bags#2'], per100: { minor: 0.8 }, row: 'kerb', face: 'any', gap: 40 },
  { kinds: ['recycling-glass', 'recycling-plastic', 'recycling-paper', 'bottle-cage'], per100: { major: 0.35, minor: 0.25 }, row: 'kerb', face: 'walls', gap: 90 },
  { kinds: ['@bench'], per100: { major: 1, foot: 2.6 }, row: 'kerb', face: 'walls', gap: 14 },
  { kinds: ['tub-round', 'tub-round#2'], per100: { major: 0.7, foot: 2.4 }, row: 'kerb', face: 'any', gap: 9, quarters: ['modern', 'levantine'], group: { count: [1, 3], step: 3.2 } },
  { kinds: ['tub-wood', 'tub-olive'], per100: { minor: 0.9, foot: 2 }, row: 'wall', face: 'street', gap: 12, shops: true, group: { count: [1, 2], step: 2.6 } },
  { kinds: ['tub-concrete'], per100: { major: 0.8, minor: 0.4, foot: 1 }, row: 'kerb', face: 'street', gap: 16, quarters: ['dense', 'modern'], group: { count: [2, 4], step: 2.6 } },
  { kinds: ['junction-cabinet', 'junction-cabinet-small', 'junction-cabinet'], per100: { major: 0.8, minor: 0.7 }, row: 'wall', face: 'street', gap: 45, shops: false, basic: true },
  { kinds: ['transformer'], per100: { major: 0.12, minor: 0.12 }, row: 'wall', face: 'street', gap: 200 },
  { kinds: ['advert-column'], per100: { major: 0.25, foot: 0.5 }, row: 'kerb', face: 'any', gap: 120 },
  { kinds: ['city-light', 'city-light#1', 'city-light#2', 'city-light#3'], per100: { major: 0.6, foot: 0.3 }, row: 'kerb', face: 'along', gap: 70 },
  { kinds: ['post-box'], per100: { major: 0.12, foot: 0.3 }, row: 'wall', face: 'street', gap: 220 },
  { kinds: ['phone-hood', 'phone-booth'], per100: { major: 0.14, foot: 0.35 }, row: 'wall', face: 'street', gap: 180 },
  { kinds: ['parking-meter'], per100: { minor: 0.3 }, row: 'kerb', face: 'walls', gap: 90, quarters: ['modern', 'levantine'] },
  { kinds: ['e-scooter', 'e-scooter#1', 'e-scooter-fallen'], per100: { major: 0.8, foot: 0.7, minor: 0.12 }, row: 'kerb', face: 'any', gap: 50, group: { count: [1, 4], step: 0.85 } },
  { kinds: ['bicycle'], per100: { minor: 0.3, foot: 0.4 }, row: 'wall', face: 'along', gap: 50 },
  { kinds: ['bike-stand', 'bike-stand-used'], per100: { major: 0.12, foot: 0.25 }, row: 'kerb', face: 'street', gap: 180, quarters: ['modern'] },
  { kinds: ['sandwich-board'], per100: { major: 1, minor: 0.8, foot: 1.6 }, row: 'wall', face: 'along', gap: 18, shops: true },
  { kinds: ['fire-hydrant'], per100: { major: 0.3, minor: 0.25, foot: 0.4 }, row: 'kerb', face: 'street', gap: 130, basic: true },
  { kinds: ['kiosk'], per100: { major: 0.14, foot: 0.4 }, row: 'kerb', face: 'walls', gap: 170 },
  { kinds: ['simit-cart'], per100: { major: 0.3, foot: 0.8 }, row: 'kerb', face: 'walls', gap: 110 },
  { kinds: ['chestnut-cart', 'corn-cart', 'chestnut-corn-cart', 'mussel-stand', 'juice-stand', 'ice-cream-stand'], per100: { major: 0.1, foot: 0.7 }, row: 'kerb', face: 'walls', gap: 100 },
  { kinds: ['shoeshine-box', 'postcard-rack', 'magnet-board', 'evil-eye-board'], per100: { foot: 0.8 }, row: 'wall', face: 'street', gap: 40, quarters: OLD },
  { kinds: ['crate-stack', 'crate-empty', 'pallets'], per100: { minor: 0.7, foot: 0.2 }, row: 'wall', face: 'street', gap: 40, shops: true },
  { kinds: ['tea-house-set', 'tea-house-game'], per100: { minor: 0.5, foot: 0.4 }, row: 'wall', face: 'along', gap: 60, shops: true, quarters: ['ottoman', 'levantine', 'dense'] },
  { kinds: ['cat-house-small', 'food-bowls', 'cat-house', 'food-bowls'], per100: { minor: 0.9, foot: 0.3 }, row: 'wall', face: 'street', gap: 60, shops: false },
  { kinds: ['sign-no-parking', 'sign-no-stopping', 'sign-one-way', 'sign-children', 'sign-no-parking'], per100: { minor: 0.8, major: 0.5 }, row: 'kerb', face: 'along', gap: 45 },
  { kinds: ['sign-speed-50', 'sign-no-stopping'], per100: { major: 0.5 }, row: 'kerb', face: 'along', gap: 80 },
  { kinds: ['parking-blocker', 'cone', 'bollard-plastic'], per100: { minor: 0.35 }, row: 'kerb', face: 'street', gap: 60, group: { count: [2, 4], step: 1.7 } },
  { kinds: ['works-sand', 'pallet-bricks', 'pallet-cement', 'cement-mixer'], per100: { minor: 0.12 }, row: 'kerb', face: 'any', gap: 160 },
  { kinds: ['works-fence', 'works-fence-mesh'], per100: { minor: 0.07, major: 0.05 }, row: 'wall', face: 'street', gap: 250, group: { count: [3, 6], step: 3.02 } },
  { kinds: ['notice-board'], per100: { minor: 0.1, foot: 0.1 }, row: 'wall', face: 'street', gap: 250 },
];

/** Share of the kerb with a row of bollards, per kind of street. */
export const BOLLARD_SHARE: Record<Quarter, Partial<Record<Walkway, number>>> = {
  ottoman: { minor: 0.34, major: 0.2 }, levantine: { minor: 0.38, major: 0.26 }, dense: { minor: 0.2, major: 0.14 }, modern: { minor: 0.12, major: 0.12 },
};

/** Free-standing places of the map. `reach` = how far it may be moved to find room. */
export const PLACES: Readonly<Record<string, { kinds: readonly string[]; reach: number; soft?: boolean }>> = {
  'amenity.bench': { kinds: ['@bench'], reach: 4, soft: true },
  'amenity.waste_basket': { kinds: ['bin-litter'], reach: 4, soft: true },
  'amenity.waste_disposal': { kinds: ['underground-bins', 'waste-container'], reach: 6, soft: true },
  'amenity.recycling': { kinds: ['recycling-glass', 'recycling-plastic'], reach: 6, soft: true },
  'amenity.telephone': { kinds: ['phone-booth', 'phone-hood'], reach: 5 },
  'amenity.post_box': { kinds: ['post-box'], reach: 5 },
  'amenity.vending_machine': { kinds: ['ticket-machine'], reach: 5 },
  'amenity.drinking_water': { kinds: ['tap-stand', 'drinking-fountain'], reach: 5, soft: true },
  'man_made.water_tap': { kinds: ['tap-stand'], reach: 5, soft: true },
  'man_made.drinking_fountain': { kinds: ['drinking-fountain'], reach: 5, soft: true },
  'amenity.bicycle_parking': { kinds: ['bike-stand-used', 'bike-stand'], reach: 6, soft: true },
  'amenity.bicycle_rental': { kinds: ['bike-dock'], reach: 8, soft: true },
  'amenity.toilets': { kinds: ['public-toilet'], reach: 8, soft: true },
  'emergency.fire_hydrant': { kinds: ['fire-hydrant'], reach: 4, soft: true },
  'man_made.flagpole': { kinds: ['flag-pole'], reach: 4, soft: true },
  'man_made.street_cabinet': { kinds: ['junction-cabinet'], reach: 4, soft: true },
  'highway.traffic_mirror': { kinds: ['traffic-mirror'], reach: 5, soft: true },
  'amenity.billboard': { kinds: ['billboard'], reach: 8, soft: true },
  'shop.kiosk': { kinds: ['kiosk', 'kiosk#1'], reach: 6 },
  'shop.newsagent': { kinds: ['kiosk'], reach: 6 },
  'leisure.picnic_table': { kinds: ['picnic-table'], reach: 5, soft: true },
  'amenity.feeding_place': { kinds: ['feeding-tower'], reach: 5, soft: true },
  'tourism.information': { kinds: ['notice-board'], reach: 5, soft: true },
  'highway.stop': { kinds: ['sign-stop'], reach: 7, soft: true },
  'highway.give_way': { kinds: ['sign-yield'], reach: 7, soft: true },
};

/** Guests sit outside. */
export const CAFES: Readonly<Record<string, readonly string[]>> = {
  'amenity.cafe': ['cafe-set-2', 'cafe-set-2#1', 'cafe-set-2#2'],
  'amenity.restaurant': ['cafe-set-4', 'cafe-set-2', 'restaurant-set-6'],
  'amenity.fast_food': ['cafe-set-2#3'],
  'amenity.bar': ['cafe-set-2#4'],
  'amenity.pub': ['cafe-set-2#4', 'cafe-set-4#1'],
  'amenity.ice_cream': ['cafe-set-2#1'],
  'amenity.hookah_lounge': ['tea-house-set', 'tea-house-copper'],
};

/** They fly the flag. */
export const NATIONAL = new Set(['amenity.townhall', 'amenity.police', 'amenity.school', 'amenity.courthouse', 'amenity.fire_station', 'amenity.university', 'amenity.post_office', 'office.government', 'amenity.hospital', 'amenity.public_building']);

export const STALLS: readonly string[] = ['stall-vegetables', 'stall-fruit', 'stall-greens', 'stall-nuts', 'stall-olives', 'stall-cheese', 'stall-spices', 'stall-fish', 'stall-flowers', 'stall-bread', 'stall-berries'];
export const PLAYGROUND: readonly string[] = ['play-tower', 'swing', 'slide', 'seesaw', 'spring-ladybird', 'spring-fish'];
export const GYM: readonly string[] = ['gym-walker', 'gym-twist', 'gym-press', 'gym-wheel'];
