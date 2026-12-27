import type { EntityRef, EntityService, Vehicle } from '@contracts';
import { point, type Net } from '../net/net.ts';
import { turnAt } from '../net/turn.ts';
import { nose, type Agent, type Obstacle } from '../sim/agent.ts';
import { TIRED } from '../sim/passing.ts';
import type { StreetMarks } from './street-marks.ts';

/** Metres between two looks along the way. */
const STEP = 2.5;
const at = point(), mid = { x: 0, y: 0, z: 0 };

/** The eyes of the drivers: people, animals, wrecks, parked cars and the player on the road ahead. */
export class Lookout {
  readonly #net: Net;
  readonly #entities: EntityService;
  readonly #marks: StreetMarks;
  /** Vehicles that drive in the simulation, which knows them better. */
  readonly #ours: (e: EntityRef) => boolean;
  readonly #found: EntityRef[] = [];
  readonly #way: Array<{ x: number; y: number; z: number; tx: number; tz: number }> = Array.from({ length: 28 }, () => ({ x: 0, y: 0, z: 0, tx: 0, tz: 0 }));

  constructor(net: Net, entities: EntityService, marks: StreetMarks, ours: (e: EntityRef) => boolean) {
    this.#net = net;
    this.#entities = entities;
    this.#marks = marks;
    this.#ours = ours;
  }

  look(a: Agent, reach: number, self: EntityRef | null): Obstacle | null {
    const zebra = this.#zebra(a, reach), n = Math.min(this.#way.length, Math.ceil((reach + nose(a)) / STEP) + 1), dx = -Math.sin(a.yaw), dz = -Math.cos(a.yaw);
    mid.x = a.fx + (dx * reach) / 2;
    mid.y = a.y;
    mid.z = a.fz + (dz * reach) / 2;
    const found = this.#found;
    found.length = 0;
    for (const e of this.#entities.near(mid, reach / 2 + 7)) {
      if (e === self || !e.alive || e.kind === 'train' || Math.abs(e.position.y - a.y) > 3 || this.#ours(e)) continue;
      // People who sit in something are not on the road.
      if (e.kind === 'npc' && e.tags.has('driver')) continue;
      if (e.kind === 'player' && (e as { vehicle?: Vehicle | null }).vehicle) continue;
      found.push(e);
    }
    if (!found.length) return zebra;
    this.#walk(a, n);
    let best = zebra;
    for (const e of found) {
      const seen = e.kind === 'vehicle' ? this.#car(a, e as Vehicle, n) : this.#body(a, e, n);
      if (seen && (!best || seen.gap < best.gap)) best = seen;
    }
    return best;
  }

  /** Points on the way ahead, from the front axle. */
  #walk(a: Agent, n: number): void {
    let { arc, turn } = a, s = turn ? a.p : a.s, u = turn ? a.drift : a.u, index = turn ? 1 : 0;
    for (let i = 0; i < n; i++, s += STEP) {
      for (;;) {
        const end = turn ? turn.length : arc.length - arc.cutOut;
        if (s <= end) break;
        const next = turn ? null : (a.claims[index]?.turn ?? null);
        if (turn) {
          arc = this.#net.arc(turn.to);
          s = s - end + arc.cutIn;
          u = this.#net.laneAt(arc, turn.toLane);
          turn = null;
        } else if (next) {
          s -= end;
          u = 0;
          turn = next;
          index++;
        } else break;
      }
      if (turn) turnAt(turn, s, u, at);
      else this.#net.at(arc, s, u, at);
      Object.assign(this.#way[i], at);
    }
  }

  /** Where a point lies seen from the way: metres along it and to the right of it. */
  #project(x: number, z: number, n: number): { along: number; side: number } | null {
    let best = 0, least = Infinity;
    for (let i = 0; i < n; i++) {
      const w = this.#way[i], d = (w.x - x) ** 2 + (w.z - z) ** 2;
      if (d < least) [best, least] = [i, d];
    }
    const w = this.#way[best], ex = x - w.x, ez = z - w.z, along = ex * w.tx + ez * w.tz;
    if (best === n - 1 && along > STEP) return null;
    return { along: best * STEP + along, side: -ex * w.tz + ez * w.tx };
  }

