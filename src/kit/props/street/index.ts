import type { PropSet } from '../types.ts';
import { ADVERTS } from './adverts.ts';
import { ANIMALS } from './animals.ts';
import { BARRIERS } from './barriers.ts';
import { BINS } from './bins.ts';
import { CABINETS } from './cabinets.ts';
import { CYCLES } from './cycles.ts';
import { FLAGS } from './flags.ts';
import { GREENS } from './greens.ts';
import { LAMPS } from './lamps.ts';
import { MONUMENTS } from './monuments.ts';
import { PLAY } from './play.ts';
import { ROOFTOP } from './rooftop.ts';
import { SEATS } from './seats.ts';
import { SIGNALS } from './signals.ts';
import { SIGNS } from './signs.ts';
import { STOPS } from './stops.ts';
import { WATER } from './water.ts';
import { WORKS } from './works.ts';

export * from './adverts.ts';
export * from './animals.ts';
export * from './barriers.ts';
export * from './bins.ts';
export * from './cabinets.ts';
export * from './cycles.ts';
export * from './flags.ts';
export * from './greens.ts';
export * from './lamps.ts';
export * from './monuments.ts';
export * from './play.ts';
export * from './rooftop.ts';
export * from './seats.ts';
export * from './signals.ts';
export * from './signs.ts';
export * from './stops.ts';
export * from './water.ts';
export * from './works.ts';

/** Street furniture by id. */
export const street: PropSet = {
  ...LAMPS, ...SIGNALS, ...SIGNS, ...SEATS, ...BINS, ...BARRIERS,
  ...WORKS, ...STOPS, ...CABINETS, ...ADVERTS, ...FLAGS, ...CYCLES,
  ...WATER, ...GREENS, ...MONUMENTS, ...PLAY, ...ANIMALS, ...ROOFTOP,
};
