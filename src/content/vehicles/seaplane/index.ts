import type { VehicleDef } from '@contracts';
import { seaplane, SEATS, type SeaplaneLook } from './model.ts';
import manifest from './vehicle.json' with { type: 'json' };

const NAVY = 'metal-painted#1c2f52', CREAM = 'metal-painted#f4efdf';
/** `halic` round trips over the city, `ada` white with a coloured belt, for the Princes' Islands. */
const LIVERIES: Readonly<Record<string, SeaplaneLook>> = {
  halic: { base: 'paint', belt: NAVY, line: CREAM, registration: 'TC-HLC', name: 'HALİÇ HAVA TURU' },
  ada: { base: CREAM, belt: 'paint', line: NAVY, registration: 'TC-ADA', name: 'ADA POSTASI' },
};

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'plane', mass: 2250, thrust: 7600, wingArea: 23.2, wingSpan: 14.6, stallSpeedKmh: 92, topSpeedKmh: 240, pitchRate: 0.8, rollRate: 1.0, yawRate: 0.5, floats: true },
  wheels: [],
  seats: SEATS,
  sound: { engine: 'propeller', horn: 'none' },
  colliders: [
    { shape: 'box', center: [-1.51, 0, -0.55], halfExtents: [0.42, 0.42, 3.6] }, { shape: 'box', center: [1.51, 0, -0.55], halfExtents: [0.42, 0.42, 3.6] },
    { shape: 'box', center: [0, 2, -1.4], halfExtents: [0.65, 0.95, 2.6] }, { shape: 'box', center: [0, 2.1, 3], halfExtents: [0.35, 0.45, 2] },
    { shape: 'box', center: [0, 3.08, -0.5], halfExtents: [7.3, 0.12, 0.8] }, { shape: 'box', center: [0, 2.33, 4.4], halfExtents: [2.4, 0.05, 0.65] }, { shape: 'box', center: [0, 3.3, 4.5], halfExtents: [0.06, 0.8, 0.8] },
  ],
  build: (b, { livery }) => seaplane(b, LIVERIES[livery ?? 'halic'] ?? LIVERIES['halic']!),
};

export default def;
