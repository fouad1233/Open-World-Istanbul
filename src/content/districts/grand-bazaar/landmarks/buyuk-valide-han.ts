import type { LandmarkBuilder } from '@contracts';
import { han } from '@kit/ottoman/index.ts';
import { hanFar } from './parts/hanfar.ts';

/** Büyük Valide Han (1651), the largest han of the city; footprint 122 x 120 m from the map. Origin = middle, gate to −Z (south, down to Çakmakçılar). */
export default {
  build(b) {
    if (b.lod === 2) return hanFar(b, 108, 102, 11);
    han(b, { width: 108, depth: 102, h: 11 });
  },
} satisfies LandmarkBuilder;
