import type { Atlas } from './atlas.ts';

type Point = readonly [number, number, number];
/** Metres. */
const ARRIVED = 16, LOST = 45;

/** Waypoint and the way to it. Asks for a new route when the player leaves the old one. */
export class Guide {
  waypoint: { x: number; z: number } | null = null;
  route: Point[] | null = null;
  /** Metres and seconds left along the route; null while it is searched or when no road leads there. */
  left: { metres: number; seconds: number } | null = null;
  /** `none` = no road leads there. */
  state: 'idle' | 'searching' | 'found' | 'none' = 'idle';
  version = 0;
  readonly #atlas: Atlas;
  readonly #where: () => { x: number; z: number; car: boolean } | null;
  #pace = 0;
  #wait = 0;
  #search = 0;

  constructor(atlas: Atlas, where: () => { x: number; z: number; car: boolean } | null) {
    this.#atlas = atlas;
    this.#where = where;
  }

  set(at: { x: number; z: number } | null): void {
    this.waypoint = at && { x: at.x, z: at.z };
    this.route = this.left = null;
    this.state = 'idle';
    this.version++;
    this.#search++;
    if (at) void this.#find();
  }

  async #find(): Promise<void> {
    const from = this.#where(), to = this.waypoint, search = ++this.#search;
    if (!from || !to) return;
    this.#wait = 3;
    if (!this.route) this.state = 'searching';
    const far = Math.hypot(to.x - from.x, to.z - from.z) > 2500;
    let found = from.car || far ? null : await this.#atlas.ask('route', { from, to, car: false });
    found ??= await this.#atlas.ask('route', { from, to, car: true });
    if (search !== this.#search) return;
    this.version++;
    if (!found) {
      this.state = 'none';
      this.route = this.left = null;
      return;
    }
    this.state = 'found';
    this.#pace = found.seconds / Math.max(1, found.length);
    this.left = { metres: found.length, seconds: found.seconds };
    this.route = Array.from({ length: found.points.length / 3 }, (_, i) => [found.points[i * 3], found.points[i * 3 + 1], found.points[i * 3 + 2]] as const);
  }

  /** Twice a second: drops the part that lies behind, notices arrival and wrong turns. */
  check(): void {
    const at = this.#where(), to = this.waypoint;
    this.#wait -= 0.5;
    if (!at || !to) return;
    if (Math.hypot(to.x - at.x, to.z - at.z) < ARRIVED) return this.set(null);
    if (!this.route) {
      if (this.state === 'none' && this.#wait < -15) void this.#find();
      return;
    }
    const hit = closest(this.route, at.x, at.z);
    if (hit.distance > LOST) {
      if (this.#wait <= 0) void this.#find();
      return;
    }
    if (hit.i > 0) this.route = this.route.slice(hit.i);
    this.route[0] = [hit.x, this.route[0][1], hit.z];
    let metres = 0;
    for (let i = 1; i < this.route.length; i++) metres += Math.hypot(this.route[i][0] - this.route[i - 1][0], this.route[i][2] - this.route[i - 1][2]);
    this.left = { metres, seconds: metres * this.#pace };
  }
}

/** Nearest point of a polyline; earlier stretches win so that crossings do not cut the way short. */
export function closest(line: readonly Point[], x: number, z: number): { i: number; x: number; z: number; distance: number } {
  let best = { i: 0, x: line[0][0], z: line[0][2], distance: Infinity };
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, , az] = line[i], dx = line[i + 1][0] - ax, dz = line[i + 1][2] - az, l = dx * dx + dz * dz, t = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
    const px = ax + dx * t, pz = az + dz * t, distance = Math.hypot(px - x, pz - z);
    if (distance < best.distance - 4) best = { i, x: px, z: pz, distance };
  }
  return best;
}
