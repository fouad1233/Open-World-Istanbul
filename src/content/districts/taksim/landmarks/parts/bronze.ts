import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';

type Slice = readonly [y: number, rx: number, rz: number, x?: number, z?: number];
type Arm = 'down' | 'raised' | 'forward' | 'chest' | 'hip';

export interface FigureOptions {
  right?: Arm;
  left?: Arm;
  /** `coat` knee-long civil coat, `tunic` soldier with breeches, `dress` woman in a long robe, `cape` officer. */
  dress?: 'coat' | 'tunic' | 'dress' | 'cape';
  hat?: 'none' | 'kalpak' | 'cap' | 'scarf';
  holds?: 'flag' | 'rifle';
  /** One knee on the ground. */
  kneel?: boolean;
}

/** Hand positions of a figure 1.8 m tall for its right side (+X is its left); the elbow comes first. */
const ARMS: Record<Arm, readonly [Vec3, Vec3]> = {
  down: [[0.29, 1.12, 0.03], [0.27, 0.86, -0.04]],
  raised: [[0.4, 1.58, -0.08], [0.36, 1.92, -0.16]],
  forward: [[0.33, 1.25, -0.22], [0.26, 1.34, -0.52]],
  chest: [[0.31, 1.16, -0.03], [0.1, 1.24, -0.2]],
  hip: [[0.4, 1.17, 0.06], [0.2, 0.98, -0.06]],
};
export const BRONZE = '#5d4a33';

function oval(b: ModelBuilderApi, slices: readonly Slice[], n = b.detail ? 9 : 6): void {
  b.at({ rx: -Math.PI / 2 }, (c) => c.loft(slices.map(([y, rx, rz, x = 0, z = 0]) => ({
    z: y, outline: Array.from({ length: n }, (_, i): Vec2 => { const a = (i / n) * Math.PI * 2; return [x + rx * Math.cos(a), -z + rz * Math.sin(a)]; }),
  })), { smooth: true }));
}

/** Bronze person of nobody in particular, 1.8 m tall without hat, looking to -Z. About 500 triangles. */
export function figure(b: ModelBuilderApi, o: FigureOptions = {}): void {
  const { right = 'down', left = 'down', dress = 'coat', hat = 'none', holds, kneel = false } = o;
  b.mat('copper-green', BRONZE);
  if (b.lod === 2) return void b.box(0.55, 1.75, 0.4, { skip: 'b' });
  b.at({ y: kneel ? -0.42 : 0 }, (c) => {
    const hem = dress === 'dress' ? 0.02 : dress === 'cape' ? 0.12 : dress === 'coat' ? 0.45 : 0.78, wide = dress === 'dress' ? 0.3 : dress === 'cape' ? 0.33 : 0.23;
    if (dress !== 'dress') {
      if (kneel) {
        oval(c, [[0.42, 0.09, 0.3, 0.12, 0.2], [0.6, 0.09, 0.13, 0.12, 0.02], [0.9, 0.1, 0.12, 0.08]], 7);
        oval(c, [[0.42, 0.06, 0.14, -0.14, -0.36], [0.56, 0.07, 0.08, -0.14, -0.32], [0.86, 0.09, 0.14, -0.13, -0.26], [0.98, 0.09, 0.12, -0.08]], 7);
      } else for (const x of [-0.11, 0.11]) oval(c, [[0, 0.055, 0.14, x, -0.04], [0.09, 0.06, 0.09, x, 0], [0.45, 0.08, 0.085, x], [0.95, 0.1, 0.11, x * 0.8]], 7);
    }
    oval(c, [[kneel ? Math.max(hem, 0.6) : hem, wide, wide * 0.78], [0.96, 0.19, 0.145], [1.1, 0.18, 0.13], [1.32, 0.225, 0.15], [1.42, 0.2, 0.12], [1.5, 0.07, 0.07], [1.56, 0.058, 0.065]]);
    if (dress === 'cape') oval(c, [[0.1, 0.4, 0.18, 0, 0.16], [0.9, 0.31, 0.16, 0, 0.09], [1.45, 0.2, 0.12, 0, 0.03]], 8);
    oval(c, [[1.54, 0.05, 0.07, 0, -0.01], [1.6, 0.075, 0.095, 0, -0.01], [1.69, 0.082, 0.105], [1.77, 0.066, 0.085, 0, 0.01], [1.81, 0.02, 0.03, 0, 0.01]], 8);
    if (hat === 'kalpak') oval(c, [[1.69, 0.1, 0.12], [1.87, 0.092, 0.115], [1.88, 0.05, 0.06]], 8);
    if (hat === 'cap') oval(c, [[1.7, 0.095, 0.13, 0, -0.02], [1.78, 0.115, 0.135], [1.81, 0.08, 0.1]], 8);
    if (hat === 'scarf') oval(c, [[1.4, 0.17, 0.14, 0, 0.03], [1.6, 0.11, 0.13, 0, 0.03], [1.76, 0.1, 0.12, 0, 0.02], [1.84, 0.04, 0.05, 0, 0.02]], 8);
    for (const [pose, s] of [[left, 1], [right, -1]] as const) {
      const [e, h] = ARMS[pose], elbow: Vec3 = [e[0] * s, e[1], e[2]], hand: Vec3 = [h[0] * s, h[1], h[2]], n = c.detail ? 7 : 5;
      c.tube([[0.2 * s, 1.37, 0], elbow, hand], 0.058, { segments: n }).sphere(0.055, { x: hand[0], y: hand[1] - 0.055, z: hand[2], segments: n });
      if (s < 0 && holds === 'rifle') c.at({ x: hand[0], y: hand[1], z: hand[2], rx: 0.12 }, (d) => d.box(0.05, 1.5, 0.07, { y: -0.85 }));
      if (s < 0 && holds === 'flag') c.at({ x: hand[0], y: hand[1], z: hand[2], rz: 0.1 }, (d) => { d.cylinder(0.022, 3, { y: -1.4, segments: 6 }); d.at(0.55, 0.62, 0, (f) => f.box(1.05, 0.72, 0.05, { bevel: 0.02 })); });
    }
  });
}
