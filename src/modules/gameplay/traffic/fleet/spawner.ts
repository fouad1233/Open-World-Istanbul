import type { Rng } from '@contracts';
import { clamp } from '@core';
import { arcId, point, type Net } from '../net/net.ts';
import type { Agent } from '../sim/agent.ts';
import type { TrafficSim } from '../sim/traffic-sim.ts';
import { vehiclesOn } from './demand.ts';

/** Metres: how far traffic exists at most and at least, and the seam behind which it is taken away. */
const FAR = 380, CLOSE = 170, SEAM = 70;
/** Closer than this nobody appears even behind the player's back. */
const BACK = 55;
/** Long roads are looked at in pieces: the middle of a bridge may be a kilometre from the player who stands on it. */
const PIECE = 80;

export interface Scene {
  /** The player. */
  x: number;
  z: number;
  /** Metres per second, so that streets fill up ahead of a fast car. */
  vx: number;
  vz: number;
  hour: number;
  setting: number;
  /** Most vehicles at once. */
  cap: number;
  life(x: number, z: number): number;
  /** Could the player see a car there? */
  sees(x: number, y: number, z: number): boolean;
  /** Does something stand there that is not part of the traffic? */
  taken?(x: number, y: number, z: number): boolean;
}

export interface Place { arc: number; lane: number; s: number; /** Speed that fits those ahead, m/s. */ v: number; x: number; y: number; z: number }

/** A stretch of one direction of a road. */
interface Piece { arc: number; from: number; to: number; d: number; /** Vehicles that belong here. */ n: number }

const at = point();

/** Decides how many vehicles there should be around the player, where the next one appears and who may go. */
export class Spawner {
  /** Wanted number and radius of the last survey. */
  wanted = 0;
  radius = CLOSE;
  readonly #net: Net;
  readonly #sim: TrafficSim;
  readonly #rng: Rng;
  #pieces: Piece[] = [];
  #sum = 0;

  constructor(net: Net, sim: TrafficSim, rng: Rng) {
    this.#net = net;
    this.#sim = sim;
    this.#rng = rng;
  }

  /** Counts the streets around the player; once a second is enough. */
  survey(scene: Scene): void {
    const { roads } = this.#net, ahead = clamp(Math.hypot(scene.vx, scene.vz) / 25, 0, 1), cx = scene.x + scene.vx * 3 * ahead, cz = scene.z + scene.vz * 3 * ahead;
    const found: Piece[] = [], life = scene.life(cx, cz);
    for (const edge of roads.edgesNear(cx, cz, FAR)) {
      if (!roads.allows(edge, 'car')) continue;
      for (const sign of [1, -1] as const) {
        const e = roads.edge(edge);
        if (!(sign === 1 ? e.lanesForward : e.lanesBackward)) continue;
        const arc = this.#net.arc(arcId(edge, sign));
        if (!arc.rank || arc.length < 6 || !this.#net.next(arc).length) continue;
        const pieces = Math.ceil(arc.length / PIECE), length = arc.length / pieces;
        for (let i = 0; i < pieces; i++) {
          this.#net.at(arc, (i + 0.5) * length, 0, at);
          const d = Math.hypot(at.x - cx, at.z - cz), inside = clamp((FAR + length / 2 - d) / length, 0, 1);
          if (inside > 0) found.push({ arc: arc.id, from: i * length, to: (i + 1) * length, d, n: vehiclesOn(arc, length * inside, scene.hour, life, scene.setting) });
        }
      }
    }
    found.sort((a, b) => a.d - b.d);
    this.#pieces.length = 0;
    this.#sum = 0;
    this.radius = CLOSE;
    for (const f of found) {
      if (this.#sum > scene.cap && f.d > CLOSE) break;
      this.#pieces.push(f);
      this.#sum += f.n;
      this.radius = clamp(f.d, this.radius, FAR);
    }
    this.wanted = Math.min(Math.round(this.#sum), scene.cap);
  }

  /** A free place on the road, or null when the dice were bad. `anywhere` = the first filling, in sight as well. */
  find(scene: Scene, length: number, anywhere: boolean): Place | null {
    for (let tries = 0; tries < 10; tries++) {
      let r = this.#rng.next() * this.#sum, i = 0;
      while (i < this.#pieces.length - 1 && (r -= this.#pieces[i].n) > 0) i++;
      const piece = this.#pieces[i];
      if (!piece) return null;
      const id = piece.arc, arc = this.#net.arc(id), lane = this.#rng.int(0, arc.lanes - 1), low = Math.max(piece.from, arc.cutIn + length * 0.8), high = Math.min(piece.to, arc.length - arc.cutOut - length * 0.4);
      if (high <= low) continue;
      const s = this.#rng.range(low, high);
      this.#net.at(arc, s, this.#net.laneAt(arc, lane), at);
      const d = Math.hypot(at.x - scene.x, at.z - scene.z);
      if (d > this.radius + SEAM * 0.6 || d < (anywhere ? 14 : BACK)) continue;
      if (!anywhere && scene.sees(at.x, at.y, at.z) && d < Math.min(230, this.radius * 0.85)) continue;
      // A car that appears has room to brake, and so have those behind it. The player may stand in the lane.
      const v = this.#pace(id, s, length, arc.limit * 0.7, Math.sqrt(5 * Math.max(0, d - 14)));
      if (v === null || scene.taken?.(at.x, at.y, at.z)) continue;
      return { arc: id, lane, s, v, x: at.x, y: at.y, z: at.z };
    }
    return null;
  }

  /** Speed at `at` with everybody around in mind; null = too close to somebody. */
  #pace(arc: number, s: number, length: number, wish: number, most: number): number | null {
    let v = Math.min(wish, most);
    const { x, y, z, tx, tz } = at;
    for (const o of this.#sim.agents) {
      const dx = o.fx - x, dz = o.fz - z, d = Math.hypot(dx, dz);
      if (d > 70 || Math.abs(o.y - y) > 4) continue;
      const along = dx * tx + dz * tz, gap = Math.abs(along) - (o.body.length + length) / 2, same = o.arc.id === arc ? o.s > s : along > 0, beside = Math.abs(dx * tz - dz * tx) > 5;
      if (d < (o.body.length + length) * 0.75 + 5) return null;
      if (beside) continue;
      if (same) v = Math.min(v, Math.sqrt(o.v * o.v + 4 * Math.max(0, gap - 3)));
      else if (gap < 5 + o.v * 1.2) return null;
    }
    return v;
  }

  /** Too far away, or not needed any more and out of sight. */
  gone(scene: Scene, { fx: x, fz: z, y, stuck, still, plan, goal }: Agent): boolean {
    const d = Math.hypot(x - scene.x, z - scene.z);
    if (d > this.radius + SEAM + 30) return true;
    if (stuck > 60 && d > 110) return true;
    if (d < BACK || (d < 200 && scene.sees(x, y, z))) return false;
    return stuck > 30 || (still > 2 && !plan.length && !goal) || (this.#sim.agents.size > this.wanted + 3 && d > this.radius * 0.6);
  }
}
