import type { Vec3 } from '@contracts';

/**
 * Rooms float this high above the city, straight over their own door: the tiles around the door stay loaded, no terrain,
 * water or tunnel is near, and the city is out of the picture as soon as the far plane comes close. Below the ground they
 * would sit in the dark: the sun has to reach the windows.
 */
export const ROOM_ALTITUDE = 600;

/** Local metres of a room and its place in the world. */
export class Frame {
  readonly position: Vec3;
  /** `rotation.y`; chosen so that -Z looks to the compass direction of the windows. */
  readonly yaw: number;
  readonly #cos: number;
  readonly #sin: number;

  constructor(x: number, z: number, headingDeg: number) {
    this.position = [x, ROOM_ALTITUDE, z];
    this.yaw = (-headingDeg * Math.PI) / 180;
    this.#cos = Math.cos(this.yaw);
    this.#sin = Math.sin(this.yaw);
  }

  toWorld([x, y, z]: Vec3): Vec3 {
    const [px, py, pz] = this.position;
    return [px + x * this.#cos + z * this.#sin, py + y, pz - x * this.#sin + z * this.#cos];
  }

  toLocal([x, y, z]: Vec3): Vec3 {
    const dx = x - this.position[0], dz = z - this.position[2];
    return [dx * this.#cos - dz * this.#sin, y - this.position[1], dx * this.#sin + dz * this.#cos];
  }
}

/** A point given in the frame of something that stands at `at`, turned by `yaw`. */
export function offset(at: Vec3, yaw: number, [x, y, z]: Vec3): Vec3 {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
}
