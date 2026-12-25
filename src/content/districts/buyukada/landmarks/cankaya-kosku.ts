import type { LandmarkBuilder } from '@contracts';
import { climber, woodenMansion } from '@kit/houses/index.ts';

const LOOKS = [
  { color: '#f1ece0', trim: '#ffffff', turret: 'left', turretRoof: 'onion' },
  { color: '#e8cfa6', trim: '#fbf5e8', turret: 'right', turretRoof: 'dome' },
  { color: '#b9cdd1', trim: '#ffffff', turret: 'none', turretRoof: 'spire' },
] as const;

/** A summer mansion of Çankaya Caddesi with verandah, fretwork and bougainvillea; the seed picks its colours. */
export default {
  build(b) {
    const look = LOOKS[Math.floor(b.random() * LOOKS.length)]!;
    woodenMansion(b, { ...look, w: 12, d: 11, floors: 3, verandah: true, shutters: true, wear: 0.15 });
    b.mat('wood-painted', look.trim).box(0.12, 0.12, 1.3, { y: 12.55, z: -6 });
    b.box(0.12, 3.2, 0.12, { y: 9.4, z: -5.5 });
    if (b.detail) b.at(-4.2, 0, -5.8, () => climber(b, { w: 3, h: 5.5, bloom: '#c0307c' }));
  },
} satisfies LandmarkBuilder;
