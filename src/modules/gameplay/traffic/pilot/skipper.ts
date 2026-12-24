import type { EntityService, Vec3, Vehicle, WorldService } from '@contracts';
import { angleDelta, clamp, TAU } from '@core';

/** Rays of the search for open water, on each side of the wanted course. */
const RAYS = 7, SPREAD = 0.32;
const eye = { x: 0, y: 0, z: 0 };

type Sea = Pick<WorldService, 'isWater' | 'waterDepth'>;

/** Chooses a course over open water: round capes and shallows, clear of other ships. Used for boats with physics and for led ones. */
export class Skipper {
  /** `rotation.y` of the course it wants now, and how much of its speed is wise. */
  course = 0;
  power = 1;
  /** Seconds a detour is kept, so that it does not waver between two ways round an island. */
  #keep = 0;
  #side = 0;

  /** `length` and `draft` in metres. Costs a few dozen depth questions: call it two or three times a second. */
  plan(sea: Sea, entities: EntityService, self: Vehicle, to: Vec3, speed: number, draft: number, dt: number): void {
    const { x, y, z } = self.position, wish = Math.atan2(-(to[0] - x), -(to[2] - z)), size = self.def.dimensions.length, left = Math.hypot(to[0] - x, to[2] - z), reach = clamp(size * 4 + speed * 9, 40, 420);
    let best = wish, value = -Infinity, open = 0;
    this.#keep -= dt;
    for (let k = -RAYS; k <= RAYS; k++) {
      const yaw = wish + k * SPREAD, dx = -Math.sin(yaw), dz = -Math.cos(yaw);
      let free = 0;
      for (const f of [0.08, 0.18, 0.32, 0.5, 0.75, 1]) {
        const d = Math.min(reach * f, left), px = x + dx * d, pz = z + dz * d, beam = size * 0.5 + 3;
        if (!deep(sea, px, pz, draft) || !deep(sea, px - dz * beam, pz + dx * beam, draft) || !deep(sea, px + dz * beam, pz - dx * beam, draft)) break;
        free = f;
        if (d >= left) {
          free = 1;
          break;
        }
      }
      const v = free * 3 - Math.abs(k) * 0.24 - Math.abs(angleDelta(self.yaw, yaw)) * 0.22 + (this.#keep > 0 && Math.sign(k) === this.#side ? 0.5 : 0);
      if (v > value) [best, value, open] = [yaw, v, free];
    }
    const side = Math.sign(Math.round(angleDelta(wish, best) / SPREAD));
    if (side && side !== this.#side) this.#keep = 12;
    this.#side = side;
    this.course = this.#giveWay(entities, self, best, reach, y);
    this.power = clamp(open * 1.6, 0.25, 1) * clamp(1.4 - Math.abs(angleDelta(self.yaw, this.course)), 0.35, 1) * clamp(left / (size * 3 + 6), 0.12, 1);
  }

  /** Everybody turns to starboard, as the rules of the sea want it. */
  #giveWay(entities: EntityService, self: Vehicle, course: number, reach: number, y: number): number {
    const { x, z } = self.position, look = Math.min(reach, 160), fx = -Math.sin(course), fz = -Math.cos(course), size = self.def.dimensions.length;
    eye.x = x + (fx * look) / 2;
    eye.y = y;
    eye.z = z + (fz * look) / 2;
    let turn = 0;
    for (const e of entities.near(eye, look / 2 + 30, VEHICLES)) {
      if (e === self || (e as Vehicle).def.kind !== 'boat') continue;
      const dx = e.position.x - x, dz = e.position.z - z, ahead = dx * fx + dz * fz, side = -dx * fz + dz * fx, room = e.radius + size / 2 + 8;
      if (ahead < 0 || ahead > look || Math.abs(side) > room) continue;
      turn = Math.max(turn, (1 - ahead / look) * 0.9);
    }
    return (course - turn) % TAU;
  }
}

const VEHICLES = ['vehicle'] as const;
const deep = (sea: Sea, x: number, z: number, draft: number): boolean => sea.isWater(x, z) && sea.waterDepth(x, z) > draft + 0.6;
