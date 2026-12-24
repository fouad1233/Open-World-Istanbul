import { speedAt, type Track } from './track.ts';

/** Something in the way, in the frame of the track: metres ahead, metres to the right, metres per second along the line. */
export interface Obstacle {
  ahead: number;
  side: number;
  speed: number;
}

/** An opponent as a bead on the line of the race: always in the race, at any distance, without a physics body to get stuck with. */
export class Rival {
  s: number;
  v = 0;
  side: number;
  done: number | null = null;
  readonly #track: Track;
  readonly #speeds: Float32Array;
  readonly #skill: number;
  readonly #home: number;
  readonly #room: number;
  #wish: number;

  /** `room` = metres to the left and right that belong to the way. */
  constructor(track: Track, speeds: Float32Array, start: { s: number; side: number }, skill: number, room: number) {
    this.#track = track;
    this.#speeds = speeds;
    this.#skill = skill;
    this.#room = room;
    this.s = start.s;
    this.side = this.#home = this.#wish = start.side;
  }

  /** `player` = metres the player has done: nobody wants to race alone. */
  step(dt: number, player: number, inWay: readonly Obstacle[] = []): void {
    const lead = this.s - player, mood = lead > 70 ? 0.93 : lead < -70 ? 1.06 : 1;
    let want = speedAt(this.#speeds, this.s) * this.#skill * mood;
    this.#wish = this.#home;
    for (const o of inWay) {
      if (o.ahead < -3 || o.ahead > 10 + this.v * 1.4 || Math.abs(o.side - this.side) > 2.3) continue;
      const left = o.side - 2.9, right = o.side + 2.9, roomLeft = left > -this.#room, roomRight = right < this.#room;
      if (roomLeft || roomRight) this.#wish = roomLeft && (!roomRight || Math.abs(left - this.side) < Math.abs(right - this.side)) ? left : right;
      else if (o.ahead > 0) want = Math.min(want, Math.max(0, o.speed) + Math.max(0, o.ahead - 7) * 0.5);
    }
    // The speeds of the track already know what the engine can do.
    this.v += Math.max(-9 * dt, Math.min(9 * dt, want - this.v));
    this.s = Math.min(this.#track.length, this.s + this.v * dt);
    this.side += Math.max(-1, Math.min(1, (this.#wish - this.side) * 1.5)) * Math.min(4, this.v * 0.25) * dt;
  }
}
