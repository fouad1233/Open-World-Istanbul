import type { LandmarkBuilder } from '@contracts';
import { hall } from './parts/hall.ts';

/**
 * Faculty of Aeronautics and Space Sciences, 2024: a 112 m long dark steel hall with a glazed street in the middle and a hangar door at the front.
 * Origin: middle of the footprint; -Z looks north to the road. Form after the drawings of the architects and a photograph of the building site.
 */
export default { build: (b) => hall(b, { w: 32.6, l: 112, eaves: 10, ridge: 15.6, skirt: 4.4, back: 3.4, hangar: true, shades: true, name: 'GTÜ HAVACILIK VE UZAY BİLİMLERİ' }) } satisfies LandmarkBuilder;
