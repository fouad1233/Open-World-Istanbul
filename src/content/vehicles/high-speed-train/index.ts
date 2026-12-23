import type { ModelBuilderApi, Vec2, VehicleManifest } from '@contracts';
import { HIGH_SPEED, highSpeedTrain, railVehicle, RailShell, swoosh, type ProfileCorner, type RailSet } from '@kit/rail/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const TURQUOISE = '#12b3bf';
// The same skin as the cab car of the kit, so that paint laid on it follows the nose.
const SECTION: readonly ProfileCorner[] = [[1.2, 0.42], [1.42, 0.9, 0.6], [1.47, 1.7, 2.5], [1.42, 2.7, 3], [1.2, 3.55, 0.8], [0.6, 3.86, 1], [0, 3.89]];
const RAKE: readonly Vec2[] = [[0.42, 0.75], [0.9, 0.12], [1.25, 0], [1.6, 0.28], [2.1, 1.35], [2.5, 2.35], [3, 3.5], [3.5, 4.75], [3.89, 5.75]];

/** A turquoise blade that starts at the tip of the nose and climbs towards the cab door, and the train's number. */
function blade(b: ModelBuilderApi): void {
  const h = (HIGH_SPEED.car - 0.5) / 2;
  const shell = new RailShell({ length: h * 2, profile: SECTION, front: { depth: 6, power: 2.15, rake: RAKE } }, b.lod);
  const tip = shell.range[0];
  for (const side of [1, -1] as const) {
    swoosh(b, shell, side, [[tip, 1.1], [-h + 2.5, 1.14], [-h + 4.6, 1.75], [-h + 6.5, 2.62]], [[tip, 0.92], [-h + 2.5, 0.92], [-h + 4.6, 1.42], [-h + 6.5, 2.56]], TURQUOISE, 0.008);
    if (b.detail) shell.on(b, -h + 5.6, 1.5, side, (m) => m.sign('TURKUAZ 250', 1.1, 0.16, { z: -0.015, background: '#1a2c55', color: '#ffffff', glow: 0 }));
  }
}

function train(): RailSet {
  const set = highSpeedTrain({ destination: 'ANKARA', accent: TURQUOISE, dark: TURQUOISE });
  return { ...set, id: `turkuaz ${set.id}`, cars: set.cars.map((c) => (c.kind === 'lead' ? { ...c, draw: (b, names) => { c.draw(b, names); blade(b); } } : c)) };
}

export default railVehicle(manifest as unknown as VehicleManifest, train(), { mass: 220000, topSpeedKmh: 250, acceleration: 0.7 }, { engine: 'electric', horn: 'train' });
