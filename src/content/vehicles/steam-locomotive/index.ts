import type { ModelBuilderApi, VehicleManifest } from '@contracts';
import { couple, railVehicle, steamLocomotive, type RailSet } from '@kit/rail/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const RED = '#a3221c';

/** What makes this engine ours: brass bell and whistle, name plates on the smoke deflectors, a pilot under the buffer beam. */
function fittings(b: ModelBuilderApi): void {
  if (b.lod === 2) return void b.mat('metal-painted', RED).box(1.9, 0.6, 0.5, { y: 0.14, z: -5.37 });
  // Pilot: a red V of bars that sweeps the track.
  for (let i = -5; i <= 5; i++) {
    const x = i * 0.24, z = -5.62 + Math.abs(x) * 0.34;
    b.mat('metal-painted', RED).tube([[x * 0.82, 0.82, -5.12], [x, 0.14, z]], 0.028, { segments: 5 });
  }
  b.mat('metal-painted', RED).tube([[-1.2, 0.14, -5.21], [0, 0.14, -5.62], [1.2, 0.14, -5.21]], 0.04, { segments: 6 });
  if (!b.detail) return;
  for (const s of [1, -1]) b.sign('BOĞAZİÇİ', 0.95, 0.19, { x: s * 1.302, y: 2.72, z: -4.35, ry: (-s * Math.PI) / 2, background: '#8e1a16', color: '#f0d58a', glow: 0 });
  // Bell in its yoke between chimney and dome.
  b.mat('iron-black').mirrorX((s) => s.box(0.05, 0.42, 0.07, { x: 0.22, y: 3.44, z: -3.3 }));
  b.mat('brass').box(0.5, 0.05, 0.07, { y: 3.84, z: -3.3 }).at({ y: 3.55, z: -3.3 }, (q) => q.lathe([[0.17, 0], [0.13, 0.05], [0.11, 0.2], [0.05, 0.27], [0, 0.28]], { segments: 18 }));
  b.cylinder(0.035, 0.34, { x: 0.32, y: 3.35, z: 2.75, segments: 8 }).cylinder(0.07, 0.11, { x: 0.32, y: 3.68, z: 2.75, segments: 10 });
  // Brass rim of the smokebox door.
  b.at({ y: 2.62, z: -5.02, rx: Math.PI / 2 }, (q) => q.torus(0.7, 0.022, { segments: 32 }));
}

/** The far tender keeps its buffer beam, or the train would lose length. */
function beam(b: ModelBuilderApi): void {
  if (b.lod > 0) b.mat('metal-painted', RED).box(2.7, 0.46, 0.5, { y: 0.84, z: 3.62 });
}

function engine(): RailSet {
  const [loco, tender] = steamLocomotive({ number: '46 104' });
  return couple('steam-locomotive', [{ ...loco!, draw: (b, names) => { loco!.draw(b, names); fittings(b); } }, { ...tender!, draw: (b, names) => { tender!.draw(b, names); beam(b); } }]);
}

export default railVehicle(manifest as unknown as VehicleManifest, engine(), { mass: 138000, topSpeedKmh: 70, acceleration: 0.5 }, { engine: 'train', horn: 'train' });
