/** Paratrike: the glider of the aircraft kit on a three-wheeled seat with an engine and a caged propeller. */
import type { ModelBuilderApi, SeatDef, Vec3, WheelDef } from '@contracts';
import { hidden, PARAGLIDER_SEATS, paraglider, strut } from '@kit/aircraft/index.ts';

const R = 0.22;
export const WHEELS: readonly WheelDef[] = ([['nose', 0, -1.15], ['left', -0.72, 0.5], ['right', 0.72, 0.5]] as const).map(([n, x, z]) => ({
  node: `wheel.${n}`, position: [x, R, z], radius: R, width: 0.1, steer: n === 'nose', drive: false, handbrake: n !== 'nose',
}));
export const SEATS: readonly SeatDef[] = [{ ...PARAGLIDER_SEATS[0]!, entry: [1.2, 0, 0] }];

const COLOURS: Record<string, readonly [string, string]> = { sea: ['fabric#1f6aa5', 'fabric#f3f0e6'], plum: ['fabric#7a2a86', 'fabric#f0b51e'] };
const PROP: Vec3 = [0, 1.05, 0.86];
const CAGE = 0.7;

export function paramotor(b: ModelBuilderApi, livery?: string): void {
  const [colour, second] = COLOURS[livery ?? ''] ?? (['fabric#e2571e', 'fabric#f3f0e6'] as const);
  paraglider(b, { colour, second });
  if (b.lod === 2) {
    b.mat('metal-painted', '#2f3338').box(1.5, 0.3, 1.5, { y: 0.15, z: -0.3 });
    return;
  }
  const n = b.detail ? 10 : 5, steel = (from: Vec3, to: Vec3, r = 0.028): void => void strut(b.mat('chrome'), from, to, r, r, { segments: n });
  // Frame: keel to the nose wheel, rear axle, uprights to the engine mount.
  steel([0, 0.3, 0.45], [0, 0.34, -0.95], 0.035);
  steel([0, 0.34, -0.95], [0, R, -1.15]);
  steel([-0.72, R, 0.5], [0, 0.34, 0.42], 0.035);
  steel([0.72, R, 0.5], [0, 0.34, 0.42], 0.035);
  for (const x of [-1, 1]) {
    steel([x * 0.24, 0.34, 0.4], [x * 0.24, 1.5, 0.46]);
    steel([x * 0.24, 0.34, 0.4], [x * 0.12, 0.34, -0.55], 0.022);
    steel([x * 0.24, 1.5, 0.46], [x * 0.24, 1.52, 0]);
    steel([x * 0.24, 0.62, 0.1], [x * 0.24, 0.34, -0.3], 0.02);
  }
  steel([-0.24, 1.5, 0.46], [0.24, 1.5, 0.46]);
  steel([-0.3, 0.36, -0.82], [0.3, 0.36, -0.82], 0.022);
  b.mat('rubber', '#202225').box(0.16, 0.035, 0.1, { x: -0.23, y: 0.36, z: -0.82 }).box(0.16, 0.035, 0.1, { x: 0.23, y: 0.36, z: -0.82 });
  // Fuel tank under the seat, two-stroke engine with cooling fins and exhaust behind the back.
  b.mat('plastic', '#e9e6da').box(0.42, 0.22, 0.34, { y: 0.34, z: 0.2, round: 0.06 });
  b.mat('metal-painted', '#2a2d31').box(0.3, 0.3, 0.22, { y: 0.9, z: 0.6, round: 0.05 });
  if (b.detail) for (let i = 0; i < 5; i++) b.mat('steel').box(0.36, 0.015, 0.2, { y: 1.2 + i * 0.035, z: 0.6 });
  b.mat('steel', '#8a8078').tube([[0.14, 1.0, 0.62], [0.3, 0.75, 0.68], [0.3, 0.6, 0.45]], 0.045, { segments: n, elbow: 0.12 });
  // Cage: two rings, spokes and netting arms round the propeller.
  for (const [r, z] of [[CAGE, PROP[2] + 0.05], [CAGE * 0.72, PROP[2] - 0.12]] as const) b.at({ y: PROP[1], z, rx: Math.PI / 2 }, (c) => c.mat('chrome').torus(r, 0.016, { segments: c.detail ? 36 : 14 }));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2, rim: Vec3 = [Math.cos(a) * CAGE, PROP[1] + Math.sin(a) * CAGE, PROP[2] + 0.05];
    steel([0, PROP[1], PROP[2] - 0.2], [rim[0] * 0.72, PROP[1] + (rim[1] - PROP[1]) * 0.72, PROP[2] - 0.12], 0.014);
    steel([rim[0] * 0.72, PROP[1] + (rim[1] - PROP[1]) * 0.72, PROP[2] - 0.12], rim, 0.014);
  }
  steel([0, PROP[1], 0.66], [0, PROP[1], PROP[2]], 0.04);
  const blades = (c: ModelBuilderApi): void => {
    c.mat('carbon').cylinder(0.07, 0.09, { z: 0, y: -0.045, segments: 10 });
    for (const s of [0, Math.PI]) c.at({ rz: s }, (d) => d.at({ y: 0.34, ry: 0.35 }, (e) => e.mat('wood-dark').box(0.12, 0.52, 0.02, { y: -0.26, round: 0.008 }).mat('metal-painted', '#f0b51e').box(0.11, 0.08, 0.022, { y: 0.26 })));
  };
  if (b.detail) b.node('prop', PROP, blades);
  else b.at(PROP[0], PROP[1], PROP[2], blades);
  hidden(b, 'prop.blur', PROP, (c) => c.at({ rx: Math.PI / 2 }, (d) => d.mat('glass', '#9aa3a8').cylinder(0.62, 0.004, { segments: 28 })));
  // Wheels with tyres, rims and spokes; the fork of the nose wheel is the strut above.
  for (const w of WHEELS) {
    const spin = (c: ModelBuilderApi): void => {
      c.at({ rz: Math.PI / 2 }, (d) => d.mat('rubber', '#1c1d1f').torus(R - 0.055, 0.055, { segments: c.detail ? 20 : 8 }).mat('chrome').cylinder(R - 0.09, 0.05, { y: -0.025, segments: c.detail ? 16 : 8 }));
      if (c.detail) for (let i = 0; i < 3; i++) c.at({ rx: (i / 3) * Math.PI }, (d) => d.mat('metal-painted', '#2f3338').box(0.055, 0.25, 0.03, { y: -0.125 }));
    };
    if (b.detail) b.node(w.node, w.position, spin);
    else b.at(...w.position, spin);
  }
  // Position lamps on the rim of the cage and a head lamp between the pilot's feet.
  b.mat('led-green').sphere(0.03, { x: CAGE, y: PROP[1], z: PROP[2] + 0.05, segments: 6 });
  b.mat('led-red').sphere(0.03, { x: -CAGE, y: PROP[1], z: PROP[2] + 0.05, segments: 6 });
  b.mat('headlight').box(0.1, 0.07, 0.04, { y: 0.45, z: -0.98, round: 0.015 });
  b.mat('taillight').box(0.08, 0.05, 0.03, { y: 1.5, z: 0.49 });
  b.anchor('exhaust', [0.3, 0.6, 0.45]);
}
