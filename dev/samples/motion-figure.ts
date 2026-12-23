/** A mannequin of shaded capsules on the CPU: judges movement before the real bodies exist and without a GPU. */
import { B, REFERENCE_RIG, solveSkeleton, type Pose, type Rig } from '../../src/kit/person/motion/index.ts';
import type { BoneName } from '../../src/kit/person/skeleton.ts';

export type Rgb = readonly [number, number, number];
type P3 = readonly [number, number, number];
type Part = readonly [bone: BoneName, from: P3, to: P3, r0: number, r1: number, color: Rgb];

/** Something the person touches, model space: from, to, radius, colour. */
export type Stick = readonly [from: P3, to: P3, radius: number, color?: Rgb];

const LEFT: Rgb = [90, 140, 210], RIGHT: Rgb = [220, 120, 80], BODY: Rgb = [205, 200, 190], SKIN: Rgb = [235, 190, 160], DARK: Rgb = [70, 60, 60];

const side = (s: 'l' | 'r', c: Rgb): Part[] => {
  const m = s === 'l' ? -1 : 1;
  return [
    [`upperarm.${s}`, [0, 0, 0], [0, -0.3, 0], 0.05, 0.04, c], [`forearm.${s}`, [0, 0, 0], [0, -0.25, 0], 0.041, 0.028, c],
    [`hand.${s}`, [0, -0.02, 0.018], [0, -0.09, 0.018], 0.02, 0.02, SKIN], [`hand.${s}`, [0, -0.02, -0.018], [0, -0.09, -0.018], 0.02, 0.02, SKIN],
    // The palm is marked dark.
    [`hand.${s}`, [-0.014 * m, -0.06, 0], [-0.014 * m, -0.075, 0], 0.018, 0.018, DARK],
    [`fingers.${s}`, [0, 0, 0.02], [0, -0.085, 0.015], 0.013, 0.01, SKIN], [`fingers.${s}`, [0, 0, -0.02], [0, -0.085, -0.015], 0.013, 0.01, SKIN],
    [`thumb.${s}`, [0, 0, 0], [0, -0.05, -0.02], 0.012, 0.01, c],
    [`thigh.${s}`, [0, 0, 0], [0, -0.42, 0], 0.08, 0.055, c], [`shin.${s}`, [0, 0, 0], [0, -0.4, 0], 0.052, 0.036, c],
    [`foot.${s}`, [0, -0.057, 0.024], [0, -0.052, -0.128], 0.03, 0.03, c], [`foot.${s}`, [0, -0.01, 0], [0, -0.05, -0.11], 0.036, 0.026, c],
    [`toes.${s}`, [0, -0.005, 0], [0, -0.008, -0.062], 0.024, 0.02, c],
  ];
};

const PARTS: readonly Part[] = [
  ['hips', [-0.075, -0.01, 0], [0.075, -0.01, 0], 0.1, 0.1, DARK],
  ['spine', [-0.045, 0, -0.012], [-0.05, 0.16, -0.012], 0.095, 0.1, BODY], ['spine', [0.045, 0, -0.012], [0.05, 0.16, -0.012], 0.095, 0.1, BODY],
  ['chest', [-0.06, 0.02, -0.02], [-0.085, 0.15, -0.02], 0.1, 0.085, BODY], ['chest', [0.06, 0.02, -0.02], [0.085, 0.15, -0.02], 0.1, 0.085, BODY],
  ['neck', [0, -0.02, 0], [0, 0.08, -0.01], 0.055, 0.05, SKIN],
  ['head', [0, 0.07, -0.01], [0, 0.11, 0.005], 0.085, 0.095, SKIN], ['head', [0, 0.06, -0.1], [0, 0.045, -0.11], 0.012, 0.016, DARK],
  ['jaw', [0, -0.02, -0.055], [0, -0.03, -0.07], 0.035, 0.03, SKIN],
  ...side('l', LEFT), ...side('r', RIGHT),
];

export interface View {
  /** Pixel of the model origin and pixels per metre. */
  x: number; y: number; zoom: number;
  /** Camera direction in degrees: 0 = from the front, 90 = from the person's right, 180 = from behind. */
  turn: number;
  /** Degrees above the horizon. */
  high?: number;
}

