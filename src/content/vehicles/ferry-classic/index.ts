import type { Vec3, VehicleDef } from '@contracts';
import { boatColliders, CLASSIC_FERRY, classicFerry } from '@kit/boat/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const { main, upper, helm } = CLASSIC_FERRY;
const gate: Vec3 = [5.4, main, -14.3];

/** A few reserved places; the other few hundred are `sit.N` anchors of the model. */
const passengers = ([
  [4.62, main + 0.42, -11.6], [4.62, main + 0.42, -9.5], [-4.62, main + 0.42, -11.6], [-4.62, main + 0.42, -9.5],
  [1.75, upper + 0.42, 20.9], [-1.75, upper + 0.42, 20.9], [0, upper + 0.42, -20.5],
] as Vec3[]).map((position, i) => ({ id: `passenger.${i + 1}`, role: 'passenger' as const, position, entry: gate, pose: 'sit-ride' as const }));

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 780000, power: 1500, topSpeedKmh: 28, length: CLASSIC_FERRY.length, beam: CLASSIC_FERRY.beam, draft: CLASSIC_FERRY.draft, turnRate: 0.09, planing: 0 },
  wheels: [],
  seats: [{ id: 'driver', role: 'driver', position: [helm[0], helm[1], helm[2] - 0.35], entry: [3.5, helm[1], -10.3], pose: 'stand' }, ...passengers],
  sound: { engine: 'marine-diesel', horn: 'ferry' },
  get colliders() {
    return boatColliders(manifest.id, (b) => classicFerry(b));
  },
  build(b, { livery }) {
    classicFerry(b, livery === 'historic' ? { name: 'BOĞAZİÇİ', funnel: '#1a1b1d', funnelTop: '#1a1b1d', band: '#9b7a3c' } : {});
  },
};

export default def;
