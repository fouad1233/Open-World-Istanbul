import { hash2 } from '@core/math/index.ts';

/** Directions around the camera, from south (+z) over east (+x). */
export const DIRECTIONS = 48;
/** Metres: houses farther away than this are no higher than the edge of a hill. Nearer than NEAR the camera stands in their doorway. */
const REACH = 260, NEAR = 3;
const TAU = Math.PI * 2;

/** Oriented boxes of the whole city, sorted by tile, as in `world.far.buildings`. */
export interface Boxes {
  readonly tiles: readonly string[]; readonly start: ArrayLike<number>;
  readonly xz: ArrayLike<number>; readonly yaw: ArrayLike<number>; readonly width: ArrayLike<number>; readonly depth: ArrayLike<number>;
  readonly y: ArrayLike<number>; readonly height: ArrayLike<number>;
}

/** Where the boxes of a tile begin; made once. */
export class StreetWalls {
  /** Per direction: sine of the angle up to the roofs, and 0.6 to 1.3 how light the wall is. */
  readonly values = new Float32Array(DIRECTIONS * 2);
  readonly #boxes: Boxes;
  readonly #tiles = new Map<string, number>();
  readonly #tileSize: number;

  constructor(boxes: Boxes, tileSize: number) {
    this.#boxes = boxes;
    this.#tileSize = tileSize;
    boxes.tiles.forEach((key, i) => this.#tiles.set(key, i));
  }

  look(x: number, y: number, z: number): void {
    const { values } = this, b = this.#boxes, size = this.#tileSize;
    for (let i = 0; i < DIRECTIONS; i++) {
      values[i * 2] = 0;
      values[i * 2 + 1] = 1;
    }
    for (let tz = Math.floor((z - REACH) / size); tz <= Math.floor((z + REACH) / size); tz++) for (let tx = Math.floor((x - REACH) / size); tx <= Math.floor((x + REACH) / size); tx++) {
      const t = this.#tiles.get(`${tx}_${tz}`);
      if (t !== undefined) for (let i = b.start[t]!; i < b.start[t + 1]!; i++) this.#stand(i, x, y, z);
    }
  }

  #stand(i: number, x: number, y: number, z: number): void {
    const b = this.#boxes, dx = b.xz[i * 2]! - x, dz = b.xz[i * 2 + 1]! - z, top = b.y[i]! + b.height[i]! - y;
    if (top <= 0 || dx * dx + dz * dz > REACH * REACH) return;
    const c = Math.cos(b.yaw[i]!), s = Math.sin(b.yaw[i]!), hw = b.width[i]! / 2, hd = b.depth[i]! / 2;
    // The camera as the house sees it.
    const lx = -(dx * c - dz * s), lz = -(dx * s + dz * c), middle = Math.atan2(dx, dz);
    let from = 0, to = 0;
    for (let k = 0; k < 4; k++) {
      const ax = k & 1 ? hw : -hw, az = k & 2 ? hd : -hd;
      let turn = Math.atan2(dx + ax * c + az * s, dz - ax * s + az * c) - middle;
      turn -= Math.round(turn / TAU) * TAU;
      from = Math.min(from, turn);
      to = Math.max(to, turn);
    }
    const first = Math.round(((middle + from) / TAU) * DIRECTIONS), last = Math.round(((middle + to) / TAU) * DIRECTIONS), tone = 0.6 + 0.7 * hash2(b.xz[i * 2]!, b.xz[i * 2 + 1]!, 3);
    for (let n = first; n <= last; n++) {
      const a = (n / DIRECTIONS) * TAU, wx = Math.sin(a), wz = Math.cos(a), way = enter(lx, lz, wx * c - wz * s, wx * s + wz * c, hw, hd);
      if (way < 0) continue;
      const k = (((n % DIRECTIONS) + DIRECTIONS) % DIRECTIONS) * 2, up = top / Math.hypot(top, Math.max(way, NEAR));
      if (up <= this.values[k]!) continue;
      this.values[k] = up;
      this.values[k + 1] = tone;
    }
  }
}

/** Metres along a ray to a box around the origin, -1 = it misses, or starts inside (an arcade, a yard drawn as a full box). */
function enter(x: number, z: number, dx: number, dz: number, hw: number, hd: number): number {
  const ax = 1 / (dx || 1e-9), az = 1 / (dz || 1e-9), x0 = (-hw - x) * ax, x1 = (hw - x) * ax, z0 = (-hd - z) * az, z1 = (hd - z) * az;
  const first = Math.max(Math.min(x0, x1), Math.min(z0, z1)), last = Math.min(Math.max(x0, x1), Math.max(z0, z1));
  return first > last || first < 0 ? -1 : first;
}
