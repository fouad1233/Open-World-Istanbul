import type { Vec2 } from '@contracts';
import { hash2 } from '@core/math/index.ts';

export type Rgb = readonly [number, number, number];

export interface StripFrame {
  width: number;
  height: number;
  /** Ranges in the units of the scene: degrees for a panorama, metres for a wall across the street. */
  left: number;
  right: number;
  bottom: number;
  top: number;
}

/**
 * A painting made of numbers: no canvas, so it can be painted in a worker and looked at in a test. Two images of the same
 * size: `color` = RGB as in daylight, A = something is there; `info` = R lit window, G distance (0..1 of 12 km), B lamp colour.
 */
export class Strip {
  readonly frame: StripFrame;
  readonly color: Uint8Array;
  readonly info: Uint8Array;
  #far = 0;

  constructor(frame: StripFrame) {
    this.frame = frame;
    this.color = new Uint8Array(frame.width * frame.height * 4);
    this.info = new Uint8Array(frame.width * frame.height * 4);
  }

  x(u: number): number {
    return ((u - this.frame.left) / (this.frame.right - this.frame.left)) * this.frame.width;
  }

  y(v: number): number {
    return ((v - this.frame.bottom) / (this.frame.top - this.frame.bottom)) * this.frame.height;
  }

  /** Distance of everything painted from now on, kilometres. */
  at(km: number): this {
    this.#far = Math.min(255, Math.round((km / 12) * 255));
    return this;
  }

  #dot(x: number, y: number, c: Rgb, light = 0, hue = 0): void {
    const { width, height } = this.frame;
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (y * width + x) * 4;
    this.color[i] = c[0];
    this.color[i + 1] = c[1];
    this.color[i + 2] = c[2];
    this.color[i + 3] = 255;
    this.info[i] = light;
    this.info[i + 1] = this.#far;
    this.info[i + 2] = hue;
    this.info[i + 3] = 255;
  }

  /** At least one pixel in both directions, so that far minarets stay visible. */
  rect(u0: number, v0: number, u1: number, v1: number, c: Rgb, light = 0, hue = 0): this {
    const x0 = Math.floor(this.x(Math.min(u0, u1))), x1 = Math.max(x0 + 1, Math.round(this.x(Math.max(u0, u1))));
    const y0 = Math.floor(this.y(Math.min(v0, v1))), y1 = Math.max(y0 + 1, Math.round(this.y(Math.max(v0, v1))));
    for (let y = Math.max(0, y0); y < Math.min(this.frame.height, y1); y++) for (let x = Math.max(0, x0); x < Math.min(this.frame.width, x1); x++) this.#dot(x, y, c, light, hue);
    return this;
  }

  polygon(points: readonly Vec2[], c: Rgb, light = 0): this {
    const p = points.map(([u, v]) => [this.x(u), this.y(v)] as const);
    const ys = p.map((q) => q[1]);
    const from = Math.max(0, Math.floor(Math.min(...ys))), to = Math.min(this.frame.height - 1, Math.ceil(Math.max(...ys)));
    for (let y = from; y <= to; y++) {
      const cuts: number[] = [];
      for (let i = 0; i < p.length; i++) {
        const a = p[i]!, b = p[(i + 1) % p.length]!;
        if (a[1] <= y + 0.5 !== b[1] <= y + 0.5) cuts.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      cuts.sort((a, b) => a - b);
      for (let k = 0; k + 1 < cuts.length; k += 2) for (let x = Math.max(0, Math.round(cuts[k]!)); x < Math.min(this.frame.width, Math.max(Math.round(cuts[k]!) + 1, Math.round(cuts[k + 1]!))); x++) this.#dot(x, y, c, light);
    }
    return this;
  }

  line(a: Vec2, b: Vec2, c: Rgb, light = 0, hue = 0, thick = 1): this {
    const [x0, y0, x1, y1] = [this.x(a[0]), this.y(a[1]), this.x(b[0]), this.y(b[1])];
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1));
    for (let i = 0; i <= n; i++) for (let k = 0; k < thick; k++) this.#dot(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n) + k, c, light, hue);
    return this;
  }

  /** Everything between a skyline and `v0`. */
  ridge(v0: number, top: (u: number) => number, c: (u: number, v: number, x: number, y: number) => Rgb): this {
    const { width, height, left, right, bottom } = this.frame, y0 = Math.max(0, Math.floor(this.y(v0)));
    for (let x = 0; x < width; x++) {
      const u = left + ((x + 0.5) / width) * (right - left), y1 = Math.min(height, Math.round(this.y(top(u))));
      for (let y = y0; y < y1; y++) this.#dot(x, y, c(u, bottom + ((y + 0.5) / height) * (this.frame.top - bottom), x, y));
    }
    return this;
  }
}

/** Smooth noise 0..1 along a line. */
export function wave(u: number, seed: number): number {
  const i = Math.floor(u), f = u - i, k = f * f * (3 - 2 * f);
  return hash2(i, seed) * (1 - k) + hash2(i + 1, seed) * k;
}

export const hills = (u: number, seed: number): number => wave(u, seed) * 0.6 + wave(u * 2.3, seed + 1) * 0.28 + wave(u * 5.1, seed + 2) * 0.12;

export function shadeOf(c: Rgb, k: number): Rgb {
  return [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
}

export function hex(color: string): Rgb {
  const n = Number.parseInt(color.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
