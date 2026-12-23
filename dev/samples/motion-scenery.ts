/** What people touch in the contact sheets: chairs, wheels, rods. Only for judging the clips. */
import type { ClipId, Pose } from '../../src/kit/person/motion/index.ts';
import type { Stick } from './motion-figure.ts';

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r = 0.008): Stick[] => [
  [[x0, y0, z0], [x1, y0, z0], r], [[x0, y0, z1], [x1, y0, z1], r], [[x0, y1, z0], [x1, y1, z0], r], [[x0, y1, z1], [x1, y1, z1], r],
  [[x0, y0, z0], [x0, y1, z0], r], [[x1, y0, z0], [x1, y1, z0], r], [[x0, y0, z1], [x0, y1, z1], r], [[x1, y0, z1], [x1, y1, z1], r],
  [[x0, y0, z0], [x0, y0, z1], r], [[x1, y0, z0], [x1, y0, z1], r], [[x0, y1, z0], [x0, y1, z1], r], [[x1, y1, z0], [x1, y1, z1], r],
];

export const SCENERY: Partial<Record<ClipId, (u: number, pose: Pose) => Stick[]>> = {
  lean: () => [[[-0.4, 0, 0.27], [-0.4, 1.8, 0.27], 0.01], [[0.4, 0, 0.27], [0.4, 1.8, 0.27], 0.01], [[-0.4, 1, 0.27], [0.4, 1, 0.27], 0.01]],
  'lean.rail': () => [[[-0.7, 1.03, -0.42], [0.7, 1.03, -0.42], 0.022], [[-0.65, 0, -0.42], [-0.65, 1, -0.42], 0.012], [[0.65, 0, -0.42], [0.65, 1, -0.42], 0.012]],
};

const chair = (y = 0.45): Stick[] => [...box(-0.21, 0, -0.27, 0.21, y - 0.01, 0.16), [[-0.21, y, 0.17], [-0.21, y + 0.42, 0.2], 0.008], [[0.21, y, 0.17], [0.21, y + 0.42, 0.2], 0.008], [[-0.21, y + 0.4, 0.2], [0.21, y + 0.4, 0.2], 0.012]];
const table = (): Stick[] => box(-0.4, 0, -0.75, 0.4, 0.735, -0.24);
const ring = (cy: number, cz: number, r: number, tilt: number): Stick[] => Array.from({ length: 24 }, (_, i): Stick => {
  const p = (k: number): [number, number, number] => {
    const a = (k / 24) * Math.PI * 2, up = Math.sin(a) * r;
    return [Math.cos(a) * r, cy + up * Math.cos(tilt), cz - up * Math.sin(tilt)];
  };
  return [p(i), p(i + 1), 0.012];
});
const floor = (y: number, z: number): Stick[] => [[[-0.5, y, z], [0.5, y, z], 0.006]];
const seatBlock = (y: number): Stick[] => [[[-0.22, y - 0.02, 0.1], [-0.22, y - 0.02, -0.35], 0.012], [[0.22, y - 0.02, 0.1], [0.22, y - 0.02, -0.35], 0.012]];

Object.assign(SCENERY, {
  sit: () => chair(), 'sit.crossed': () => chair(), 'sit.forward': () => chair(),
  'sit-ground.edge': () => floor(0, -0.12),
  'sit-drive': () => [...seatBlock(0.3), ...ring(0.685, -0.44, 0.185, 0.42)], 'sit-ride': () => seatBlock(0.3),
  'sit-ride.motorcycle': () => [...seatBlock(0.8), [[-0.42, 1.03, -0.57], [0.42, 1.03, -0.57], 0.014], [[-0.25, 0.32, -0.12], [0.25, 0.32, -0.12], 0.012]],
  'sit-ride.bicycle': (u: number) => {
    const a = Math.PI * 2 * u, y = 0.17 * Math.cos(a), z = -0.17 * Math.sin(a);
    return [[[0, 0.95, 0.03], [0, 0.94, -0.18], 0.03], [[-0.3, 1.03, -0.63], [0.3, 1.03, -0.63], 0.012], [[0, 0.29, -0.2], [-0.08, 0.29 + y, -0.2 + z], 0.01], [[0, 0.29, -0.2], [0.08, 0.29 - y, -0.2 - z], 0.01],
      [[-0.07, 0.29 + y, -0.2 + z], [-0.16, 0.29 + y, -0.2 + z], 0.014], [[0.07, 0.29 - y, -0.2 - z], [0.16, 0.29 - y, -0.2 - z], 0.014]];
  },
  'sit-eat': () => [...chair(), ...table()], 'sit-tea': () => [...chair(), ...table()],
} satisfies typeof SCENERY);