const L: P3 = [-0.42, 0.72, 0.55];

export class Canvas3 {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray<ArrayBuffer>;
  readonly #depth: Float32Array;
  readonly #positions = new Float64Array(26 * 3);
  readonly #rotations = new Float64Array(26 * 4);

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.pixels = new Uint8ClampedArray(width * height * 4);
    this.#depth = new Float32Array(width * height);
  }

  clear(color: Rgb = [244, 243, 240]): void {
    for (let i = 0; i < this.pixels.length; i += 4) {
      this.pixels[i] = color[0];
      this.pixels[i + 1] = color[1];
      this.pixels[i + 2] = color[2];
      this.pixels[i + 3] = 255;
    }
    this.#depth.fill(-Infinity);
  }

  figure(view: View, pose: Pose, rig: Rig = REFERENCE_RIG): void {
    const P = this.#positions, W = this.#rotations, k = rig.scale;
    solveSkeleton(pose, rig, P, W);
    for (const [name, a, b, r0, r1, color] of PARTS) {
      const bone = B[name];
      this.stick(view, at(P, W, bone, a, k), at(P, W, bone, b, k), r0 * k, r1 * k, color);
    }
  }

  ground(view: View, y = 0): void {
    for (let i = -2; i <= 2; i++) {
      this.stick(view, [i * 0.5, y - 0.004, -1], [i * 0.5, y - 0.004, 1], 0.003, 0.003, [170, 170, 165]);
      this.stick(view, [-1, y - 0.004, i * 0.5], [1, y - 0.004, i * 0.5], 0.003, 0.003, [170, 170, 165]);
    }
  }

  /** Round cone from a to b, model space. */
  stick(view: View, a: P3, b: P3, ra: number, rb: number, color: Rgb): void {
    const t = (view.turn * Math.PI) / 180, h = ((view.high ?? 8) * Math.PI) / 180, z = view.zoom;
    const project = (p: P3): P3 => {
      // Front view looks along +Z: the person's left is on the right side of the picture.
      const x = -p[0] * Math.cos(t) - p[2] * Math.sin(t), toward = -p[2] * Math.cos(t) + p[0] * Math.sin(t);
      return [view.x + x * z, view.y - (p[1] * Math.cos(h) - toward * Math.sin(h)) * z, (toward * Math.cos(h) + p[1] * Math.sin(h)) * z];
    };
    const p = project(a), q = project(b), length = Math.hypot(q[0] - p[0], q[1] - p[1]), r = Math.max(0.6, Math.min(ra, rb) * z);
    const n = Math.max(1, Math.ceil(length / Math.max(0.7, r * 0.25)));
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      this.#ball(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f, Math.max(0.7, (ra + (rb - ra) * f) * z), color);
    }
  }

  #ball(x: number, y: number, z: number, r: number, color: Rgb): void {
    const { width, height, pixels } = this, depth = this.#depth;
    const x0 = Math.max(0, Math.ceil(x - r)), x1 = Math.min(width - 1, Math.floor(x + r)), y0 = Math.max(0, Math.ceil(y - r)), y1 = Math.min(height - 1, Math.floor(y + r));
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const nx = (px - x) / r, ny = (y - py) / r, d = 1 - nx * nx - ny * ny;
      if (d <= 0) continue;
      const nz = Math.sqrt(d), i = py * width + px, zz = z + nz * r;
      if (zz <= depth[i]!) continue;
      depth[i] = zz;
      const light = 0.42 + 0.62 * Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]) + 0.06 * nz;
      pixels[i * 4] = color[0] * light;
      pixels[i * 4 + 1] = color[1] * light;
      pixels[i * 4 + 2] = color[2] * light;
    }
  }
}

function at(P: Float64Array, W: Float64Array, bone: number, o: P3, k: number): P3 {
  const q = bone * 4, x = W[q]!, y = W[q + 1]!, z = W[q + 2]!, w = W[q + 3]!, vx = o[0] * k, vy = o[1] * k, vz = o[2] * k;
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [P[bone * 3]! + vx + w * tx + y * tz - z * ty, P[bone * 3 + 1]! + vy + w * ty + z * tx - x * tz, P[bone * 3 + 2]! + vz + w * tz + x * ty - y * tx];
}
