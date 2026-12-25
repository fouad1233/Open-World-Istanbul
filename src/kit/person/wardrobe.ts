/** Colours and habits of the people of Istanbul, for the archetypes in `content/characters`. */
import type { BottomStyle, CharacterArchetype, CharacterLook, HairStyle, TopStyle } from '@contracts';

export type LookRng = Parameters<CharacterArchetype['look']>[0];

/** Weighted choice: `some(rng, [['jeans', 5], ['shorts', 1]])`. */
export function some<T>(rng: LookRng, list: readonly (readonly [value: T, weight: number])[]): T {
  let at = rng.next() * list.reduce((n, [, w]) => n + w, 0);
  for (const [value, w] of list) if ((at -= w) < 0) return value;
  return list[list.length - 1]![0];
}

/** From fair to brown, as skin looks in daylight. The middle is the most common. */
const SKINS = [['#efcbb0', 2], ['#e6bb9b', 4], ['#dcab88', 6], ['#d29c77', 6], ['#c58d68', 4], ['#b27a57', 2], ['#8f5e41', 0.5]] as const;
/** Visitors from everywhere. */
const WORLD_SKINS = [['#f3d3bd', 5], ['#ecc4a6', 5], ['#e0b28c', 4], ['#cf9d74', 3], ['#a8724e', 2], ['#7c4e35', 1.5], ['#5a3726', 1]] as const;
const HAIRS = [['#17110e', 6], ['#221813', 6], ['#33231a', 5], ['#4a3122', 2.5], ['#6b472c', 1], ['#8a6238', 0.4]] as const;
const LIGHT_HAIRS = [['#c8a468', 3], ['#a57b48', 3], ['#7c5533', 3], ['#5a3a22', 2], ['#8a4326', 1], ['#2a1c14', 3]] as const;
const GREYS = [['#c9c6c0', 3], ['#a8a49d', 3], ['#85817b', 2], ['#e2dfd8', 1]] as const;

/** Clothes are quiet in this city: navy, black, grey, earth; one in five wears a real colour. */
const QUIET = ['#1f2329', '#2b3038', '#3b4048', '#27324a', '#34435e', '#4c4a45', '#5b5348', '#6b6257', '#3d4a3f', '#4c5540', '#8b8579', '#a39b8b', '#c9c1b1', '#7a6a55', '#4a3a33', '#5a2f30'] as const;
const LIGHT = ['#f0ede6', '#e6e1d6', '#dfe4e8', '#c8d4df', '#d9ccb8', '#cfd4c4', '#e9d9d2', '#b9c6cf'] as const;
const BRIGHT = ['#a8322d', '#c4562f', '#d29a2e', '#2f7a5a', '#2b6a8f', '#3f5fa8', '#7a3f70', '#c97b84', '#8c1d2a', '#5e8f3e'] as const;
const DENIM = [['#2c3a52', 4], ['#3d5272', 4], ['#5d7898', 2], ['#23262d', 3], ['#8fa3b8', 0.7]] as const;
const TROUSERS = ['#23262b', '#2e3138', '#3a3c40', '#4a463f', '#5e5647', '#2b3446', '#7d7360', '#3e4438'] as const;
const SHOES = [['#ece9e2', 4], ['#202124', 4], ['#4a3a2f', 2], ['#6d6a66', 2], ['#2f4260', 1], ['#a33a30', 0.6]] as const;
const SCARVES = ['#7a4048', '#3f4a63', '#8d7a62', '#b8a68c', '#5a6a58', '#c9b8a8', '#8a5f6e', '#2f333d', '#a88a4e', '#6a7f8c', '#d6cfc4', '#4a3350'] as const;

export const clothColor = (rng: LookRng): string => rng.pick(some<readonly string[]>(rng, [[QUIET, 58], [LIGHT, 24], [BRIGHT, 18]]));
export const quietColor = (rng: LookRng): string => rng.pick(QUIET);
export const lightColor = (rng: LookRng): string => rng.pick(LIGHT);
export const brightColor = (rng: LookRng): string => rng.pick(BRIGHT);
export const scarfColor = (rng: LookRng): string => rng.pick(SCARVES);
export const skinTone = (rng: LookRng, visitor = false): string => some<string>(rng, visitor ? WORLD_SKINS : SKINS);

