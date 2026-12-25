import type { ModelBuilderApi, VehicleDef, Vec3 } from '@contracts';
import { boatColliders, sail, sailingYacht } from '@kit/boat/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

// Rig of the kit's 12.4 m hull: mast step, boom height and length, truck, stem head.
const ZM = -0.99, BOOM = 2.2, ZB = 3.97, TOP = 16.5;
const MAIN: Vec3 = [0, BOOM, ZM], JIB: Vec3 = [0, 1.32, -6];
const from = (pivot: Vec3, x: number, y: number, z: number): Vec3 => [x - pivot[0], y - pivot[1], z - pivot[2]];

/** Kit sloop with its sails set as two nodes: `sail.main` swings about the mast, `sail.jib` about the stem head. */
function draw(b: ModelBuilderApi): void {
  sailingYacht(b, { sails: false, cover: 'canvas-awning#24406e' });
  b.node('sail.main', MAIN, (m) => {
    const at = (y: number, z: number): Vec3 => from(MAIN, 0, y, z);
    sail(m, [at(BOOM + 0.2, ZM + 0.14), at(BOOM + 0.25, ZB - 0.15), at(TOP - 0.3, ZM + 0.5), at(TOP - 0.3, ZM + 0.25)], { belly: 0.62 });
    if (!m.detail) return;
    // Battens, and the club's number.
    for (let i = 1; i < 5; i++) {
      const t = i / 5, y = BOOM + 0.22 + t * (TOP - BOOM - 0.52), end = ZB - 0.15 + t * (ZM + 0.5 - ZB + 0.15);
      m.mat('fabric', '#cfc9b8').tube([from(MAIN, 0.01, y, ZM + 0.2), from(MAIN, 0.62 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85)) * 0.95, y, (ZM + 0.2 + end) / 2), from(MAIN, 0.01, y, end)], 0.018, { segments: 3 });
    }
  });
  b.node('sail.jib', JIB, (m) => {
    const at = (x: number, y: number, z: number): Vec3 => from(JIB, x, y, z);
    sail(m, [at(0, 1.7, -5.88), at(0.55, 1.95, -0.1), at(0, TOP * 0.93, ZM - 0.05)], { belly: 0.7 });
  });
  if (b.lod === 2) return;
  for (const s of [1, -1]) b.sign('MELTEM · İST 1207', 1.5, 0.15, { x: s * 1.84, y: 0.66, z: 2.4, ry: s * (-Math.PI / 2 + 0.07), background: '#f4f3ee', color: '#1d3150', font: 'serif', glow: 0 });
}

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 8200, power: 32, topSpeedKmh: 16, length: 12.4, beam: 3.9, draft: 2.1, turnRate: 0.4, planing: 0 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: [0, 0.5, 5.02], entry: [2.6, 0.6, 3.8], pose: 'sit-drive' },
    { id: 'passenger.1', role: 'passenger', position: [0.55, 0.9, 3.35], entry: [2.6, 0.6, 3.35], pose: 'sit-ride' },
    { id: 'passenger.2', role: 'passenger', position: [-0.55, 0.9, 3.35], entry: [-2.6, 0.6, 3.35], pose: 'sit-ride' },
  ],
  sound: { engine: 'marine-diesel', horn: 'boat' },
  get colliders() {
    return boatColliders(manifest.id, draw);
  },
  build: draw,
};

export default def;
