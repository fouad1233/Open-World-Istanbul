import type { ColliderShape, VehicleDef } from '@contracts';
import { BUSINESS_JET_SEATS, BUSINESS_JET_WHEELS, businessJet, wheelDefs, type BusinessJetOptions } from '@kit/aircraft/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** `gece` painted all over with a champagne line, `sedef` pearl white with a coloured belt, `kaptan` white and gold. */
const LIVERIES: Readonly<Record<string, BusinessJetOptions>> = {
  gece: { registration: 'TC-BYZ', base: 'paint', stripe: 'metal-painted#d9bf8a', accent: 'metal-painted#f1ece0', seats: 'leather#e2d3b6' },
  sedef: { registration: 'TC-SDF', stripe: 'paint', accent: 'metal-painted#b89a5a', seats: 'leather#8a5a3a' },
  kaptan: { registration: 'TC-KPT', stripe: 'metal-painted#b08d3e', accent: 'paint', seats: 'leather#3a3d42' },
};

const wing = (side: 1 | -1): ColliderShape[] => [
  { shape: 'box', center: [side * 2.4, 1.1, 0.3], halfExtents: [1.6, 0.12, 1.2] }, { shape: 'box', center: [side * 5.9, 1.3, 1.6], halfExtents: [2, 0.12, 0.8] }, { shape: 'box', center: [side * 1.62, 2.38, 3.8], halfExtents: [0.5, 0.5, 1.2] },
];

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'plane', mass: 7600, thrust: 32000, wingArea: 29.7, wingSpan: 16, stallSpeedKmh: 155, topSpeedKmh: 800, pitchRate: 0.65, rollRate: 1.2, yawRate: 0.3, floats: false },
  wheels: wheelDefs(BUSINESS_JET_WHEELS),
  seats: BUSINESS_JET_SEATS.map((s) => ({ ...s, door: 'door' })),
  sound: { engine: 'jet', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 1.76, -2.2], halfExtents: [0.9, 0.9, 4.8] }, { shape: 'box', center: [0, 2.2, 5.2], halfExtents: [0.5, 0.5, 2.6] },
    { shape: 'box', center: [0, 3.8, 6.1], halfExtents: [0.12, 1.1, 1.3] }, { shape: 'box', center: [0, 4.8, 7.2], halfExtents: [2.9, 0.1, 0.8] },
    ...wing(1), ...wing(-1),
  ],
  build: (b, { livery }) => businessJet(b, LIVERIES[livery ?? 'gece'] ?? LIVERIES['gece']),
};

export default def;
