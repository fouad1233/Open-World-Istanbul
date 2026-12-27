import type { EntityRef, GameContext, Vec3, Vehicle } from '@contracts';
import type { DriverHandle, DriverService, DriverTask, DrivingStyle } from '@contracts/ext/drivers.ts';
import { angleDelta, clamp } from '@core';
import type { Fleet, Ride } from '../fleet/fleet.ts';
import type { Net } from '../net/net.ts';
import { temperOf } from '../sim/agent.ts';
import type { TrafficSim } from '../sim/traffic-sim.ts';
import { remaining, wayTo } from '../sim/way.ts';
import { Line } from './line.ts';
import { Skipper } from './skipper.ts';
import { WheelPilot } from './wheel-pilot.ts';

const NERVE: Record<DrivingStyle, number> = { calm: 0.1, normal: 0.3, hurried: 0.55, race: 0.95, chase: 0.9, flee: 0.85 };
/** m/s where nothing else is said. */
const SPEED: Record<DrivingStyle, number> = { calm: 13, normal: 16, hurried: 23, race: 80, chase: 48, flee: 42 };
/** Seconds between two looks at the map in a pursuit. */
const REPLAN = 1.4;
/** Seconds in front of something that will not move before it is passed on the pavement, and seconds that takes. */
const BLOCKED = 14, DETOUR = 5;

export interface Shared { ctx: GameContext; net: Net; sim: TrafficSim; fleet: Fleet }

/** Drivers for hire: taxis, police, races. On the lanes with everybody else where that is enough, with pedals and wheel where it is not. */
export class Drivers implements DriverService {
  readonly #shared: Shared;
  readonly #handles = new Map<Vehicle, Handle>();

  constructor(shared: Shared) {
    this.#shared = shared;
  }

  get count(): number {
    return this.#handles.size;
  }

