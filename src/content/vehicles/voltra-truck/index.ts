import type { SeatDef, VehicleDef, VehicleManifest, WheelDef } from '@contracts';
import { calliper, carPhysics, hull, part, wheel, WHEEL_NODES } from '@kit/vehicle/index.ts';
import { body } from './body.ts';
import { HIPS, interior } from './interior.ts';
import { AXLES, BACK, fold, FOLD_X, FRONT, ridge, side, TYRE } from './sheet.ts';
import manifest from './vehicle.json' with { type: 'json' };

const m = manifest as VehicleManifest, X = FOLD_X - 0.03 - TYRE.width / 2;

const wheels: WheelDef[] = WHEEL_NODES.map((node, i) => {
  const front = i < 2;
  return { node, position: [i % 2 ? X : -X, TYRE.radius, AXLES[front ? 0 : 1]], ...TYRE, steer: front, drive: true, handbrake: !front };
});

const seats: SeatDef[] = (['front', 'rear'] as const).flatMap((row) => ([-1, 1] as const).map((s): SeatDef => {
  const [x, y, z] = HIPS[row], left = s < 0, driver = row === 'front' && left, letter = left ? 'l' : 'r';
  return { id: driver ? 'driver' : row === 'front' ? 'front' : `rear.${letter}`, role: driver ? 'driver' : 'passenger', position: [x * s, y, z], entry: [s * 1.58, 0, z - 0.1], door: `door.${row[0]}${letter}`, pose: driver ? 'sit-drive' : 'sit-ride' };
}));

export default {
  ...m,
  physics: carPhysics('pickup', { ...m.dimensions, wheelbaseMid: (AXLES[0] + AXLES[1]) / 2 }, {
    mass: 3100, power: 600, topSpeedKmh: 209, gears: [1], redlineRpm: 14000, grip: 1.05, drift: 0.15, maxSteerDeg: 40, suspension: { hz: 1.7, damping: 0.5, travel: 0.22 }, centreOfMass: [0, 0.55, -0.1],
  }),
  wheels,
  seats,
  sound: { engine: 'electric', horn: 'car' },
  colliders: [
    hull([FRONT, 0, BACK].flatMap((z) => [side(z, fold(z)), side(z, 0.45), [side(z, ridge(z))[0], z === 0 ? fold(z) : ridge(z), z] as [number, number, number]])),
    hull([-2.2, -0.42, BACK].flatMap((z) => [side(z, ridge(z)), side(z, fold(z))])),
  ],
  build(b) {
    body(b);
    interior(b);
    const look = { rim: 'aero', rimSize: 0.66, color: '#2b2d30' } as const;
    b.mirrorX((c, s) => AXLES.forEach((z, axle) => {
      part(c, WHEEL_NODES[axle * 2 + (s > 0 ? 1 : 0)]!, [X, TYRE.radius, z], (n) => n.at(X, TYRE.radius, z, (w) => wheel(w, TYRE, look)));
      if (axle === 0) c.at(X, TYRE.radius, z, (w) => calliper(w, TYRE, 0.66, '#55585c'));
    }));
  },
} satisfies VehicleDef;
