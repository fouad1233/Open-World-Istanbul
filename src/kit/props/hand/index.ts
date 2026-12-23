import type { PropSet } from '../types.ts';
import { CARRY } from './carry.ts';
import { EAT } from './eat.ts';
import { TOOLS } from './tools.ts';
import { WEAPONS } from './weapons.ts';

export * from './carry.ts';
export * from './eat.ts';
export * from './tools.ts';
export * from './weapons.ts';

/** Everything a person can hold, by id. */
export const hand: PropSet = { ...EAT, ...CARRY, ...TOOLS, ...WEAPONS };
