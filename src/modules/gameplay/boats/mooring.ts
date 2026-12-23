import type { BoatPhysics, Point3 } from '@contracts';
import { clamp } from '@core/math/index.ts';
import type { RigidFrame } from './rigid-frame.ts';

export interface Shore {
  /** Bed below y = 0; 0 on land. */
  depthAt(x: number, z: number): number;
  isWater(x: number, z: number): boolean;
}

interface Line {
  /** Cleat on the boat, local z on the centre line. */
  readonly z: number;
  readonly x0: number;
  readonly z0: number;
  /** Metres the line hangs loose. */
  readonly slack: number;
}

/** Metres of water in which a small boat finds ground for its anchor. */
const ANCHOR_DEPTH = 40;
const FASTEST = 2;

/** Holds an abandoned boat: two lines at a quay, an anchor in shallow water, nothing in the middle of the strait. */
export class Mooring {
  kind: 'quay' | 'anchor' | null = null;
  readonly #p: BoatPhysics;
  readonly #shore: Shore;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  readonly #v: Point3 = { x: 0, y: 0, z: 0 };
  #lines: Line[] = [];

  constructor(p: BoatPhysics, shore: Shore) {
    this.#p = p;
    this.#shore = shore;
  }

  /** Ties the boat to where it lies now; false when it is too fast or there is nothing to hold on to. */
  tie(f: RigidFrame): boolean {
    if (this.kind) return true;
    if (Math.hypot(f.velocity.x, f.velocity.z) > FASTEST) return false;
    const { length: L } = this.#p, { x, z } = f.origin;
    if (this.#quayNear(f)) {
      this.kind = 'quay';
      this.#lines = [-0.4 * L, 0.4 * L].map((at) => {
        const p = f.point(0, 0, at, this.#at);
        return { z: at, x0: p.x, z0: p.z, slack: 0.15 };
      });
      return true;
    }
    const depth = this.#shore.depthAt(x, z);
    if (L > 25 || depth > ANCHOR_DEPTH) return false;
    this.kind = 'anchor';
    const p = f.point(0, 0, -0.45 * L, this.#at);
    this.#lines = [{ z: -0.45 * L, x0: p.x, z0: p.z, slack: 1 + 0.3 * depth }];
    return true;
  }

  release(): void {
    this.kind = null;
    this.#lines = [];
  }

  pull(f: RigidFrame): void {
    const { mass } = this.#p, n = this.#lines.length;
    for (const line of this.#lines) {
      const p = f.point(0, 0, line.z, this.#at), dx = line.x0 - p.x, dz = line.z0 - p.z, d = Math.hypot(dx, dz);
      const v = f.velocityAt(p, this.#v), tight = clamp((d - line.slack) / 0.5, 0, 1);
      // Rope that stretches over half a metre and swallows the jerk; it never pulls harder than 0.3 g.
      const pull = Math.min((mass * 1.5 * Math.max(0, d - line.slack)) / n, (mass * 3) / n) / (d || 1);
      const brake = (mass * 0.9 * tight + mass * 0.12) / n;
      f.push(dx * pull - v.x * brake, 0, dz * pull - v.z * brake, p);
    }
  }

  /** Land within a jump of the side, the bow or the stern. */
  #quayNear(f: RigidFrame): boolean {
    const { length: L, beam: B } = this.#p;
    for (const reach of [1, 3, 5]) {
      for (const [x, z] of [[B / 2 + reach, 0], [-B / 2 - reach, 0], [0, L / 2 + reach], [0, -L / 2 - reach]] as const) {
        const p = f.point(x, 0, z, this.#at);
        if (!this.#shore.isWater(p.x, p.z)) return true;
      }
    }
    return false;
  }
}
