import type { LandmarkBuilder } from '@contracts';
import { han } from '@kit/ottoman/index.ts';
import { hanFar } from './parts/hanfar.ts';

/** Kürkçü Han (1460s), the oldest han still standing, today full of wool sellers; 61 x 71 m from the map. Gate to −Z. */
export default {
  build(b) {
    if (b.lod === 2) return hanFar(b, 60, 68, 9.6);
    han(b, { width: 60, depth: 68, h: 9.6 });
    if (b.lod === 0) b.sign('KÜRKÇÜ HAN', 3, 0.5, { y: 5.2, z: -34.5, background: '#3a2416', color: '#f4d58a' });
  },
} satisfies LandmarkBuilder;
