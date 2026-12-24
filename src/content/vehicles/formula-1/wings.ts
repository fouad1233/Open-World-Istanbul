/** Front and rear wing: blades drawn from stations along the span, end plates, pylons. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { slab } from '@kit/vehicle/index.ts';

/** Leading edge, chord and angle (nose down = positive) of a blade at one place of its half span. */
export interface Station {
  x: number;
  y: number;
  z: number;
  chord: number;
  tilt: number;
}

/** Wing section `[along the chord, height]` in shares of the chord, hollow side up. */
const FOIL: readonly Vec2[] = [[0, 0.012], [0.03, 0.045], [0.12, 0.05], [0.4, 0.012], [0.75, 0.02], [1, 0.06], [1, 0.045], [0.72, -0.03], [0.35, -0.065], [0.08, -0.04]];
const FAR_FOIL: readonly Vec2[] = [[0, 0.01], [0.4, 0.02], [1, 0.06], [0.4, -0.05]];

/** Both halves of a blade; the first station lies in the middle or at the nose. */
export function blade(b: ModelBuilderApi, stations: readonly Station[]): void {
  const foil = b.lod === 0 ? FOIL : FAR_FOIL, n = foil.length, pos: number[] = [], idx: number[] = [];
  const list = b.lod === 2 ? [stations[0]!, stations[stations.length - 1]!] : stations;
  for (const s of list) for (const [f, h] of foil) {
    const c = Math.cos(s.tilt), k = Math.sin(s.tilt), z = f * s.chord, y = h * s.chord;
    pos.push(s.x, s.y + z * k + y * c, s.z + z * c - y * k);
  }
  for (let i = 0; i < list.length - 1; i++) for (let k = 0; k < n; k++) {
    const p = i * n + k, q = i * n + ((k + 1) % n);
    idx.push(p, q + n, q, p, p + n, q + n);
  }
  b.mirrorX((c) => c.mesh(pos, idx));
}

export function frontWing(b: ModelBuilderApi): void {
  // Main plane, then two flaps that rise towards the end plates.
  b.mat('carbon').ao(1);
  blade(b, [{ x: 0, y: 0.135, z: -2.62, chord: 0.27, tilt: 0.02 }, { x: 0.22, y: 0.13, z: -2.6, chord: 0.27, tilt: 0.03 }, { x: 0.45, y: 0.1, z: -2.54, chord: 0.26, tilt: 0.06 }, { x: 0.7, y: 0.095, z: -2.47, chord: 0.25, tilt: 0.1 }, { x: 0.89, y: 0.105, z: -2.42, chord: 0.25, tilt: 0.12 }]);
  b.mat('paint');
  blade(b, [{ x: 0.1, y: 0.175, z: -2.375, chord: 0.16, tilt: 0.2 }, { x: 0.3, y: 0.165, z: -2.36, chord: 0.17, tilt: 0.3 }, { x: 0.6, y: 0.145, z: -2.31, chord: 0.18, tilt: 0.42 }, { x: 0.89, y: 0.15, z: -2.24, chord: 0.17, tilt: 0.45 }]);
  b.mat('white');
  if (b.lod < 2) blade(b, [{ x: 0.12, y: 0.225, z: -2.23, chord: 0.12, tilt: 0.35 }, { x: 0.3, y: 0.232, z: -2.21, chord: 0.13, tilt: 0.5 }, { x: 0.6, y: 0.235, z: -2.16, chord: 0.14, tilt: 0.65 }, { x: 0.89, y: 0.24, z: -2.1, chord: 0.13, tilt: 0.68 }]);
  b.mirrorX((c) => {
    c.at({ x: 0.893 }, (d) => slab(d.mat('paint'), [[-2.46, 0.055], [-2.02, 0.055], [-1.98, 0.12], [-2.0, 0.3], [-2.1, 0.315], [-2.34, 0.2], [-2.46, 0.13]], 0.012));
    if (b.lod === 2) return;
    c.mat('carbon').box(0.07, 0.01, 0.42, { x: 0.905, y: 0.055, z: -2.2 });
    // Pylons between nose and main plane.
    c.at({ x: 0.065 }, (d) => slab(d, [[-2.56, 0.13], [-2.38, 0.13], [-2.3, 0.22], [-2.44, 0.22]], 0.012));
    if (b.detail) for (const x of [0.34, 0.62]) c.at({ x }, (d) => slab(d.mat('carbon'), [[-2.42, 0.13], [-2.2, 0.21], [-2.1, 0.28], [-2.13, 0.29], [-2.26, 0.235], [-2.42, 0.16]], 0.007));
  });
}

export function rearWing(b: ModelBuilderApi): void {
  const span = 0.555, z = 2.2, y = 0.8;
  const row = (dy: number, dz: number, chord: number, tilt: number): Station[] => [0, 0.5, 1].map((t) => ({ x: span * t, y: y + dy - 0.012 * (1 - t), z: z + dz, chord, tilt }));
  b.mat('carbon').ao(1);
  blade(b, row(0, 0, 0.23, 0.18));
  b.mat('paint');
  blade(b, row(0.062, 0.21, 0.14, 0.55));
  b.mat('white');
  if (b.lod < 2) blade(b, row(0.138, 0.31, 0.085, 0.8));
  b.mirrorX((c) => {
    c.at({ x: span + 0.006 }, (d) => slab(d.mat('paint'), END_PLATE, 0.013));
    if (b.lod === 2) return;
    // The plates continue down to the diffuser as slim legs.
    const leg: Vec3[] = [[span, 0.58, 2.34], [0.53, 0.42, 2.38], [0.5, 0.25, 2.36]];
    c.mat('carbon').tube(leg, 0.018, { segments: 5 });
    c.at({ x: 0.05 }, (d) => slab(d.mat('iron-black'), [[2.0, 0.34], [2.14, 0.34], [2.16, 0.7], [2.2, 0.86], [2.3, 0.885], [2.34, 0.86], [2.36, 0.88], [2.31, 0.915], [2.18, 0.9], [2.1, 0.78], [2.06, 0.6]], 0.012));
    c.at({ x: span + 0.014, y: 0.84, z: 2.555 }, (d) => d.mat('taillight').box(0.012, 0.09, 0.02, { y: -0.045 }).mat('indicator').box(0.014, 0.03, 0.02, { y: -0.085 }));
  });
}

/** `[z, y]` of the rear end plate, flat enough for a flower. */
export const END_PLATE: readonly Vec2[] = [[2.14, 0.6], [2.42, 0.56], [2.56, 0.66], [2.57, 0.965], [2.2, 0.965], [2.12, 0.86]];
