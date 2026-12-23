import type { ModelBuilderApi, VehicleDef } from '@contracts';
import { boatColliders, hullForm, oar, sandal } from '@kit/boat/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Same lines as the kit's sandal, to put the rowlocks and the name exactly on its planking. */
const form = hullForm({ length: 4.6, beam: 1.61, draft: 0.24, freeboard: 0.42, bowRise: 0.3, sternRise: 0.1, entry: 0.55, run: 0.45, rake: 0.75, stem: 0.55, transom: 0.66, transomFoot: -0.02, fullness: 2.1, flare: 0.1 });
const LOCK_Z = 0.35;

/** A varnished sandal whose oars sit in the rowlocks with the blades on the water; nodes `oar.1` (starboard), `oar.2`. */
function draw(b: ModelBuilderApi): void {
  sandal(b, { oars: false });
  if (b.lod === 2) return;
  const x = form.half(LOCK_Z, 0.4) - 0.02, y = form.sheer(LOCK_Z) + 0.11;
  for (const s of [1, -1]) {
    // Pivot at the rowlock: the grip reaches inboard, the blade dips 16 degrees to the water.
    b.node(s > 0 ? 'oar.1' : 'oar.2', [s * x, y, LOCK_Z], (m) => m.at({ ry: s * (Math.PI / 2 - 0.12) }, (t) => t.at({ rx: 0.27 }, (u) => {
      u.at({ z: -0.72, y: -0.01 }, (k) => oar(k, { length: 2.6, paint: 'wood-dark#b07a42', blade: 'wood-painted#2f6fae' }));
      u.mat('leather', '#6b4327').at({ rx: Math.PI / 2, y: 0.02, z: -0.08 }, (k) => k.cylinder(0.034, 0.16, { segments: 6 }));
    })));
  }
  const z = -1.45, h = form.sheer(z) - 0.2, turn = Math.atan2(form.half(z + 0.2, h) - form.half(z - 0.2, h), 0.4);
  for (const s of [1, -1]) b.sign('NAZLI', 0.55, 0.11, { x: s * (form.half(z, h) + 0.025), y: h - 0.05, z, ry: s * (-Math.PI / 2 + turn), background: '#f0ece0', color: '#1f4d7a', font: 'serif', glow: 0 });
  // Cushion on the stern seat and a bailer's fender.
  b.mat('fabric', '#a8342c').box(0.62, 0.05, 0.3, { y: 0.2, z: 2.0, bevel: 0.02 });
}

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 320, power: 1.2, topSpeedKmh: 8, length: 4.6, beam: 1.6, draft: 0.24, turnRate: 0.7, planing: 0 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: [0, 0.2, 0], entry: [1.5, 0.3, 0], pose: 'sit-drive' },
    { id: 'passenger.1', role: 'passenger', position: [0, 0.2, 1.25], entry: [1.5, 0.3, 1.25], pose: 'sit-ride' },
    { id: 'passenger.2', role: 'passenger', position: [0, 0.2, -1.1], entry: [-1.5, 0.3, -1.1], pose: 'sit-ride' },
  ],
  sound: { engine: 'none', horn: 'none' },
  get colliders() {
    return boatColliders(manifest.id, draw);
  },
  build: draw,
};

export default def;
