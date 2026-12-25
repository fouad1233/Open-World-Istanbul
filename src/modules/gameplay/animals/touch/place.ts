/** Where somebody kneels to stroke an animal: beside it, at arm's length, never in front of its nose. */
import { angleDelta, clamp, lerp } from '@core';

export type Stance = 'pet.squat' | 'pet.kneel' | 'pet.bend';
export interface Standing { x: number; y: number; z: number; yaw: number }

/** Metres on an animal of size 1: from the spine to the person, and the middle of what a hand visits, behind (+) its origin. */
const BESIDE = { cat: { away: 0.48, middle: -0.06 }, dog: { away: 0.56, middle: -0.16 } } as const;
/** The stroking shoulder lies to the right of the middle of the body; the raised left knee must not come between hand and head. */
const SHIFT = { 1: 0.08, [-1]: -0.17 } as const;

/** Hips above the ground: the point the trunk leans about. */
export const PIVOT = { 'pet.squat': 0.42, 'pet.kneel': 0.5, 'pet.bend': 0.95 } as const satisfies Record<Stance, number>;
/** Trunk and arm together, metres. */
export const SPAN = 1.02;

/** `height` = the back of the animal above the ground the person stands on. */
export const stanceFor = (height: number): Stance => (height < 0.46 ? 'pet.squat' : height < 1.02 ? 'pet.kneel' : 'pet.bend');

/** Person beside an animal; `side` 1 = on its right. */
export function beside(kind: 'cat' | 'dog', scale: number, animal: Readonly<Standing>, side: 1 | -1): Standing {
  const { away, middle } = BESIDE[kind], lx = side * (away + (scale - 1) * 0.12), lz = middle * scale + SHIFT[side], c = Math.cos(animal.yaw), s = Math.sin(animal.yaw);
  return { x: animal.x + lx * c + lz * s, y: animal.y, z: animal.z + lz * c - lx * s, yaw: animal.yaw + (side * Math.PI) / 2 };
}

/** The other way round: where the animal has to stand for a person that stays. */
export function before(kind: 'cat' | 'dog', scale: number, person: Readonly<Standing>, side: 1 | -1): Standing {
  const at = beside(kind, scale, { x: 0, y: 0, z: 0, yaw: 0 }, side), yaw = person.yaw - (side * Math.PI) / 2, c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: person.x - at.x * c - at.z * s, y: person.y, z: person.z - at.z * c + at.x * s, yaw };
}

/** Around the animal instead of over it: angle and distance change together. Returns the length of the way. */
export class Detour {
  readonly #centre: Readonly<{ x: number; z: number }>;
  readonly #from: { a: number; r: number };
  readonly #turn: number;
  readonly #to: number;
  readonly length: number;

  constructor(centre: Readonly<{ x: number; z: number }>, from: Readonly<{ x: number; z: number }>, to: Readonly<{ x: number; z: number }>) {
    this.#centre = { x: centre.x, z: centre.z };
    const polar = (p: Readonly<{ x: number; z: number }>): { a: number; r: number } => ({ a: Math.atan2(-(p.x - centre.x), -(p.z - centre.z)), r: Math.hypot(p.x - centre.x, p.z - centre.z) });
    const b = polar(to);
    this.#from = polar(from);
    this.#turn = angleDelta(this.#from.a, b.a);
    this.#to = b.r;
    let length = 0;
    const p = { x: 0, z: 0 }, q = { x: 0, z: 0 };
    this.at(0, p);
    for (let i = 1; i <= 12; i++) {
      this.at(i / 12, q);
      length += Math.hypot(q.x - p.x, q.z - p.z);
      Object.assign(p, q);
    }
    this.length = length;
  }

  at(k: number, out: { x: number; z: number }): void {
    const a = this.#from.a + this.#turn * k, r = lerp(this.#from.r, this.#to, k);
    out.x = this.#centre.x - Math.sin(a) * r;
    out.z = this.#centre.z - Math.cos(a) * r;
  }
}

/** The way of an animal that comes: leaves in the direction it looks, arrives in the direction it will stand. */
export class Arrival {
  readonly #a: Readonly<Standing>;
  readonly #b: Readonly<Standing>;
  readonly #pull: number;
  readonly length: number;

  constructor(a: Readonly<Standing>, b: Readonly<Standing>) {
    this.#a = { ...a };
    this.#b = { ...b };
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    this.#pull = clamp(d * 1.1, 0.25, 1.6);
    this.length = d + 0.35 * Math.abs(angleDelta(a.yaw, b.yaw));
  }

  at(k: number, out: { x: number; z: number; yaw: number }): void {
    const { x, z, yaw } = this.#a, b = this.#b, m = this.#pull, k2 = k * k, k3 = k2 * k;
    const h0 = 2 * k3 - 3 * k2 + 1, h1 = k3 - 2 * k2 + k, h2 = 1 - h0, h3 = k3 - k2, d0 = 6 * k2 - 6 * k, d1 = 3 * k2 - 4 * k + 1, d3 = 3 * k2 - 2 * k;
    const ax = -Math.sin(yaw) * m, az = -Math.cos(yaw) * m, bx = -Math.sin(b.yaw) * m, bz = -Math.cos(b.yaw) * m;
    out.x = h0 * x + h1 * ax + h2 * b.x + h3 * bx;
    out.z = h0 * z + h1 * az + h2 * b.z + h3 * bz;
    const dx = d0 * (x - b.x) + d1 * ax + d3 * bx, dz = d0 * (z - b.z) + d1 * az + d3 * bz;
    if (Math.hypot(dx, dz) > 0.02) out.yaw = Math.atan2(-dx, -dz);
  }
}
