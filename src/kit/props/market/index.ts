import type { PropSet } from '../types.ts';
import { CAFE } from './cafe.ts';
import { CARTS } from './carts.ts';
import { PLATES } from './dishes.ts';
import { WARES } from './goods.ts';
import { PRODUCE } from './produce.ts';
import { SHOP } from './shop.ts';
import { STALLS } from './stalls.ts';
import { SUNSHADES } from './sunshades.ts';
import { TABLEWARE } from './tableware.ts';

export * from './cafe.ts';
export * from './carts.ts';
export * from './dishes.ts';
export * from './food.ts';
export * from './goods.ts';
export * from './produce.ts';
export * from './shop.ts';
export * from './stalls.ts';
export * from './sunshades.ts';
export * from './tableware.ts';

/** Everything that sells and feeds, by id. */
export const market: PropSet = { ...TABLEWARE, ...PLATES, ...PRODUCE, ...CARTS, ...STALLS, ...WARES, ...CAFE, ...SUNSHADES, ...SHOP };