export function hairColor(rng: LookRng, sex: CharacterLook['sex'], age: CharacterLook['age'], visitor = false): string {
  if (age === 'elder' || (age === 'adult' && rng.chance(sex === 'male' ? 0.18 : 0.03))) return some<string>(rng, GREYS);
  return some<string>(rng, visitor ? LIGHT_HAIRS : HAIRS);
}

/** Bell curve between two limits. */
const around = (rng: LookRng, low: number, high: number): number => low + ((rng.next() + rng.next() + rng.next()) / 3) * (high - low);

export function heightOf(rng: LookRng, sex: CharacterLook['sex'], age: CharacterLook['age']): number {
  if (age === 'child') return around(rng, 1.12, 1.5);
  const old = age === 'elder' ? 0.04 : 0;
  return sex === 'male' ? around(rng, 1.62, 1.9) - old : around(rng, 1.5, 1.76) - old;
}

/** Slim when young, comfortable later. */
export const buildOf = (rng: LookRng, age: CharacterLook['age']): number => Math.min(1, Math.max(0, around(rng, 0, 0.8) + { child: -0.05, young: -0.05, adult: 0.12, elder: 0.2 }[age]));

export interface Wish {
  sex?: CharacterLook['sex'];
  age?: CharacterLook['age'];
  /** Skin and hair from everywhere, clothes of a holiday. */
  visitor?: boolean;
  /** 0 = summer, 1 = winter; decides between T-shirts and coats. Default 0.4. */
  cold?: number;
}

/** Everybody: one believable person of the street. Archetypes start here and change what makes them special. */
export function citizen(rng: LookRng, wish: Wish = {}): CharacterLook {
  const sex = wish.sex ?? (rng.chance(0.5) ? 'male' : 'female'), age = wish.age ?? some(rng, [['young', 42], ['adult', 38], ['elder', 14], ['child', 6]] as const);
  const cold = wish.cold ?? 0.4, visitor = wish.visitor ?? false, male = sex === 'male';
  const base: CharacterLook = {
    sex, age, height: heightOf(rng, sex, age), build: buildOf(rng, age), skin: skinTone(rng, visitor),
    hair: { style: 'short', color: hairColor(rng, sex, age, visitor) }, beard: 'none',
    top: { style: 'tshirt', color: clothColor(rng) }, bottom: { style: 'jeans', color: some<string>(rng, DENIM) }, shoes: { color: some<string>(rng, SHOES) },
  };
  return male ? man(rng, base, cold) : woman(rng, base, cold, visitor);
}

function man(rng: LookRng, look: CharacterLook, cold: number): CharacterLook {
  const { age } = look, warm = 1 - cold;
  look.hair.style = age === 'child' ? some<HairStyle>(rng, [['short', 6], ['buzz', 2], ['curly', 1]])
    : age === 'elder' ? some<HairStyle>(rng, [['bald-ring', 3], ['short', 7], ['none', 0.6], ['buzz', 0.6]])
    : age === 'adult' ? some<HairStyle>(rng, [['short', 10], ['buzz', 1.4], ['bald-ring', 1.2], ['none', 0.5]]) : some<HairStyle>(rng, [['short', 9], ['curly', 2], ['buzz', 1]]);
  if (age !== 'child') look.beard = some(rng, age === 'elder' ? [['none', 4], ['moustache', 5], ['full', 2]] as const : age === 'adult' ? [['none', 3], ['stubble', 4], ['full', 3], ['moustache', 2]] as const : [['none', 3], ['stubble', 5], ['full', 3]] as const);
  look.top.style = age === 'child' ? some<TopStyle>(rng, [['tshirt', 4 * warm + 1], ['jersey', 2], ['hoodie', 3 * cold + 0.5], ['jacket', 3 * cold]])
    : age === 'young' ? some<TopStyle>(rng, [['tshirt', 7 * warm], ['hoodie', 4 * cold + 0.6], ['jacket', 6 * cold], ['shirt', 2], ['sweater', 2 * cold], ['jersey', 0.5], ['coat', 1.5 * cold]])
    : age === 'adult' ? some<TopStyle>(rng, [['shirt', 5], ['tshirt', 4 * warm], ['jacket', 5 * cold], ['sweater', 3 * cold], ['suit', 1], ['coat', 3 * cold]])
    : some<TopStyle>(rng, [['shirt', 3], ['vest', 4], ['sweater', 2], ['jacket', 3 * cold], ['coat', 3 * cold], ['suit', 2]]);
  if (look.top.style === 'shirt' || look.top.style === 'vest') look.top.color = rng.chance(0.5) && look.top.style === 'shirt' ? lightColor(rng) : look.top.color;
  if (age === 'elder' || (age === 'adult' && rng.chance(0.5))) look.bottom = { style: 'trousers', color: rng.pick(TROUSERS) };
  else if (rng.chance(0.25 * warm)) look.bottom = { style: 'shorts', color: rng.pick(TROUSERS) };
  if (look.top.style === 'suit') dressedUp(rng, look);
  if (look.top.style === 'coat') look.top.color = quietColor(rng);
  if (age === 'elder' && rng.chance(0.45)) look.hat = { style: 'flat-cap', color: rng.pick(['#4c4840', '#3a3c40', '#6b6152', '#2b2d31']) };
  else if (age !== 'elder' && rng.chance(0.1)) look.hat = { style: cold > 0.6 ? 'beanie' : 'cap', color: clothColor(rng) };
  look.glasses = rng.chance(age === 'elder' ? 0.45 : age === 'child' ? 0.06 : 0.18);
  return look;
}

