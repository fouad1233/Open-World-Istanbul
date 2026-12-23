import type { BoatPhysics, Point3 } from '@contracts';
import { clamp } from '@core/math/index.ts';

export const SEA_WATER = 1025;
const GRAVITY = 9.81;

/** One vertical column of the hull. It carries weight according to how deep its foot is under the water. */
export interface HullPoint {
  readonly x: number;
  readonly z: number;
  /** m² cut out of the water surface, and the share of the whole. */
  readonly area: number;
  share: number;
  /** Depth of the foot under the surface now and one step ago; negative in the air. */
  depth: number;
  before: number;
  /** Height of the water surface above the point, world y. */
  water: number;
}

/**
 * A hull made of columns, two rows from bow to stern. The columns are filled so that the boat floats exactly at its
 * draught, level, and rolls with the period of a boat of that beam.
 */
export class Hull {
  readonly points: HullPoint[] = [];
  readonly length: number;
  readonly beam: number;
  readonly draft: number;
  /** Side of the hull above the waterline: with more water than that the sea comes in. */
  readonly freeboard: number;
  readonly mass: number;
  readonly centre: Point3;
  readonly inertia: Point3;
  /** Newtons per metre of heave, newton metres per radian of pitch and roll, in still water. */
  readonly stiffness: { heave: number; pitch: number; roll: number };
  /** Height at which the water carries the hull, local y. */
  readonly buoyancyY: number;
  /** Volume of a column = area · fill · draft · (depth / draft)^power. */
  readonly #fill: number;
  readonly #power: number;

  constructor(p: Pick<BoatPhysics, 'mass' | 'length' | 'beam' | 'draft'>) {
    const { mass, length: L, beam: B, draft: D } = p;
    [this.mass, this.length, this.beam, this.draft] = [mass, L, B, D];
    this.freeboard = 0.25 * L ** 0.62;

    const stations = L < 5 ? 4 : L < 30 ? 6 : 8;
    let total = 0, moment = 0;
    for (let i = 0; i < stations; i++) {
      const t = -1 + (2 * i + 1) / stations;
      // Pointed bow, almost full transom.
      const half = (B / 2) * (t < 0 ? 1 - 0.75 * (-t) ** 2.4 : 1 - 0.15 * t ** 3);
      const area = half * (L / stations), z = (t * L) / 2;
      // A column at 1/√3 of the half width resists rolling exactly like the strip it stands for.
      for (const x of [-half / Math.sqrt(3), half / Math.sqrt(3)]) this.points.push({ x, z, area, share: 0, depth: D, before: D, water: 0 });
      total += 2 * area;
      moment += 2 * area * z;
    }

    const volume = mass / SEA_WATER;
    this.#fill = volume / (total * D);
    this.#power = clamp(0.95 / this.#fill, 1, 2.2);
    const slope = this.#fill * this.#power * SEA_WATER * GRAVITY, z0 = moment / total;
    let pitch = 0, roll = 0;
    for (const c of this.points) {
      c.share = c.area / total;
      pitch += slope * c.area * (c.z - z0) ** 2;
      roll += slope * c.area * c.x ** 2;
    }
    // Metacentric height: a small boat is stiff, a ship rolls slowly. The weight sits where that height results.
    const buoyancyY = -D / (this.#power + 1), wanted = 0.9 + 0.045 * B;
    const y = clamp(roll / (mass * GRAVITY) + buoyancyY - wanted, -0.5 * D, 0.6 * this.freeboard);
    const lift = mass * GRAVITY * (y - buoyancyY);
    this.stiffness = { heave: slope * total, pitch: pitch - lift, roll: roll - lift };
    this.centre = { x: 0, y, z: z0 };
    // Water that moves along is part of the inertia.
    this.inertia = { x: mass * (0.27 * L) ** 2, y: mass * (0.3 * L) ** 2, z: mass * (0.41 * B) ** 2 };
    this.buoyancyY = buoyancyY;
  }

  /** Newtons a column carries at this depth. */
  buoyancy(point: HullPoint, depth: number): number {
    if (depth <= 0) return 0;
    const D = this.draft, k = SEA_WATER * GRAVITY * point.area * this.#fill * D;
    return depth < D ? k * (depth / D) ** this.#power : k * (1 + (this.#power * Math.min(depth - D, this.freeboard)) / D);
  }
}
