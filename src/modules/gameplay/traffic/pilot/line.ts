import type { Vec3 } from '@contracts';

/** A line to drive along, with the place reached so far. */
export class Line {
  readonly points: readonly Vec3[];
  readonly loop: boolean;
  #at = 0;

  constructor(points: readonly Vec3[], loop = false) {
    this.points = points;
    this.loop = loop;
  }

  get done(): boolean {
    return !this.loop && this.#at >= this.points.length - 1;
  }

  /** Moves on to the piece nearest to a point; looks only ahead, so that lines may cross themselves. */
  advance(x: number, z: number): void {
    const n = this.points.length;
    let best = Infinity, to = this.#at, walked = 0;
    for (let k = 0; k < Math.min(n, 60) && (k < 2 || walked < 60); k++) {
      const i = this.#at + k;
      if (!this.loop && i > n - 1) break;
      const p = this.points[i % n], q = this.points[(i + 1) % n], d = (p[0] - x) ** 2 + (p[2] - z) ** 2;
      if (d < best) [best, to] = [d, i];
      walked += Math.hypot(q[0] - p[0], q[2] - p[2]);
    }
    this.#at = this.loop ? to % n : to;
  }

  /** Point `d` metres further on. Returns how many metres of it exist. */
  ahead(x: number, z: number, d: number, out: { x: number; y: number; z: number }): number {
    const n = this.points.length;
    let i = this.#at + 1, left = d, px = x, pz = z;
    for (;; i++) {
      if (!this.loop && i >= n) {
        const p = this.points[n - 1];
        [out.x, out.y, out.z] = p;
        return d - left;
      }
      const p = this.points[i % n], step = Math.hypot(p[0] - px, p[2] - pz);
      if (step >= left || step === 0 && left <= 0) {
        const t = step > 0 ? left / step : 0;
        out.x = px + (p[0] - px) * t;
        out.y = p[1];
        out.z = pz + (p[2] - pz) * t;
        return d;
      }
      left -= step;
      px = p[0];
      pz = p[2];
      if (i - this.#at > n + 2) return d - left;
    }
  }

  get remaining(): number {
    if (this.loop) return Infinity;
    let sum = 0;
    for (let i = this.#at; i < this.points.length - 1; i++) sum += Math.hypot(this.points[i + 1][0] - this.points[i][0], this.points[i + 1][2] - this.points[i][2]);
    return sum;
  }
}