  #body(a: Agent, e: EntityRef, n: number): Obstacle | null {
    const { x, z } = e.position, now = this.#project(x, z, n);
    if (!now || now.along < nose(a) - 0.5) return null;
    // Where will it be when I get there?
    const t = Math.min(1.4, now.along / Math.max(a.v, 3)), then = this.#project(x + e.velocity.x * t, z + e.velocity.z * t, n), reach = a.body.width / 2 + (a.still < TIRED ? e.radius + 0.35 : e.radius * 0.7);
    const inside = Math.abs(now.side) < reach;
    if (!inside && !(then && (Math.abs(then.side) < reach || (now.side > 0) !== (then.side > 0)))) return null;
    return { gap: now.along - nose(a) - e.radius - 0.4, speed: 0, u: a.u + (inside ? now.side : 0), half: e.radius, length: e.radius * 2, alive: true, polite: false };
  }

  #car(a: Agent, v: Vehicle, n: number): Obstacle | null {
    const { length, width } = v.def.dimensions, s = Math.sin(v.yaw), c = Math.cos(v.yaw), arm = Math.max(0, (length - width) / 2);
    let near = Infinity, far = -Infinity, low = Infinity, high = -Infinity, inside = false;
    for (const k of [-1, -0.33, 0.33, 1]) {
      const p = this.#project(v.position.x + s * arm * k, v.position.z + c * arm * k, n);
      if (!p) continue;
      inside ||= Math.abs(p.side) < (a.body.width + width) / 2 + 0.1;
      near = Math.min(near, p.along - width / 2);
      far = Math.max(far, p.along + width / 2);
      low = Math.min(low, p.side);
      high = Math.max(high, p.side);
    }
    if (!inside || far < nose(a)) return null;
    const speed = -(v.velocity.x * Math.sin(a.yaw) + v.velocity.z * Math.cos(a.yaw));
    return { gap: near - nose(a), speed, u: a.u + (low + high) / 2, half: width / 2 + (high - low) / 2, length: far - near, alive: false, polite: false };
  }

  /** Somebody on a zebra, or waiting at it. */
  #zebra(a: Agent, reach: number): Obstacle | null {
    if (a.turn || a.panic > 0) return null;
    const { arc } = a;
    for (const m of this.#marks.on(arc.edge.id)) {
      const ahead = (arc.sign === 1 ? m.s : arc.length - m.s) - a.s - nose(a) - 2.2;
      if (m.kind !== 'zebra' || ahead < -1 || ahead > reach) continue;
      mid.x = m.x;
      mid.y = a.y;
      mid.z = m.z;
      for (const e of this.#entities.near(mid, arc.half + 2.5, PEOPLE)) {
        if ((e as { vehicle?: Vehicle | null }).vehicle || e.tags.has('driver')) continue;
        this.#net.at(arc, arc.sign === 1 ? m.s : arc.length - m.s, 0, at);
        const ex = e.position.x - at.x, ez = e.position.z - at.z, side = -ex * at.tz + ez * at.tx, along = ex * at.tx + ez * at.tz, towards = -(-e.velocity.x * at.tz + e.velocity.z * at.tx) * Math.sign(side - a.u);
        if (Math.abs(along) > 3.2) continue;
        const onRoad = Math.abs(side) < arc.half - 0.2;
        // Across already and walking away.
        if (onRoad && Math.abs(side - a.u) > a.body.width / 2 + 0.6 && towards < -0.1) continue;
        // Somebody who just stands there does not want to cross.
        if (a.still > TIRED && Math.hypot(e.velocity.x, e.velocity.z) < 0.3) continue;
        // Istanbul: about half of them stop for somebody who only waits.
        if (!onRoad && (towards < 0.2 || a.temper.rude > 0.55)) continue;
        return { gap: Math.max(0.1, ahead), speed: 0, u: a.u, half: 1, length: 3, alive: true, polite: true };
      }
    }
    return null;
  }
}

const PEOPLE = ['npc', 'player'] as const;
