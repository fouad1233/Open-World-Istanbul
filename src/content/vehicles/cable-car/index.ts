import type { ModelBuilderApi, VehicleManifest } from '@contracts';
import { CABLE_CABIN, cableCabin, couple, railVehicle, type Names } from '@kit/rail/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** The kit cabin, with the line name over the door, a skid rail, grab handles and roof corner lamps. */
function cabin(b: ModelBuilderApi, names: Names): void {
  cableCabin(b, { seats: 8, body: 'paint', accent: '#f1efe8', number: '7', names });
  // A cabin has no driver; the place by the door stands in for one, the game needs it.
  b.anchor('seat.driver', [0.3, CABLE_CABIN.floor, 0]);
  if (!b.detail) return;
  for (const s of [1, -1]) {
    b.sign('EYÜP · PİYER LOTİ', 0.92, 0.13, { x: s * 0.815, y: 1.99, z: 0, ry: (-s * Math.PI) / 2, background: '#17191c', color: '#ffd66b', glow: 0.6 });
    b.mat('steel').tube([[s * 0.93, 0.75, -0.5], [s * 0.985, 0.8, -0.5], [s * 0.985, 1.35, -0.5], [s * 0.93, 1.4, -0.5]], 0.014, { segments: 6 });
    b.mat('metal-painted', '#2d3033').box(0.07, 0.06, 1.7, { x: s * 0.55, y: 0 });
  }
}

const set = couple('cable-car', [{ kind: 'cabin', length: 2.24, pivots: [-0.2, 0.2] as const, draw: cabin }]);

export default railVehicle(manifest as unknown as VehicleManifest, set, { mass: 900, topSpeedKmh: 18, acceleration: 0.5 }, { engine: 'electric', horn: 'none' }, 'stand');
