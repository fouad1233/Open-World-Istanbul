import type { Rng } from '@contracts';
import { approach, clamp } from '@core';
import { point, type Arc, type Net } from '../net/net.ts';
import { turnAt, type Turn } from '../net/turn.ts';
import { follow, nose, rear, type Agent, type Body, type Obstacle, type Temper } from './agent.ts';
import { chooseLane, planAhead } from './choice.ts';
import { mayGo, progress, type Crowd } from './crossing.ts';
import { givesWay, passing, TIRED } from './passing.ts';

export interface NewAgent { arc: number; lane: number; s: number; v: number; body: Body; temper: Temper; top: number; /** Exact place of a car that was somewhere already. */ u?: number; yaw?: number }

/** Something to brake for: metres to it, its speed, what it is, and who. */
type Heed = (gap: number, speed: number, reason: Agent['reason'], other?: { readonly calm: boolean }) => void;

const NOBODY: ReadonlySet<Agent> = new Set();
const EMPTY: readonly Agent[] = [];
const at = point();
/** Seconds of standing after which nobody waits any longer for a car that only looks as if it were in the way. */
const PATIENT = 7;
/** Seconds at a junction after which the others keep it free for somebody. */
const STARVES = 12, ELSEWHERE = 16;

/** All drivers on the lanes. Pure logic: knows the road net and the lights, nothing of models, physics or players. */
export class TrafficSim implements Crowd {
  readonly net: Net;
  readonly agents = new Set<Agent>();
  time = 0;
  #turn = 0;
  /** Asked about five times a second per driver: what else is on the road ahead? Set by the game. */
  look: ((a: Agent, reach: number) => Obstacle | null) | null = null;
  /** Counted for tests and for the debug panel. */
  readonly tally = { red: 0, junctions: 0, honks: 0 };
  readonly #rng: Rng;
  readonly #on = new Map<number, Agent[]>();
  readonly #inside = new Map<number, Set<Agent>>();
  readonly #starved = new Map<number, Agent>();
  #serial = 1;

  constructor(net: Net, rng: Rng) {
    this.net = net;
    this.#rng = rng;
  }

  on(arc: number): readonly Agent[] {
    return this.#on.get(arc) ?? EMPTY;
  }

  inside(node: number): ReadonlySet<Agent> {
    return this.#inside.get(node) ?? NOBODY;
  }

  starved(node: number): Agent | null {
    const a = this.#starved.get(node);
    if (!a) return null;
    if (this.agents.has(a) && !a.turn && a.arc.to === node && a.waited > STARVES && !a.behind && !a.claims.length) return a;
    this.#starved.delete(node);
    return null;
  }

  /** The curve an agent takes at the end of its road. */
  turnOf(a: Agent): Turn | null {
    if (a.plan.length === 0) return null;
    const next = this.net.arc(a.plan[0]);
    return this.net.turn(a.arc, a.lane, next, this.net.laneInto(a.arc, a.lane, next));
  }

