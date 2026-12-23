import type { VehicleDef } from '@contracts';
import { boatColliders, fishingBoat } from '@kit/boat/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Stripe and cabin colours of the boats that lie side by side in the villages. */
const LOOKS = [
  { stripe: 'wood-painted#1f6aa5', name: 'REİS-1' },
  { stripe: 'wood-painted#2f7d58', name: 'YUNUS' },
  { stripe: 'wood-painted#b4392c', name: 'DERYA KUZUSU' },
  { side: 'wood-painted#2b6f9c', stripe: 'wood-painted#f0c23c', house: 'wood-painted#f2eee2', name: 'HAMSİ' },
  { side: 'wood-painted#3f8f7a', stripe: 'wood-painted#f2eee2', house: 'wood-painted#f2eee2', name: 'NAZLI' },
] as const;

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 6200, power: 62, topSpeedKmh: 19, length: 8.4, beam: 2.9, draft: 0.75, turnRate: 0.45, planing: 0.05 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: [0, 0.4, 1.5], entry: [2.1, 0.5, 2.9], pose: 'stand' },
    { id: 'passenger.1', role: 'passenger', position: [0.9, 0.75, -2.6], entry: [2.1, 0.5, -2.4], pose: 'sit-ride' },
    { id: 'passenger.2', role: 'passenger', position: [-0.9, 0.75, -2.6], entry: [-2.1, 0.5, -2.4], pose: 'sit-ride' },
  ],
  sound: { engine: 'marine-diesel', horn: 'boat' },
  get colliders() {
    return boatColliders(manifest.id, (b) => fishingBoat(b));
  },
  build(b, { seed }) {
    fishingBoat(b, LOOKS[Math.abs(seed) % LOOKS.length]);
  },
};

export default def;
