import type { VehicleManifest } from '@contracts';
import { GeoFrame } from '@core/math/geo.ts';
import { expect, it } from 'vitest';
import routes from './data/routes.json' with { type: 'json' };

type District = { id: string; vehicles?: ReadonlyArray<{ vehicle: string; at: [number, number]; headingDeg?: number }> };
type Hull = { def: VehicleManifest; position: { x: number; y: number; z: number }; yaw: number };
const districts = import.meta.glob<District>('/src/content/districts/*/district.json', { eager: true, import: 'default' });
const manifests = Object.fromEntries(Object.values(import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' })).map((m) => [m.id, m]));
// By path: modules do not import each other.
const [berths] = Object.values(import.meta.glob<{ entangled(a: Hull, b: Hull): boolean }>('/src/modules/gameplay/boats/berths.ts', { eager: true }));
const SHIPS: Record<string, string> = { vapur: 'ferry-classic', tour: 'tour-boat', motor: 'passenger-motor', 'sea-bus': 'sea-bus', 'car-ferry': 'car-ferry' };
const hull = (id: string, x: number, z: number, yaw: number): Hull => ({ def: manifests[id]!, position: { x, y: 0, z }, yaw });

it('no district moors a boat where the ship of a ferry line docks', () => {
  const geo = new GeoFrame({ origin: [41.02, 28.975], metresPerDegree: { lat: 111054.3, lon: 84109.8 }, tileSize: 256 });
  const docks = routes.lines.flatMap((l) => l.berths.map((b) => ({ name: `${l.id} at ${b.pier}`, hull: hull(SHIPS[l.ship]!, b.x, b.z, b.yaw) }))), bad: string[] = [];
  let boats = 0;
  for (const d of Object.values(districts)) for (const v of d.vehicles ?? []) {
    if (manifests[v.vehicle]?.kind !== 'boat') continue;
    const { x, z } = geo.toLocal(v.at), moored = hull(v.vehicle, x, z, (-(v.headingDeg ?? 0) * Math.PI) / 180);
    boats++;
    for (const dock of docks) if (berths!.entangled(moored, dock.hull)) bad.push(`${v.vehicle} of ${d.id} lies in the ship of ${dock.name}`);
  }
  expect(boats).toBeGreaterThan(20);
  expect(bad).toEqual([]);
});
