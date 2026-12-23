import type { AnimalKind } from '@contracts/ext/animals.ts';

const MEAT = /fish|chicken|kofte|sucuk|mussel|doner|kokorec|tantuni|burger|kebab|adana|meat|sausage|cat-food|dog-food|balik|cheese|milk/;
const BREAD = /simit|acma|pogaca|bread|crumb|seed|toast|gozleme|pide|lahmacun|corn|chestnut|borek|rice|cake|wrap/;

/** What each kind eats, by item id. Everybody likes fish. */
export function likes(species: AnimalKind, item: string): boolean {
  switch (species) {
    case 'cat': return MEAT.test(item);
    case 'dog': return item !== 'crumb' && (MEAT.test(item) || BREAD.test(item));
    case 'gull': case 'crow': return MEAT.test(item) || BREAD.test(item);
    case 'pigeon': return BREAD.test(item);
    case 'horse': return /corn|carrot|apple|sugar/.test(item);
    default: return false;
  }
}

/** Bites in one helping. */
export const bites = (item: string): number => (MEAT.test(item) ? 5 : 3);
