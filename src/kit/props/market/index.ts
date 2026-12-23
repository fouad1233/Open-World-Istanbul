import type { PropSet } from '../types.ts';
import { PLATES } from './dishes.ts';
import { PRODUCE } from './produce.ts';
import { TABLEWARE } from './tableware.ts';

export * from './dishes.ts';
export * from './food.ts';
export * from './produce.ts';
export * from './tableware.ts';

/** Everything that sells and feeds, by id. */
export const market: PropSet = { ...TABLEWARE, ...PLATES, ...PRODUCE };
