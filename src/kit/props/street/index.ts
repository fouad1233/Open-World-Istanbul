import type { PropSet } from '../types.ts';
import { LAMPS } from './lamps.ts';
import { SIGNALS } from './signals.ts';
import { SIGNS } from './signs.ts';

export * from './lamps.ts';
export * from './signals.ts';
export * from './signs.ts';

/** Street furniture by id. */
export const street: PropSet = { ...LAMPS, ...SIGNALS, ...SIGNS };