  add({ arc: id, lane, s, v, body, temper, top, u: exact, yaw }: NewAgent): Agent {
    const arc = this.net.arc(id), u = exact ?? this.net.laneAt(arc, lane);
    const a: Agent = {
      id: this.#serial++, body, temper, arc, lane, s, u, v, a: 0, owed: 0, turn: null, p: 0, drift: 0, plan: [], routed: false, goal: null, arrived: false, claims: [], dodge: null, asks: null, behind: null, halt: null, reason: 'free',
      still: 0, stuck: 0, calm: false, waited: 0, aside: 0, panic: 0, think: 0, light: 'none', ran: -1, honkAt: 0, honkUntil: 0, obstacle: null, fx: 0, fz: 0, rx: 0, rz: 0, y: 0, yaw: 0, top,
    };
    this.agents.add(a);
    this.#enter(a, arc);
    planAhead(this.net, a, this.#rng);
    this.net.at(arc, s, u, at);
    a.fx = at.x;
    a.fz = at.z;
    a.rx = at.x + (yaw === undefined ? -at.tx : Math.sin(yaw)) * body.wheelbase;
    a.rz = at.z + (yaw === undefined ? -at.tz : Math.cos(yaw)) * body.wheelbase;
    this.#pose(a);
    return a;
  }

  remove(a: Agent): void {
    if (!this.agents.delete(a)) return;
    this.#leave(a, a.arc);
    for (const c of a.claims) this.#inside.get(c.turn.node)?.delete(a);
    a.claims.length = 0;
  }

  /** Drives to a point: arcs from the one it is on. */
  send(a: Agent, plan: readonly number[], goal: { arc: number; s: number } | null): void {
    // What is claimed is driven; a new way begins behind it.
    const kept = a.claims.length;
    if (kept && plan[kept - 1] !== a.plan[kept - 1]) return;
    a.plan = [...plan];
    a.routed = goal !== null;
    a.goal = goal;
    a.arrived = false;
    if (a.halt?.kind === 'goal') a.halt = null;
  }

  honk(a: Agent, seconds: number, delay = 0): void {
    if (a.honkUntil > this.time) return;
    a.honkAt = this.time + delay;
    a.honkUntil = a.honkAt + seconds;
    this.tally.honks++;
  }

  step(dt: number): void {
    this.time += dt;
    for (const list of this.#on.values()) sort(list);
    this.#turn++;
    let i = 0;
    for (const a of this.agents) {
      // A driver decides 30 times a second; the car moves in every picture.
      a.owed += dt;
      if (dt > 0.03 || (this.#turn + i++) & 1) {
        this.#decide(a, a.owed);
        a.owed = 0;
      }
      this.#move(a, dt);
    }
  }

  /* ---------------------------------------------------------------- one driver */

  #decide(a: Agent, dt: number): void {
    const { net } = this, { temper, arc } = a;
    if ((a.think -= dt) <= 0) this.#think(a);
    // Slowly past a car in the second row.
    const limit = Math.min(arc.limit * temper.pace * (a.panic > 0 ? 1.7 : 1) * (a.aside > 0 ? 0.45 : 1), a.top, a.dodge ? 5 + temper.rude * 3 : 99);
    const local = a.turn ? a.turn.pace : net.pace(arc, a.s), rush = 0.9 + temper.rude * 0.3 + (a.panic > 0 ? 0.35 : 0), wish = Math.max(1.5, Math.min(limit, local * rush));
    let acc = temper.pull * (1 - Math.min(4, a.v / wish) ** 4), why = 'free' as Agent['reason'];
    let calm = false;
    const heed: Heed = (gap, speed, reason, other) => {
      const x = follow(a, wish, gap, speed);
      if (x < acc) [acc, why, calm] = [x, reason, reason === 'light' || !!other?.calm];
    };
    // Obstacles seen a moment ago come closer meanwhile.
    const seen = a.obstacle;
    if (seen) {
      seen.gap -= (a.v - seen.speed) * dt;
      if (a.panic > 0 && seen.polite) a.obstacle = null;
      else if (Math.abs(seen.u - a.u) < seen.half + a.body.width / 2 + (seen.alive && a.still < TIRED ? 0.35 : 0.12)) heed(seen.gap + (a.dodge && !seen.alive ? a.temper.space - 0.5 : 0), Math.max(0, seen.speed), 'obstacle');
    }
    this.#ahead(a, wish, heed);
    if (!a.turn) {
      const guest = givesWay(this, this.net, a);
      if (guest) heed(guest.gap, 0, 'way', guest.to);
    }
    if (a.stuck < PATIENT && (a.turn || a.s < arc.cutIn + 8 || arc.length - arc.cutOut - a.s < 9 + a.v)) this.#brush(a, heed);
    a.a = clamp(acc, -8.5, temper.pull);
    a.reason = why;
    const standing = a.v < 0.25;
    a.still = standing ? a.still + dt : 0;
    a.calm = calm;
    a.stuck = standing && !calm && !a.halt && !a.arrived ? a.stuck + dt : Math.max(0, a.stuck - dt * 4);
    a.waited = standing && why === 'way' ? a.waited + dt : a.v > 2 ? 0 : a.waited;
    // It cannot go on: the junction is free for others.
    if (a.still > 4 && acc < 0.05 && a.claims.length && !a.turn) this.#unclaim(a, 0);
    if (a.waited > STARVES && !a.behind && !a.turn && a.arc.length - a.arc.cutOut - a.s < 4 && !this.starved(a.arc.to)) this.#starved.set(a.arc.to, a);
    a.aside = Math.max(0, a.aside - dt);
    a.panic = Math.max(0, a.panic - dt);
  }

  /** Walks along the way of this driver and reports everything it has to brake for. */
  #ahead(a: Agent, wish: number, heed: Heed): void {
    const { net } = this, reach = 14 + a.v * 3.2 + (a.v * a.v) / 5, front = nose(a);
    let { arc } = a, lane = a.lane, u = a.u, before: number, index = 0;
    if (a.turn) {
      // Inside a junction: the others in it, then the road behind it.
      const { turn } = a;
      this.#within(a, turn, -a.p - front, heed);
      before = turn.length - a.p - front;
      arc = net.arc(turn.to);
      lane = turn.toLane;
      u = net.laneAt(arc, lane) + a.drift;
      index = 1;
      if (this.#leader(a, arc, arc.cutIn, before, u, heed)) return;
      before -= arc.cutIn;
    } else {
      before = -a.s - front;
      if (this.#leader(a, arc, a.s, -front, u, heed)) return;
    }
    // `before` = metres from my bumper to the start of `arc`.
    for (; before < reach; index++) {
      const line = before + arc.length - arc.cutOut;
      if (a.halt && !a.halt.reached && a.halt.arc === arc.id) heed(Math.max(0.05, before + a.halt.s + front + a.temper.space), 0, 'stop');
      const next = a.plan[index];
      if (next === undefined) {
        if (!a.goal) heed(line + arc.cutOut, 0, 'end');
        return;
      }
      if (line > reach) return;
      if (this.#light(a, arc, before, line, index, heed)) return this.#tail(a, arc, arc.to, line, u, heed);
      const to = net.arc(next), turn = a.claims[index]?.turn ?? net.turn(arc, lane, to, net.laneInto(arc, lane, to));
      // Slow enough for the curve when it begins.
      if (a.v > turn.pace) {
        const need = (a.v * a.v - turn.pace * turn.pace) / (2 * Math.max(line, 0.5));
        if (need > 1.6) heed(Math.max(0.3, line) + 6, turn.pace, 'free');
      }
      if (index >= a.claims.length) {
        const brake = (a.v * a.v) / (2 * a.temper.brake) + 4 + a.v * 0.4;
        // Far enough to stop in comfort: no reason to be slow yet.
        if (line > brake) return;
        if (!net.isJoint(turn.node) && !mayGo(net, this, a, turn, line)) {
          this.#tail(a, arc, turn.node, line, u, heed);
          return heed(Math.max(0.05, line + a.temper.space - 0.6), 0, 'way', a.behind ?? undefined);
        }
        this.#claim(a, turn);
      }
      this.#within(a, turn, line, heed);
      if (this.#leader(a, to, to.cutIn, line + turn.length, net.laneAt(to, turn.toLane), heed)) return;
      before = line + turn.length - to.cutIn;
      [arc, lane] = [to, turn.toLane];
    }
  }

  /** First one ahead on this road in my way. `gap` = metres from my bumper to `from`. */
  #leader(a: Agent, arc: Arc, from: number, gap: number, u: number, heed: Heed): boolean {
    for (const o of this.on(arc.id)) {
      if (o === a || o.s <= from || o.turn) continue;
      if (Math.abs(o.u - u) > (o.body.width + a.body.width) / 2 + (a.body.slim ? 0.12 : 0.22)) continue;
      heed(Math.max(0.05, gap + o.s - rear(o) - from), o.v, 'leader', o);
      return true;
    }
    return false;
  }

  /** Somebody of my road has begun to turn and its tail still stands in front of the line. */
  #tail(a: Agent, arc: Arc, node: number, line: number, u: number, heed: Heed): void {
    for (const o of this.inside(node)) {
      if (o === a || o.arc !== arc || !o.turn || o.p > rear(o)) continue;
      if (Math.abs(this.net.laneAt(arc, o.turn.fromLane) + o.drift - u) < (o.body.width + a.body.width) / 2 + 0.2) heed(Math.max(0.05, line + o.p - rear(o)), o.v, 'leader', o);
    }
  }

  /** Bodies in the way that no lane and no junction knows of: junctions of several nodes a few metres apart. Of two that see each other the older one goes. */
  #brush(a: Agent, heed: Heed): void {
    for (const o of this.agents) {
      if (o === a || Math.abs(o.fx - a.fx) + Math.abs(o.fz - a.fz) > 30 || Math.abs(o.y - a.y) > 3 || (o.arc === a.arc && !o.turn && !a.turn)) continue;
      const gap = inWay(a, o);
      if (gap !== null && !(a.id < o.id && inWay(o, a) !== null)) heed(Math.max(0.05, gap), Math.max(0, o.v * Math.cos(o.yaw - a.yaw)), 'way', o);
    }
  }

  /** Others inside the junction. `start` = metres from my bumper to the start of the curve. */
  #within(a: Agent, turn: Turn, start: number, heed: Heed): void {
    for (const o of this.inside(turn.node)) {
      if (o === a) continue;
      const claim = o.claims.find((c) => c.turn.node === turn.node);
      if (!claim) continue;
      // Two who wait for each other: there is room, so one goes.
      if (a.stuck > PATIENT && o.v < 0.3 && inWay(a, o) === null) continue;
      const theirs = claim.turn, at = progress(this.net, o, theirs);
      if (theirs.from === turn.from && theirs.fromLane === turn.fromLane) {
        // Out of the same lane: it is ahead until it has turned off.
        if (!o.turn || at <= -start - nose(a)) continue;
        const clash = theirs.to === turn.to ? null : this.net.clash(turn, theirs);
        if (clash && at - rear(o) > clash.b1) continue;
        if (Math.abs(o.drift - a.drift) < (o.body.width + a.body.width) / 2) heed(Math.max(0.05, start + at - rear(o)), o.v, 'leader', o);
        continue;
      }
      const clash = this.net.clash(turn, theirs);
      if (!clash || at - rear(o) > clash.b1 || -start > clash.a1) continue;
      // Whoever is nearer to the place where the ways meet goes first: that can never become a circle of waiting cars.
      const lead = start + clash.a0 - (clash.b0 - at - nose(o));
      if (lead < 0 || (lead === 0 && a.id < o.id)) continue;
      if (theirs.to === turn.to && at > clash.b0 - 2) heed(Math.max(0.05, start + turn.length - (theirs.length - at) - rear(o)), o.v, 'leader', o);
      else if (start + clash.a0 > -0.5) heed(Math.max(0.05, start + clash.a0), 0, 'way');
    }
  }

  /** True when this driver stops for the light. */
  #light(a: Agent, arc: Arc, before: number, line: number, index: number, heed: Heed): boolean {
    const signal = this.net.signals?.approach(arc.edge.id, arc.sign);
    if (index === 0) this.#green(a, signal?.light ?? 'none');
    if (!signal || signal.light === 'green') return false;
    const stop = Math.min(before + signal.stop, line);
    if (stop < -1.2) return false;
    const brake = (a.v * a.v) / (2 * Math.max(stop, 0.1));
    if (signal.light === 'yellow' && brake > a.temper.brake * (1.1 - a.temper.rude * 0.4)) return false;
    // Whoever has decided to run it does not stop on the line again.
    if (a.ran === arc.id) return false;
    if (signal.light === 'red' && (brake > 7.5 || a.panic > 0 || (a.temper.outlaw && stop < 3 && a.waited + a.still > 1.5))) {
      if (stop >= 0 && stop < 3) {
        a.ran = arc.id;
        this.tally.red++;
      }
      return false;
    }
    heed(Math.max(0.05, stop + a.temper.space - 0.5), 0, 'light');
    // Who stands at the line has not claimed the junction yet.
    if (index < a.claims.length && a.v < 0.5) this.#unclaim(a, index);
    return true;
  }

