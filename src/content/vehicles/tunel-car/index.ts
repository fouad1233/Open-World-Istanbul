import type { ModelBuilderApi, VehicleManifest } from '@contracts';
import { railVehicle, tunelCar, type RailSet } from '@kit/rail/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const CLARET = '#7d1d22';

/** Raised brass lettering and mouldings in the panels between the doors, a brass rail along the roof. */
function brass(b: ModelBuilderApi): void {
  if (!b.detail) return;
  for (const s of [1, -1]) {
    // The panels lean with the posts: the higher a part, the further it sits to the front.
    for (const [z, w] of [[-3.25, 1.7], [0, 1.7], [3.25, 1.7]] as const) for (const y of [0.9, 1.34]) b.mat('brass').box(0.014, 0.025, w, { x: s * 1.278, y, z: z - y * 0.13 });
    for (const [z, text] of [[0, 'TÜNEL'], [-3.25, '1875'], [3.25, '1875']] as const) {
      b.at({ x: s * 1.285, y: 1.02, z: z - 0.15, ry: (-s * Math.PI) / 2 }, (t) => t.mat('brass').text(text, 0.22, { depth: 0.014, weight: 0.2 }));
    }
    b.mat('brass').tube([[s * 0.95, 3.34, -6.6], [s * 0.95, 3.42, -6.4], [s * 0.95, 3.42, 6.4], [s * 0.95, 3.34, 6.6]], 0.022, { segments: 6 });
  }
}

function car(): RailSet {
  const set = tunelCar({ body: 'paint', accent: CLARET, dark: CLARET, seat: '#6d4023' });
  return { ...set, id: `tunel ${set.id}`, cars: set.cars.map((c) => ({ ...c, draw: (b, names) => { c.draw(b, names); brass(b); } })) };
}

export default railVehicle(manifest as unknown as VehicleManifest, car(), { mass: 24000, topSpeedKmh: 25, acceleration: 0.6 }, { engine: 'electric', horn: 'tram' });
