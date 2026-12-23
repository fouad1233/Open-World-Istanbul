import type { ModelBuilderApi, VehicleManifest } from '@contracts';
import { METRO, metroTrain, railVehicle, roofFairing, type RailSet } from '@kit/rail/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const PINK = '#d6167a';
const STOPS = ['Kadıköy', 'Ayrılık Çeşmesi', 'Acıbadem', 'Ünalan', 'Göztepe', 'Yenisahra', 'Kozyatağı', 'Bostancı', 'Maltepe', 'Pendik'];

/** Extras of the cab cars: a hood in the line colour over the face and the line badge behind the cab. */
function badge(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  const h = (METRO.car - 0.5) / 2;
  b.at({ y: 3.56 }, (r) => roofFairing(r, 1.9, 2.4, 0.13, PINK, -h + 2.6));
  for (const s of [1, -1]) b.sign('M4', 0.46, 0.34, { x: s * 1.52, y: 1.32, z: -h + 2.05, ry: (-s * Math.PI) / 2, background: PINK, color: '#ffffff', glow: 0.3 });
}

function train(): RailSet {
  const set = metroTrain({ line: 'M4', destination: 'SABİHA GÖKÇEN', stops: STOPS, accent: PINK, doors: '#dfe3e6', seat: { paint: '#a3285f' } });
  return { ...set, cars: set.cars.map((c) => (c.kind === 'lead' ? { ...c, draw: (b, names) => { c.draw(b, names); badge(b); } } : c)) };
}

export default railVehicle(manifest as unknown as VehicleManifest, train(), { mass: 152000, topSpeedKmh: 80, acceleration: 1.1 }, { engine: 'train', horn: 'train' });