  /** Half a second after green somebody behind the first car sounds the horn. */
  #green(a: Agent, light: Agent['light']): void {
    if (a.light === 'red' && light === 'green' && a.still > 2 && this.#rng.chance(0.12 + a.temper.rude * 0.3) && this.on(a.arc.id).at(-1) !== a) this.honk(a, 0.25 + this.#rng.next() * 0.5, 0.45 + this.#rng.next() * 0.5);
    a.light = light;
  }

  #claim(a: Agent, turn: Turn): void {
    a.claims.push({ turn });
    let set = this.#inside.get(turn.node);
    if (!set) this.#inside.set(turn.node, (set = new Set()));
    set.add(a);
  }

  #unclaim(a: Agent, from: number): void {
    for (const c of a.claims.splice(from)) this.#inside.get(c.turn.node)?.delete(a);
  }

  /** Slow thoughts: lanes, obstacles, impatience. */
  #think(a: Agent): void {
    a.think = 0.18 + this.#rng.next() * 0.06;
    planAhead(this.net, a, this.#rng);
    const reach = 10 + a.v * 2.2 + (a.v * a.v) / 6;
    a.obstacle = this.look?.(a, reach) ?? null;
    if (a.turn) return;
    const list = this.on(a.arc.id);
    if (a.claims.length === 0 && !a.halt && a.aside <= 0 && this.#rng.chance(0.25)) {
      const lane = chooseLane(this.net, list, a, Math.min(a.arc.limit * a.temper.pace, a.top));
      if (lane !== a.lane) {
        a.lane = lane;
        a.dodge = null;
      } else if (!a.routed && a.reason !== 'free' && a.arc.length - a.s < 45 && a.plan.length) this.#rethink(a);
    }
    // No room there for a long time, perhaps because everybody waits for everybody round a block: another street will do.
    if (!a.routed && !a.calm && a.waited > ELSEWHERE && !a.claims.length && this.#rng.chance(0.1)) this.#elsewhere(a);
    a.dodge = passing(this.net, this, a, list);
    if (a.reason === 'leader' && a.still > 5 && a.light !== 'red' && this.#rng.chance(0.01 + a.temper.rude * 0.02)) this.honk(a, 0.3 + this.#rng.next());
    if (a.reason === 'obstacle' && a.still > 1.2 && this.#rng.chance(0.05 + a.temper.rude * 0.12)) this.honk(a, 0.3 + this.#rng.next() * 1.2);
  }

  #elsewhere(a: Agent): void {
    const others = this.net.next(a.arc).filter((id) => id !== a.plan[0] && this.net.arc(id).rank > 1);
    if (!others.length) return;
    a.plan = [this.#rng.pick(others)];
    planAhead(this.net, a, this.#rng);
  }

  /** In the wrong lane for the way it wanted: take one that fits. */
  #rethink(a: Agent): void {
    const [first, last] = this.net.lanesFor(a.arc, this.net.arc(a.plan[0]));
    if (a.lane >= first && a.lane <= last) return;
    a.plan.length = 0;
    planAhead(this.net, a, this.#rng);
  }

  /* ---------------------------------------------------------------- moving */

  #move(a: Agent, dt: number): void {
    const v = Math.max(0, a.v + a.a * dt), ds = ((a.v + v) / 2) * dt;
    a.v = v;
    if (a.halt && !a.halt.reached && a.v < 0.15 && a.arc.id === a.halt.arc && Math.abs(a.s - a.halt.s) < 6) a.halt.reached = true;
    if (a.halt?.reached) {
      a.v = 0;
      a.halt.seconds -= dt;
      if (a.halt.seconds <= 0 && gapBehind(this.on(a.arc.id), a)) a.halt = null;
      return;
    }
    // Wheels turned, foot on and off the brake: that is how one gets out from behind a parked car.
    const squeezes = a.dodge !== null && a.still > 1.5 && !a.turn;
    if (ds < 1e-5 && !squeezes) return;
    if (a.turn) {
      a.p += ds;
      a.drift = approach(a.drift, 0, ds * 0.12);
      if (a.p >= a.turn.length) this.#arrive(a, a.turn);
    } else {
      a.s += ds;
      const { arc } = a, right = arc.half - a.body.width / 2 - 0.15, want = a.aside > 0 || a.halt ? right : this.net.laneAt(arc, a.lane) + (a.dodge?.u ?? this.#between(a));
      a.u = approach(a.u, want, ds * (a.dodge && v < 4 ? 0.5 : a.body.slim ? 0.3 : 0.16) + (squeezes ? 0.2 * dt : 0));
      if (a.goal && a.goal.arc === arc.id && a.plan.length === 0 && !a.halt && !a.arrived) a.halt = { arc: arc.id, s: Math.min(a.goal.s, arc.length - arc.cutOut - nose(a)), seconds: Infinity, kind: 'goal', reached: false };
      if (a.goal && a.halt?.kind === 'goal' && a.s >= a.halt.s - 1.5) a.arrived = true;
      if (a.dodge && (a.dodge.arc !== arc.id || a.s > a.dodge.until)) a.dodge = null;
      if (a.s >= arc.length - arc.cutOut) {
        const claim = a.claims[0];
        if (claim) {
          a.turn = claim.turn;
          a.p = a.s - (arc.length - arc.cutOut);
          a.drift = a.u - this.net.laneAt(arc, claim.turn.fromLane);
          this.tally.junctions++;
        } else {
          a.s = arc.length - arc.cutOut;
          a.v = 0;
        }
      }
    }
    this.#pose(a);
  }

  /** Two-wheelers ride on the line between the lanes, or beside the only one. */
  #between(a: Agent): number {
    if (!a.body.slim) return 0;
    const { arc } = a;
    return (a.id & 1 && a.lane > 0 ? -0.5 : arc.lanes > 1 && a.lane < arc.lanes - 1 ? 0.5 : arc.lanes > 1 ? -0.5 : 0.34) * arc.laneWidth;
  }

  #arrive(a: Agent, turn: Turn): void {
    const old = a.arc, arc = this.net.arc(turn.to);
    this.#leave(a, old);
    this.#inside.get(turn.node)?.delete(a);
    a.claims.shift();
    a.plan.shift();
    a.s = arc.cutIn + a.p - turn.length;
    a.u = this.net.laneAt(arc, turn.toLane) + a.drift;
    a.arc = arc;
    a.lane = turn.toLane;
    a.turn = null;
    a.p = 0;
    a.dodge = null;
    a.waited = 0;
    a.light = 'none';
    a.ran = -1;
    this.#enter(a, arc);
    planAhead(this.net, a, this.#rng);
  }

  /** The front axle is on the line, the rear axle is dragged behind it: real cars cut corners the same way. */
  #pose(a: Agent): void {
    if (a.turn) turnAt(a.turn, a.p, a.drift, at);
    else this.net.at(a.arc, a.s, a.u, at);
    const { wheelbase } = a.body, dx = at.x - a.rx, dz = at.z - a.rz, l = Math.hypot(dx, dz) || 1;
    a.fx = at.x;
    a.fz = at.z;
    a.rx = at.x - (dx / l) * wheelbase;
    a.rz = at.z - (dz / l) * wheelbase;
    a.yaw = Math.atan2(-dx, -dz);
    a.y = at.y - (at.slope * wheelbase) / 2;
  }

  #enter(a: Agent, arc: Arc): void {
    let list = this.#on.get(arc.id);
    if (!list) this.#on.set(arc.id, (list = []));
    list.push(a);
    sort(list);
  }

  #leave(a: Agent, arc: Arc): void {
    const list = this.#on.get(arc.id), i = list?.indexOf(a) ?? -1;
    if (i >= 0) list!.splice(i, 1);
    if (list && !list.length) this.#on.delete(arc.id);
  }
}