function dressedUp(rng: LookRng, look: CharacterLook): void {
  look.top.color = rng.pick(['#262b38', '#2f3238', '#1f2126', '#4a4038', '#3a4252']);
  look.bottom = { style: 'trousers', color: look.top.color };
  look.shoes = { color: rng.pick(['#1b1614', '#3a2519']) };
}

/** Coat, scarf, long skirt: about one woman in three; the others dress as in any big city. */
function woman(rng: LookRng, look: CharacterLook, cold: number, visitor: boolean): CharacterLook {
  const { age } = look, warm = 1 - cold, covered = !visitor && age !== 'child' && rng.chance(age === 'elder' ? 0.6 : age === 'adult' ? 0.4 : 0.24);
  if (covered) {
    look.hair = { style: 'headscarf', color: scarfColor(rng) };
    look.top = { style: some<TopStyle>(rng, [['coat', 5], ['sweater', 2], ['robe', age === 'elder' ? 2 : 0.6], ['jacket', 1.5]]), color: rng.pick([...QUIET, '#8d7f8a', '#9a8f7c', '#7c8a94', '#a98c80']) };
    look.bottom = { style: some<BottomStyle>(rng, [['long-skirt', 6], ['trousers', 3], ['shalwar', age === 'elder' ? 3 : 0]]), color: rng.pick(TROUSERS) };
    look.shoes = { color: some<string>(rng, [['#26211f', 5], ['#5a4636', 2], ['#e9e6de', 2]]) };
  } else {
    look.hair.style = age === 'elder' ? some<HairStyle>(rng, [['short', 6], ['bun', 3]]) : some<HairStyle>(rng, [['long', 6], ['ponytail', 4], ['short', 2.5], ['bun', 2], ['curly', 2]]);
    look.top.style = age === 'elder' ? some<TopStyle>(rng, [['sweater', 4], ['shirt', 2], ['coat', 4 * cold], ['vest', 1]])
      : some<TopStyle>(rng, [['tshirt', 6 * warm], ['shirt', 2], ['sweater', 4 * cold + 0.5], ['jacket', 5 * cold], ['coat', 4 * cold], ['dress', 4 * warm], ['hoodie', 2 * cold], ['suit', age === 'adult' ? 0.8 : 0.2]]);
    if (rng.chance(0.3 * warm + 0.08)) look.bottom = { style: age === 'elder' ? 'long-skirt' : some<BottomStyle>(rng, [['skirt', 3], ['long-skirt', 2], ['shorts', visitor ? 4 : 1]]), color: clothColor(rng) };
    else if (rng.chance(0.4)) look.bottom = { style: 'trousers', color: rng.pick(TROUSERS) };
    if (look.top.style === 'suit') dressedUp(rng, look);
    if (rng.chance(0.04 + 0.05 * warm)) look.hat = { style: 'sun-hat', color: rng.pick(['#d9c79c', '#e8dfca', '#b99a62']) };
  }
  look.glasses = rng.chance(age === 'elder' ? 0.4 : 0.15);
  return look;
}