const between = (a: readonly number[], b: readonly number[], t: number): [number, number, number] => [a[0]! + (b[0]! - a[0]!) * t, a[1]! + (b[1]! - a[1]!) * t, a[2]! + (b[2]! - a[2]!) * t];
Object.assign(SCENERY, {
  fish: () => [...SCENERY['lean.rail']!(0, new Float32Array(0)), [[0.07, 0.93, -0.17], between([0.07, 0.93, -0.17], [0, 2.7, -2.6], 0.4), 0.012]],
  cook: () => box(-0.45, 0, -0.75, 0.45, 0.88, -0.27), 'cook.doner': () => [[[0, 0.95, -0.55], [0, 1.6, -0.55], 0.1, [150, 90, 60]]],
  'push-cart': () => [[[-0.35, 0.96, -0.5], [0.35, 0.96, -0.5], 0.014], ...box(-0.35, 0.3, -1.5, 0.35, 0.85, -0.6)],
  'push-cart.wait': () => [[[-0.35, 0.96, -0.5], [0.35, 0.96, -0.5], 0.014], ...box(-0.35, 0.3, -1.5, 0.35, 0.85, -0.6)],
  carry: () => box(-0.2, 0.96, -0.55, 0.2, 1.2, -0.2), 'carry.walk': () => box(-0.2, 0.96, -0.55, 0.2, 1.2, -0.2),
  'play-saz': () => [...chair(), [[0.16, 0.76, -0.26], [0.02, 0.82, -0.27], 0.09, [170, 110, 60]], [[0.0, 0.83, -0.3], [-0.62, 1.08, -0.36], 0.014, [90, 60, 40]]],
  pet: () => [[[-0.14, 0.16, -0.5], [0.12, 0.16, -0.5], 0.06, [150, 140, 130]]],
  sweep: (u: number) => {
    const s = Math.cos(Math.PI * 8 * u);
    return [[[0.34 * s - 0.05, 0.04, -0.72], [0.12 + 0.05 * s, 1.42, -0.22], 0.012]];
  },
} satisfies typeof SCENERY);

const water = (): Stick[] => [[[-0.7, 1.42, 0.8], [0.7, 1.42, 0.8], 0.006, [90, 150, 190]], [[-0.7, 1.42, -0.8], [0.7, 1.42, -0.8], 0.006, [90, 150, 190]], [[-0.7, 1.42, -0.8], [-0.7, 1.42, 0.8], 0.006, [90, 150, 190]], [[0.7, 1.42, -0.8], [0.7, 1.42, 0.8], 0.006, [90, 150, 190]]];
const car = (): Stick[] => [...seatBlock(0.3), ...ring(0.685, -0.44, 0.185, 0.42), ...box(-0.42, -0.02, -0.85, 0.5, 1.12, 0.3), [[-1.2, -0.2, 0], [-0.45, -0.2, 0], 0.006]];
Object.assign(SCENERY, {
  swim: water, tread: water, 'enter-car': car, 'exit-car': car,
  climb: (u: number) => [[[-0.24, 0, -0.4], [-0.24, 2.3, -0.4], 0.014], [[0.24, 0, -0.4], [0.24, 2.3, -0.4], 0.014], ...Array.from({ length: 8 }, (_, i): Stick => {
    const y = 0.3 * ((i + 100.5 - u * 2) % 8);
    return [[-0.24, y, -0.4], [0.24, y, -0.4], 0.012];
  })],
} satisfies typeof SCENERY);