/** Metres from my bumper to a car that stands across the way straight ahead, or null. Whoever comes towards me is met in the lane, not here. */
function inWay(a: Agent, o: Agent): number | null {
  const s = Math.sin(a.yaw), c = Math.cos(a.yaw), dx = (o.fx + o.rx) / 2 - a.fx, dz = (o.fz + o.rz) / 2 - a.fz, along = -dx * s - dz * c, cos = Math.cos(o.yaw - a.yaw), sin = Math.abs(Math.sin(o.yaw - a.yaw));
  if (along < 0 || cos < -0.7) return null;
  const { length, width } = o.body, deep = (Math.abs(cos) * length + sin * width) / 2, gap = along - deep - nose(a);
  if (gap > 2 + a.v || gap < -1.2 || Math.abs(dx * c - dz * s) > (sin * length + Math.abs(cos) * width + a.body.width) / 2 + 0.1) return null;
  return gap;
}

function gapBehind(list: readonly Agent[], me: Agent): boolean {
  for (const o of list) if (o !== me && o.s < me.s && !o.halt && me.s - rear(me) - o.s - nose(o) < o.v * 1.4 && o.v > 1) return false;
  return true;
}

/** Nearly in order already: insertion sort, without objects. */
function sort(list: Agent[]): void {
  for (let i = 1; i < list.length; i++) {
    const a = list[i];
    let k = i - 1;
    while (k >= 0 && list[k].s > a.s) list[k + 1] = list[k--];
    list[k + 1] = a;
  }
}
