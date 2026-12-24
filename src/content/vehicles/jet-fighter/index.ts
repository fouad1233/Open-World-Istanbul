import type { VehicleDef } from '@contracts';
import { wheelDefs } from '@kit/aircraft/index.ts';
import { jetFighter, SEATS, WHEELS, type JetLook } from './model.ts';
import manifest from './vehicle.json' with { type: 'json' };

const INK = 'metal-painted#23292f';
/** `poyraz` two greys with the squadron colour on fin and wing tips, `gosteri` white display paint. */
const LIVERIES: Readonly<Record<string, JetLook>> = {
  poyraz: { upper: 'metal-painted#75838e', shade: 'metal-painted#56636e', lower: 'metal-painted#a9b4bb', mark: 'paint', ink: INK, number: '34' },
  gosteri: { upper: 'metal-painted#f2f0ea', shade: 'paint', lower: 'metal-painted#dfe3e5', mark: 'paint', ink: INK, number: '1' },
};

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'plane', mass: 9200, thrust: 98000, wingArea: 31, wingSpan: 8.6, stallSpeedKmh: 215, topSpeedKmh: 1450, pitchRate: 1.7, rollRate: 4.6, yawRate: 0.5, floats: false },
  wheels: wheelDefs(WHEELS),
  seats: SEATS,
  sound: { engine: 'jet', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 2.05, -4.9], halfExtents: [0.5, 0.7, 2.6] }, { shape: 'box', center: [0, 2.05, 0.8], halfExtents: [1.35, 0.85, 3.5] }, { shape: 'box', center: [0, 2.02, 5.6], halfExtents: [0.65, 0.65, 1.4] },
    { shape: 'box', center: [0, 1.97, 2.9], halfExtents: [4.25, 0.08, 1.6] }, { shape: 'box', center: [0, 2.67, -2.1], halfExtents: [2.1, 0.06, 0.7] }, { shape: 'box', center: [0, 3.8, 4.3], halfExtents: [0.08, 1.05, 1.3] },
  ],
  build: (b, { livery }) => jetFighter(b, LIVERIES[livery ?? 'poyraz'] ?? LIVERIES['poyraz']!),
};

export default def;
