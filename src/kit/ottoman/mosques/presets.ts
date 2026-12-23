import type { ImperialMosqueSpec } from './imperial.ts';

/**
 * Plans of real imperial mosques, in metres. Sources: TDV İslâm Ansiklopedisi, Kuban, Goodwin, published surveys;
 * where surveys differ the round figures of the encyclopaedias are used.
 */
export const IMPERIAL_MOSQUES = {
  suleymaniye: {
    dome: { diameter: 26.5, height: 53, windows: 32 }, hall: { width: 64, depth: 63, wall: 19 },
    semiDomes: { front: 2, back: 2 }, aisleDomes: 5, tympanum: [9, 7, 5], galleries: true, towers: { r: 2.5, rise: 0.9 },
    court: { width: 60, depth: 46, bays: [9, 7], columnH: 6.6, wallH: 11.5, raise: 1.28, portalH: 17.5 },
    minarets: [
      { at: 'front', side: 'both', height: 76, radius: 1.95, balconies: 3, style: 'fluted' },
      { at: 'court', side: 'both', height: 56, radius: 1.75, balconies: 2, style: 'fluted' },
    ],
    platform: 1.6,
  },
  sultanahmet: {
    dome: { diameter: 23.5, height: 43, windows: 28 }, hall: { width: 66, depth: 62 },
    semiDomes: { front: 2, left: 3, back: 3, right: 3 }, cornerDomes: true, galleries: true, towers: { r: 2.5, rise: 0.55 },
    court: { width: 66, depth: 56, bays: [9, 8], columnH: 6.8, wallH: 11.5, portalH: 17 },
    minarets: [
      { at: 'front', side: 'both', height: 64, radius: 1.7, balconies: 3, style: 'fluted' },
      { at: 'back', side: 'both', height: 64, radius: 1.7, balconies: 3, style: 'fluted' },
      { at: 'court', side: 'both', height: 54, radius: 1.55, balconies: 2, style: 'fluted' },
    ],
    platform: 1.6,
  },
  yeniCami: {
    dome: { diameter: 17.5, height: 36, windows: 24 }, hall: { width: 45, depth: 45 },
    semiDomes: { front: 2, left: 2, back: 2, right: 2 }, cornerDomes: true, galleries: true, towers: { r: 1.75, rise: 0.8 },
    court: { width: 43, depth: 42, bays: [7, 7], columnH: 5.6, wallH: 10, portalH: 14 },
    minarets: [{ at: 'front', side: 'both', height: 52, radius: 1.45, balconies: 3, style: 'fluted' }],
    platform: 3,
  },
  fatih: {
    dome: { diameter: 26, height: 44, windows: 24 }, hall: { width: 61, depth: 58 },
    semiDomes: { front: 2, left: 2, back: 2, right: 2 }, cornerDomes: true, towers: { r: 2.4, rise: 0.5 },
    court: { width: 52, depth: 42, bays: [7, 6], columnH: 7, wallH: 11.5, portalH: 15 },
    minarets: [{ at: 'front', side: 'both', height: 60, radius: 1.7, balconies: 2, style: 'classical' }],
    platform: 1.2,
  },
  sehzade: {
    dome: { diameter: 19, height: 37, windows: 24 }, hall: { width: 47, depth: 47 },
    semiDomes: { front: 2, left: 2, back: 2, right: 2 }, cornerDomes: true, towers: { r: 1.9, rise: 0.6 },
    court: { width: 47, depth: 43, bays: [5, 5], columnH: 6.6, wallH: 11.5, portalH: 14 },
    minarets: [{ at: 'front', side: 'both', height: 55, radius: 1.5, balconies: 2, style: 'fluted' }],
    platform: 0.9,
  },
  mihrimahEdirnekapi: {
    dome: { diameter: 20, height: 37, windows: 24 }, hall: { width: 38, depth: 26, wall: 10.5 },
    aisleDomes: 3, tympanum: [7, 7, 5], towers: { r: 1.7, rise: 0.1 }, portico: { bays: 7, depth: 6, columnH: 6 },
    minarets: [{ at: 'front', side: 'right', height: 41, radius: 1.35, balconies: 1, style: 'classical' }],
    platform: 1.6,
  },
  mihrimahUskudar: {
    dome: { diameter: 11.4, height: 24.5, windows: 16 }, hall: { width: 27, depth: 21 },
    semiDomes: { left: 2, back: 2, right: 2 }, cornerDomes: true, towers: { r: 1.1, rise: 0.6 },
    portico: { bays: 5, depth: 5, columnH: 5.4, double: true },
    minarets: [{ at: 'front', side: 'both', height: 38, radius: 1.15, balconies: 1, style: 'classical' }],
    platform: 3,
  },
  nuruosmaniye: {
    dome: { diameter: 25.4, height: 43.5, windows: 32 }, hall: { width: 37, depth: 37, wall: 17 }, style: 'baroque', stone: 'limestone-pale',
    tympanum: [9, 7, 5], towers: { r: 2.2, rise: 0.2, cap: 'bell' }, court: { depth: 30, horseshoe: true, width: 43 },
    minarets: [{ at: 'front', side: 'both', height: 58, radius: 1.5, balconies: 2, style: 'baroque' }],
    platform: 3.2,
  },
} as const satisfies Record<string, ImperialMosqueSpec>;
