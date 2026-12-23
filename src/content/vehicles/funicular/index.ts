import type { ModelBuilderApi, VehicleManifest } from '@contracts';
import { kabatasCar, railVehicle, roofUnit, type RailSet } from '@kit/rail/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const BLUE = '#1f5fa8';

/** Line lettering between the middle doors, a red pinstripe under the windows and the ventilation on the roof. */
function livery(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  for (const s of [1, -1]) {
    b.sign('F1  KABATAŞ · TAKSİM', 1.34, 0.2, { x: s * 1.292, y: 1.08, z: -0.26, ry: (-s * Math.PI) / 2, background: BLUE, color: '#ffffff', glow: 0.2 });
    for (const z of [-2.62, 0, 2.62]) b.mat('plastic', '#c8202c').box(0.012, 0.05, 1.36, { x: s * 1.278, y: 0.98, z: z - 0.22 });
  }
  b.at({ y: 3.33 }, (r) => roofUnit(r, 1.3, 3, 0.2, { fans: 2, paint: '#b9bfc3' }));
}

function cars(): RailSet {
  const set = kabatasCar({ accent: BLUE, dark: '#24344d', name: 'TAKSİM' });
  return { ...set, id: `f1 ${set.id}`, cars: set.cars.map((c) => ({ ...c, draw: (b, names) => { c.draw(b, names); livery(b); } })) };
}

export default railVehicle(manifest as unknown as VehicleManifest, cars(), { mass: 38000, topSpeedKmh: 43, acceleration: 0.8 }, { engine: 'electric', horn: 'tram' });
