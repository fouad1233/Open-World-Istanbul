/** Airlines that exist only in this Istanbul. */
import type { Paint } from '../boat/paint.ts';
import type { Emblem } from './fittings.ts';

export interface Airline {
  /** Word above the windows. */
  name: string;
  base: Paint;
  belly: Paint;
  tail: Paint;
  accent: Paint;
  /** Colour of the word on the body. */
  letters: Paint;
  sign: Emblem;
}

/** Invented airlines: judas-tree purple, north-wind blue, bridge turquoise, moonlight navy and a freight line. */
export const AIRLINES = {
  erguvan: { name: 'ERGUVAN', base: 'metal-painted#f3f1ee', belly: 'metal-painted#f3f1ee', tail: 'metal-painted#8e2a6d', accent: 'metal-painted#d98bb8', letters: 'metal-painted#8e2a6d', sign: 'tulip' },
  poyraz: { name: 'POYRAZ', base: 'metal-painted#eef1f3', belly: 'metal-painted#b9c1c8', tail: 'metal-painted#17508f', accent: 'metal-painted#e07b2a', letters: 'metal-painted#17508f', sign: 'waves' },
  bogazici: { name: 'BOĞAZİÇİ', base: 'metal-painted#f2f1ec', belly: 'metal-painted#1f8a8c', tail: 'metal-painted#1f8a8c', accent: 'metal-painted#f0b93a', letters: 'metal-painted#176668', sign: 'bridge' },
  yakamoz: { name: 'YAKAMOZ', base: 'metal-painted#1d2c4f', belly: 'metal-painted#1d2c4f', tail: 'metal-painted#16213d', accent: 'metal-painted#8fd0d8', letters: 'metal-painted#e9edf0', sign: 'gull' },
  kervan: { name: 'KERVAN KARGO', base: 'metal-painted#f1ede2', belly: 'metal-painted#8f969b', tail: 'metal-painted#c4531f', accent: 'metal-painted#3a3530', letters: 'metal-painted#c4531f', sign: 'sun' },
} as const satisfies Record<string, Airline>;

export type AirlineId = keyof typeof AIRLINES;
