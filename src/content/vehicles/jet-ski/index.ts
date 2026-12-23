import type { ModelBuilderApi, Vec3, VehicleDef } from '@contracts';
import { boatColliders, hullForm, jetSki } from '@kit/boat/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Same lines as the kit's jet ski, to lay the graphics exactly on its sides. */
const form = hullForm({ length: 3.3, beam: 1.18, draft: 0.26, freeboard: 0.24, bowRise: 0.16, entry: 0.6, bowShape: 0.7, rake: 1.1, transom: 0.86, transomFoot: -0.16, flare: 0.3, chine: { height: 0.45, width: 0.85 } });

/** Swoosh on the side: a band between two heights (share of the planking) from `a` to `c`. */
function swoosh(b: ModelBuilderApi, paint: string, a: number, c: number, lo: (t: number) => number, hi: (t: number) => number): void {
  const n = b.detail ? 14 : 6;
  b.mat(paint).mirrorX((m) => {
    for (let i = 0; i < n; i++) {
      const [p, q] = [i / n, (i + 1) / n];
      const at = (t: number, v: number): Vec3 => {
        const z = a + (c - a) * t, y = form.sheer(z) * v;
        return [form.half(z, y) + 0.012, y, z];
      };
      m.quad(at(q, lo(q)), at(p, lo(p)), at(p, hi(p)), at(q, hi(q)));
    }
  });
}

/** The kit's water scooter with a two-colour swoosh, a boarding step, saddle strap and the harbour registration. */
function draw(b: ModelBuilderApi): void {
  jetSki(b, {});
  if (b.lod === 2) return;
  swoosh(b, 'paint-2', -1.25, 1.5, (t) => 0.62 - 0.42 * t, (t) => 0.72 - 0.1 * t);
  swoosh(b, 'white', -0.9, 1.5, (t) => 0.38 - 0.28 * t, (t) => 0.5 - 0.34 * t);
  b.mirrorX((m) => m.mat('steel').tube([[0.1, 0.55, 1.28], [0.19, 0.6, 1.36], [0.19, 0.42, 1.44]], 0.016, { segments: 5 }));
  stern(b);
  for (const s of [1, -1]) b.sign('İST 3482', 0.44, 0.09, { x: s * (form.half(0.75, 0.2) + 0.03), y: 0.16, z: 0.75, ry: s * (-Math.PI / 2), background: '#f2f1ec', color: '#17191c', font: 'sans', glow: 0 });
}

/** Boarding platform and seat strap at the stern. */
function stern(b: ModelBuilderApi): void {
  b.mat('rubber', '#2a2c30').box(0.66, 0.05, 0.3, { y: 0.22, z: 1.68, bevel: 0.02 });
  b.mat('paint-2').box(0.36, 0.035, 0.07, { y: 0.695, z: 0.38, bevel: 0.01 });
  b.mat('iron-black').box(0.2, 0.05, 0.05, { y: 0.89, z: -0.34, bevel: 0.015 });
}

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 420, power: 130, topSpeedKmh: 105, length: 3.3, beam: 1.2, draft: 0.26, turnRate: 1.7, planing: 1 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: [0, 0.72, 0.1], entry: [1.2, 0.3, 0.3], pose: 'sit-drive' },
    { id: 'passenger.1', role: 'passenger', position: [0, 0.78, 0.75], entry: [-1.2, 0.3, 0.8], pose: 'sit-ride' },
  ],
  sound: { engine: 'outboard', horn: 'boat' },
  get colliders() {
    return boatColliders(manifest.id, draw);
  },
  build: draw,
};

export default def;
