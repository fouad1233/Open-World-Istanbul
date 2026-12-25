import type { VehicleDef } from '@contracts';
import { wheelDefs } from '@kit/aircraft/index.ts';
import { oldFighter, SEAT, WHEELS, type OldFighterLook } from './model.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** `gumus` bare metal, `yesil` as it left the depot: olive with patches. Spinner, bands and rudder take the primary paint. */
const LIVERIES: Readonly<Record<string, OldFighterLook>> = {
  gumus: { metal: 'chrome#b4babe', panels: ['chrome#ccd1d4', 'chrome#9ba1a6'], trim: 'paint', number: '46', name: 'YILDIZ' },
  yesil: { metal: 'metal-painted#5c6147', panels: ['metal-painted#656a4e', 'metal-painted#4f553e'], trim: 'paint', number: '19', name: 'KESKİN' },
};

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'plane', mass: 3900, thrust: 19500, wingArea: 21.8, wingSpan: 11.3, stallSpeedKmh: 158, topSpeedKmh: 690, pitchRate: 1.3, rollRate: 1.9, yawRate: 0.5, floats: false },
  wheels: wheelDefs(WHEELS),
  seats: [{ id: 'driver', role: 'driver', position: SEAT, entry: [-1.3, 0, 2.6], pose: 'sit-drive' }],
  sound: { engine: 'v12', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 2.35, -2.2], halfExtents: [0.45, 0.65, 1.4] }, { shape: 'box', center: [0, 1.95, 0.6], halfExtents: [0.45, 0.75, 1.6] }, { shape: 'box', center: [0, 1.4, 3.9], halfExtents: [0.3, 0.45, 1.9] },
    { shape: 'box', center: [0, 1.65, -0.2], halfExtents: [5.6, 0.12, 0.9] }, { shape: 'box', center: [0, 1.45, 5.1], halfExtents: [2, 0.08, 0.55] }, { shape: 'box', center: [0, 2.2, 5.5], halfExtents: [0.08, 0.75, 0.6] },
  ],
  build: (b, { livery }) => oldFighter(b, LIVERIES[livery ?? 'gumus'] ?? LIVERIES['gumus']!),
};

export default def;
