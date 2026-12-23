import { angleDelta, clamp, lerp, smoothstep } from '@core';
import type { SpotPlace } from '@contracts/ext/spots.ts';
import { inSeatFrame } from './offers.ts';

/** From the top of a chair down to the floor under the shoes of whoever sits on it: the origin of the sitting poses. */
export const SEAT_HEIGHT = 0.45;
const WALK = 1.5, LONGEST_WALK = 1.4;
const TURN_SECONDS = 0.28, DOWN_SECONDS = 0.55;
/** Metres in front of the seat from which the body lowers itself. */
const IN_FRONT = 0.42;

/** Where the body is, feet level. */
export interface BodyPlace {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export type Phase = 'walk' | 'turn' | 'down' | 'there';

/**
 * The way to a seat, in the frame of the seat, so that it also works on a ferry that turns: walk to the front of the
 * seat (round the backrest when necessary), turn, sit down.
 */
export class Approach {
  readonly #points: ReadonlyArray<readonly [side: number, front: number]>;
  readonly #lengths: number[] = [];
  readonly #walkSeconds: number;
  readonly #startYaw: number;
  readonly #startY: number;
  /** On arrival: the floor in front of a chair, or still the height the player came from. */
  readonly #floorY: number;
  readonly #sitY: number;
  readonly #arriveYaw: number;
  readonly #seconds: { turn: number; down: number };

  /**
   * `drop` = metres from the position of the spot down to the origin of the pose: the seat height, 0 for standing poses.
   * `direct` = nothing in the way and nothing to stand on in front of it: a wall, the edge of a quay.
   */
  constructor(from: BodyPlace, seat: SpotPlace, opts: { drop: number; direct: boolean }) {
    const start = inSeatFrame(seat, from.x, from.z);
    const points: Array<readonly [number, number]> = [[start.side, start.front]];
    if (!opts.direct) {
      if (start.front < 0.1) points.push([Math.sign(start.side || 1) * Math.max(0.75, Math.abs(start.side)), IN_FRONT]);
      points.push([0, IN_FRONT]);
    } else points.push([0, 0]);
    this.#points = points;
    let length = 0;
    for (let i = 1; i < points.length; i++) {
      const l = Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]);
      this.#lengths.push(l);
      length += l;
    }
    this.#walkSeconds = Math.min(length / WALK, LONGEST_WALK);
    this.#startYaw = from.yaw - seat.yaw;
    this.#startY = from.y - seat.y;
    this.#sitY = -opts.drop;
    this.#floorY = opts.direct ? this.#startY : this.#sitY;
    const a = points.at(-2)!, b = points.at(-1)!;
    this.#arriveYaw = this.#walkSeconds > 0.05 ? Math.atan2(a[0] - b[0], b[1] - a[1]) : this.#startYaw;
    this.#seconds = { turn: TURN_SECONDS, down: opts.drop > 0 ? DOWN_SECONDS : 0.25 };
  }

  get seconds(): number {
    return this.#walkSeconds + this.#seconds.turn + this.#seconds.down;
  }

  /** Body at `t` seconds for the present place of the seat. */
  at(t: number, seat: SpotPlace, out: BodyPlace): Phase {
    const { turn, down } = this.#seconds, last = this.#points.at(-1)!;
    let side = last[0], front = last[1], yaw = 0, y: number, phase: Phase;
    if (t < this.#walkSeconds) {
      phase = 'walk';
      let way = (t / this.#walkSeconds) * this.#lengths.reduce((a, b) => a + b, 0), i = 0;
      while (i < this.#lengths.length - 1 && way > this.#lengths[i]!) way -= this.#lengths[i++]!;
      const a = this.#points[i]!, b = this.#points[i + 1]!, k = this.#lengths[i]! > 0 ? clamp(way / this.#lengths[i]!, 0, 1) : 1;
      side = lerp(a[0], b[0], k);
      front = lerp(a[1], b[1], k);
      // Direction of travel in the frame of the seat; the first steps turn into it.
      const heading = Math.atan2(a[0] - b[0], b[1] - a[1]);
      yaw = this.#startYaw + angleDelta(this.#startYaw, heading) * Math.min(1, t / 0.2);
      y = lerp(this.#startY, this.#floorY, Math.min(1, t / this.#walkSeconds));
    } else if (t < this.#walkSeconds + turn) {
      phase = 'turn';
      y = this.#floorY;
      yaw = angleDelta(0, this.#arriveYaw) * (1 - smoothstep(0, 1, (t - this.#walkSeconds) / turn));
    } else {
      const k = Math.min(1, (t - this.#walkSeconds - turn) / down), e = smoothstep(0, 1, k);
      phase = k < 1 ? 'down' : 'there';
      side = lerp(side, 0, e);
      front = lerp(front, 0, e);
      y = lerp(this.#floorY, this.#sitY, e);
    }
    const s = Math.sin(seat.yaw), c = Math.cos(seat.yaw);
    out.x = seat.x + side * c - front * s;
    out.y = seat.y + y;
    out.z = seat.z - side * s - front * c;
    out.yaw = seat.yaw + yaw;
    return phase;
  }
}