  /** What the first one is doing, for the debug panel. */
  get note(): string {
    for (const h of this.#handles.values()) return `${h.vehicle.def.id} ${h.state}, ${h.note}`;
    return '–';
  }

  drive(vehicle: Vehicle, task: DriverTask, opts: { archetype?: string } = {}): DriverHandle {
    let handle = this.#handles.get(vehicle);
    if (!handle) {
      this.#handles.set(vehicle, (handle = new Handle(this.#shared, vehicle, () => this.#handles.delete(vehicle))));
      if (!vehicle.driver) this.#shared.fleet.people.seat(vehicle, opts.archetype);
    }
    handle.setTask(task);
    return handle;
  }

  driverOf(vehicle: Vehicle): DriverHandle | null {
    return this.#handles.get(vehicle) ?? null;
  }

  /** A crash made physics out of it. True when this vehicle is ours. */
  shaken(vehicle: Vehicle): boolean {
    const handle = this.#handles.get(vehicle);
    handle?.shaken();
    return handle !== undefined;
  }

  fixedUpdate(dt: number): void {
    for (const h of this.#handles.values()) h.step(dt);
  }

  /** Lets go of vehicles that no longer exist, and of those the player drives himself. */
  forget(vehicle: Vehicle): void {
    this.#handles.get(vehicle)?.release();
  }
}

class Handle implements DriverHandle {
  readonly vehicle: Vehicle;
  readonly #o: Shared;
  readonly #gone: () => void;
  #task: DriverTask = {};
  #style: DrivingStyle = 'normal';
  #ride: Ride | null = null;
  #pilot: WheelPilot | null = null;
  #skipper: Skipper | null = null;
  #line: Line | null = null;
  #target: Vec3 | null = null;
  #replan = 0;
  #dazed = 0;
  /** Seconds left of going round something with pedals and wheel. */
  #detour = 0;
  /** The player sits at the wheel and lets it drive: that is no reason to stop. */
  #chauffeur = false;
  #arrived = false;
  /** The lanes do not lead to this goal. */
  #lost = false;
  #over = false;
  #leg = 0;

  constructor(shared: Shared, vehicle: Vehicle, gone: () => void) {
    this.#o = shared;
    this.vehicle = vehicle;
    this.#gone = gone;
  }

  get state(): DriverHandle['state'] {
    if (this.#over) return 'stopped';
    if (this.#arrived || (this.#ride?.agent.arrived && this.#ride.agent.v < 0.4)) return 'arrived';
    return (this.#ride?.agent.stuck ?? this.#pilot?.stuck ?? 0) > 8 ? 'stuck' : 'driving';
  }

  /** For the debug panel. */
  get note(): string {
    const a = this.#ride?.agent;
    return a ? `lanes: ${a.reason}, ${a.v.toFixed(1)} m/s, arc ${a.arc.id} ${a.arc.edge.class} ${a.s.toFixed(0)}/${a.arc.length.toFixed(0)}, ${a.plan.length} to go, waited ${a.waited.toFixed(0)}` : this.#skipper ? 'helm' : `wheels: stuck ${(this.#pilot?.stuck ?? 0).toFixed(1)}`;
  }

  get remaining(): number {
    if (this.#task.follow) return Infinity;
    if (this.#ride) return remaining(this.#o.net, this.#ride.agent);
    if (this.#skipper && this.#target) return Math.hypot(this.#target[0] - this.vehicle.position.x, this.#target[2] - this.vehicle.position.z);
    return this.#task.to || this.#task.path ? (this.#line?.remaining ?? Infinity) : Infinity;
  }

  setTask(task: DriverTask): void {
    if (this.#over) return;
    this.#task = task;
    this.#style = task.style ?? 'normal';
    this.#chauffeur = this.vehicle.driver?.kind === 'player';
    this.#arrived = this.#lost = false;
    this.#line = task.path ? new Line(task.path, task.loop) : null;
    this.#target = task.to ?? null;
    this.#replan = this.#leg = 0;
    const lanes = !task.follow && !task.path && NERVE[this.#style] < 0.6 && this.vehicle.def.kind !== 'boat';
    if (lanes) this.#toLanes();
    else this.#toWheels();
  }

  release(): void {
    if (this.#over) return;
    this.#leaveLanes();
    this.#over = true;
    Object.assign(this.vehicle.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 0, horn: false });
    this.#gone();
  }

  shaken(): void {
    this.#leaveLanes();
    this.#dazed = 1.5;
    this.#pilot ??= new WheelPilot(this.vehicle);
  }

  /** Into the simulation, if it stands near enough to a lane; otherwise it drives there first. */
  #toLanes(): boolean {
    const { fleet, sim, net, ctx } = this.#o, { topSpeed } = this.#task;
    this.#ride ??= fleet.of(this.vehicle) ?? (this.vehicle.mode === 'parked' || Math.abs(this.vehicle.speed) < 25 ? fleet.adopt(this.vehicle, 1.4) : null);
    const ride = this.#ride;
    if (!ride) {
      this.#pilot ??= new WheelPilot(this.vehicle);
      if (this.vehicle.mode !== 'dynamic') this.vehicle.mode = 'dynamic';
      return false;
    }
    ride.hired = true;
    this.#pilot = null;
    const a = ride.agent;
    a.temper = temperOf(ctx.rng(`hired/${this.vehicle.id}`), this.#style === 'calm' ? 'calm' : this.#style === 'hurried' ? 'hurried' : 'car');
    a.top = topSpeed ?? 60;
    a.halt = null;
    if (this.#target) {
      const way = wayTo(net, a, this.#target);
      if (!way) {
        // No legal way from here: with pedals and wheel it finds one.
        this.#lost = true;
        this.#toWheels();
        return false;
      }
      sim.send(a, way.plan, way.goal);
    } else sim.send(a, a.claims.map((c) => c.turn.to), null);
    return true;
  }

  #toWheels(): void {
    this.#leaveLanes();
    if (this.vehicle.def.kind === 'boat') this.#skipper ??= new Skipper();
    else this.#pilot ??= new WheelPilot(this.vehicle);
    if (this.vehicle.mode !== 'dynamic') this.vehicle.mode = 'dynamic';
  }

  #leaveLanes(): void {
    if (this.#ride && this.#o.fleet.rides.has(this.#ride.agent)) this.#o.fleet.release(this.#ride);
    this.#ride = null;
  }

  step(dt: number): void {
    if (this.vehicle.mode === 'kinematic' && this.#ride) {
      const { agent } = this.#ride;
      if (agent.reason !== 'obstacle' || agent.stuck < BLOCKED || !agent.obstacle || agent.obstacle.alive) return;
      this.#detour = DETOUR;
      this.#replan = 0;
      this.#toWheels();
    }
    const { driver } = this.vehicle;
    if (!this.vehicle.alive || (driver?.kind === 'player' && !this.#chauffeur)) return this.release();
    this.#dazed -= dt;
    this.#replan -= dt;
    this.#detour -= dt;
    if (this.#skipper) return this.#sail(dt, this.#skipper);
    const pilot = this.#pilot;
    if (!pilot) return;
    if (this.#dazed > 0 || this.#arrived) return pilot.hold();
    const calm = NERVE[this.#style] < 0.6 && !this.#task.follow && !this.#task.path && !this.#lost;
    if (this.#replan <= 0) {
      this.#replan = REPLAN;
      if (calm && this.#detour <= 0 && this.#toLanes()) return;
      this.#plan(calm);
    }
    if (!this.#line) return pilot.hold();
    const { follow } = this.#task;
    pilot.step(dt, this.#line, { speed: this.#speed(), nerve: NERVE[this.#style], target: this.#style === 'chase' && follow?.kind === 'vehicle' ? (follow as Vehicle) : null }, this.#o.ctx.services.get('entities'));
    if (this.#line.done && this.#target && !follow && Math.abs(this.vehicle.speed) < 1.5) this.#arrived = true;
    else if (this.#line.done && this.#task.path) this.#arrived = true;
  }

  #speed(): number {
    const { follow, topSpeed } = this.#task, most = topSpeed ?? SPEED[this.#style];
    if (this.#detour > 0) return Math.min(most, 4);
    if (!follow || this.#style === 'chase') return most;
    const gap = distance(this.vehicle, follow) - this.vehicle.def.dimensions.length - 4, theirs = Math.hypot(follow.velocity.x, follow.velocity.z);
    return clamp(theirs + (gap - 6) * 0.5, 0, most);
  }

  /** The next stretch of road, or straight at somebody close by. */
  #plan(home: boolean): void {
    const { vehicle: v } = this, { roads } = this.#o.net, { x, y, z } = v.position, { follow, path } = this.#task;
    if (path) return;
    if (home) {
      // Back to the nearest lane, in the direction it is easiest to join.
      const hit = roads.nearest(x, z, { mode: 'car', y, maxDistance: 60 });
      if (hit) this.#line = new Line(laneAhead(this.#o.net, hit.edge.id, x, z, v.yaw));
      return;
    }
    let to = follow ? lead(v, follow) : this.#target;
    if (follow && distance(v, follow) < 45) return void (this.#line = new Line([[x, y, z], to!]));
    if (!to) {
      // Away from here, somewhere: a new corner of the city whenever the last one is near.
      if (this.#line && this.#line.remaining > 80) return;
      const rng = this.#o.ctx.rng(`flee/${v.id}/${this.#leg++}`), yaw = v.yaw + rng.range(-0.9, 0.9), far = rng.range(500, 1100);
      to = [x - Math.sin(yaw) * far, y, z - Math.cos(yaw) * far];
    } else if (!follow && this.#line && !this.#line.done && this.#pilot!.stuck < 4) return;
    const route = roads.route([x, z], [to[0], to[2]]);
    if (route && route.points.length > 1) this.#line = new Line([...onTheRight(route.points), ...(follow || !this.#target ? [] : [to])]);
    else this.#line = new Line([[x, y, z], to]);
  }

  #sail(dt: number, skipper: Skipper): void {
    const { vehicle: v } = this, { services } = this.#o.ctx, world = services.tryGet('world'), { controls: c } = v, { follow, path } = this.#task;
    if (path) {
      this.#line!.advance(v.position.x, v.position.z);
      const p = { x: 0, y: 0, z: 0 };
      this.#line!.ahead(v.position.x, v.position.z, 20 + Math.abs(v.speed) * 2, p);
      this.#target = [p.x, 0, p.z];
      if (this.#line!.done) this.#arrived = true;
    } else if (follow) this.#target = lead(v, follow);
    if (!this.#target || !world || this.#arrived) return void Object.assign(c, { throttle: 0, steer: 0 });
    const left = Math.hypot(this.#target[0] - v.position.x, this.#target[2] - v.position.z), draft = v.def.physics.type === 'boat' ? v.def.physics.draft : 1;
    if (this.#replan <= 0) {
      this.#replan = 0.4;
      skipper.plan(world, services.get('entities'), v, this.#target, Math.abs(v.speed), draft, 0.4);
    }
    if (!follow && !path && left < v.def.dimensions.length + 6) this.#arrived = true;
    const wish = Math.min(this.#task.topSpeed ?? 40, this.#speed()) * skipper.power, off = angleDelta(v.yaw, skipper.course);
    c.steer = clamp(-off * 1.6, -1, 1);
    c.throttle = clamp((wish - v.speed) * 0.25 + 0.2, wish < 1 ? -0.4 : 0, 1);
  }
}

/** Where it will be in a moment. */
function lead(from: Vehicle, { position: p, velocity: u }: EntityRef): Vec3 {
  const t = Math.min(1.2, Math.hypot(p.x - from.position.x, p.z - from.position.z) / 40);
  return [p.x + u.x * t, p.y, p.z + u.z * t];
}

const distance = (a: EntityRef, b: EntityRef): number => Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z);

/** A route runs along centrelines; drivers keep to the right of them. */
export function onTheRight(points: readonly Vec3[], metres = 1.6): Vec3[] {
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
    return [p[0] - (dz / l) * metres, p[1], p[2] + (dx / l) * metres];
  });
}

/** Sixty metres of the lane beside a car, from a little ahead of it. */
export function laneAhead(net: Net, edge: number, x: number, z: number, yaw: number): Vec3[] {
  const at = { x: 0, y: 0, z: 0, tx: 0, tz: 0, slope: 0 };
  let best = -1, turn = Infinity;
  for (const id of [edge * 2, edge * 2 + 1]) {
    if (!(id & 1 ? net.roads.edge(edge).lanesBackward : net.roads.edge(edge).lanesForward)) continue;
    const arc = net.arc(id);
    net.at(arc, arc.length / 2, 0, at);
    const off = Math.abs(angleDelta(yaw, Math.atan2(-at.tx, -at.tz)));
    if (off < turn) [best, turn] = [id, off];
  }
  let arc = net.arc(best), near = 0, least = Infinity;
  for (let s = 0; s <= arc.length; s += 2) {
    net.at(arc, s, 0, at);
    const d = (at.x - x) ** 2 + (at.z - z) ** 2;
    if (d < least) [near, least] = [s, d];
  }
  const out: Vec3[] = [];
  for (let d = 3, s = near + 3; d < 70; d += 4, s += 4) {
    if (s > arc.length) {
      const next = net.next(arc)[0];
      if (next === undefined) break;
      s -= arc.length;
      arc = net.arc(next);
    }
    net.at(arc, s, net.laneAt(arc, arc.lanes - 1), at);
    out.push([at.x, at.y, at.z]);
  }
  return out.length > 1 ? out : [[x, 0, z], [at.x, at.y, at.z]];
}
