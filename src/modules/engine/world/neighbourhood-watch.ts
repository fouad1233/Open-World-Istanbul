import type { DistrictManifest, GameContext } from '@contracts';
import type { GeoFrame } from '@core';
import type { DistrictMap } from './district-map.ts';
import type { Focus } from './rings.ts';

const EVERY_SECONDS = 0.5;
/** A new district must hold this long; borders zigzag along the 64 m raster. */
const SETTLE_SECONDS = 1.5;
/** Metres from the edge of a landmark to `near`, and the extra distance before it is `far` again. */
const NEAR = 120;
const HOLD = 60;

/** Tells the game when the focus enters a district or comes to a landmark. */
export class NeighbourhoodWatch {
  readonly #events: GameContext['events'];
  readonly #districts: DistrictMap;
  readonly #landmarks: Array<{ id: string; x: number; z: number; radius: number; near: boolean }>;
  #current: DistrictManifest | null = null;
  #next: DistrictManifest | null = null;
  #settled = 0;
  #clock = 0;

  constructor(events: GameContext['events'], districts: DistrictMap, frame: GeoFrame) {
    this.#events = events;
    this.#districts = districts;
    this.#landmarks = [...districts.all.values()].flatMap((d) => d.landmarks.map((l) => ({ id: l.id, ...frame.toLocal(l.at), radius: l.radius, near: false })));
  }

  update(dt: number, focus: Focus): void {
    this.#clock += dt;
    if (this.#clock < EVERY_SECONDS) return;
    const passed = this.#clock;
    this.#clock = 0;
    const here = this.#districts.at(focus.x, focus.z);
    if (here !== this.#next) {
      this.#next = here;
      this.#settled = 0;
    }
    this.#settled += passed;
    // Open water belongs to nobody: the last district stays until another one begins.
    if (here && here !== this.#current && (this.#settled >= SETTLE_SECONDS || !this.#current)) {
      const previous = this.#current;
      this.#current = here;
      this.#events.emit('world:district', { district: here, previous });
    }
    for (const l of this.#landmarks) {
      const near = Math.hypot(l.x - focus.x, l.z - focus.z) < l.radius + NEAR + (l.near ? HOLD : 0);
      if (near === l.near) continue;
      l.near = near;
      this.#events.emit('world:landmark', { id: l.id, near });
    }
  }
}
