import type { EntityRef, EntityService, GameContext, Rng, Vehicle, VehicleManifest, VehicleService } from '@contracts';
import '@contracts/ext/vehicles.ts';
import '@contracts/ext/traffic.ts';
import { angleDelta } from '@core';
import { arcId, point, type Net } from '../net/net.ts';
import { nose, temperOf, type Agent, type Body, type Temper } from '../sim/agent.ts';
import type { TrafficSim } from '../sim/traffic-sim.ts';
import { Lookout } from './lookout.ts';
import { Motorists } from './motorist.ts';
import { pickVehicle, weightOf, type Ground } from './mix.ts';
import type { Place, Scene, Spawner } from './spawner.ts';
import type { StreetMarks } from './street-marks.ts';

/** One driver of the simulation and the vehicle that shows it. */
export interface Ride {
  readonly agent: Agent;
  readonly manifest: VehicleManifest;
  /** Missing while its model is being built. */
  vehicle: Vehicle | null;
  /** Somebody asked for it through `drivers`: never recycled, never taken away. */
  hired: boolean;
  /** Seconds until the next idea: a stop, a fare, a break in the second row. */
  idea: number;
  /** Bus stop served last. */
  served: number;
}

/** Vehicles that may be under construction at once. */
const BUILDING = 4;
/** Seconds between two arrivals. */
const PAUSE = 0.12;
const TAXI_WAITS = 15;
const at = point(), seat: [number, number, number] = [0, 0, 0], drive: [number, number, number] = [0, 0, 0];

export const bodyOf = ({ dimensions: { length, width }, kind }: VehicleManifest): Body => ({ length, width, wheelbase: length * 0.6, slim: kind === 'bike' });

export function temperFor(v: VehicleManifest, rng: Rng): Temper {
  return temperOf(rng, v.kind === 'bike' ? 'courier' : v.class === 'taxi' || v.class === 'minibus' ? 'taxi' : v.dimensions.length > 7 ? 'heavy' : 'car');
}

/** Ambient traffic: brings vehicles in, moves them with their drivers, takes them away. */
export class Fleet {
  readonly rides = new Map<Agent, Ride>();
  readonly people: Motorists;
  readonly lookout: Lookout;
  readonly #byVehicle = new Map<Vehicle, Ride>();
  readonly #ctx: GameContext;
  readonly #vehicles: VehicleService;
  readonly #entities: EntityService;
  readonly #net: Net;
  readonly #sim: TrafficSim;
  readonly #spawner: Spawner;
  readonly #marks: StreetMarks;
  readonly #rng: Rng;
  #building = 0;
  #pause = 0;
  #survey = 0;
  /** The first filling is done, from now on nobody appears in plain sight. */
  #settled = false;
  #age = 0;

  constructor(ctx: GameContext, net: Net, sim: TrafficSim, spawner: Spawner, marks: StreetMarks) {
    this.#ctx = ctx;
    this.#net = net;
    this.#sim = sim;
    this.#spawner = spawner;
    this.#marks = marks;
    this.#vehicles = ctx.services.get('vehicles');
    this.#entities = ctx.services.get('entities');
    this.#rng = ctx.rng('traffic-fleet');
    this.people = new Motorists(ctx);
    this.lookout = new Lookout(net, this.#entities, marks, (e) => e.kind === 'vehicle' && this.#byVehicle.has(e as Vehicle));
    sim.look = (a, reach) => this.lookout.look(a, reach, this.rides.get(a)?.vehicle ?? null);
  }

  of(vehicle: Vehicle): Ride | null {
    return this.#byVehicle.get(vehicle) ?? null;
  }

  /** The player was put somewhere else: fill the new place at once. */
  resettle(): void {
    this.#settled = false;
    this.#age = 0;
    this.#survey = 0;
  }

  /** Who comes and goes. */
  populate(dt: number, scene: Scene, ground: Ground): void {
    this.#pause -= dt;
    this.#age += dt;
    if ((this.#survey -= dt) <= 0) {
      this.#survey = 0.7;
      this.#spawner.survey(scene);
      if (this.#age > 6) this.#settled = true;
    }
    for (const ride of this.#settled ? this.rides.values() : [...this.rides.values()]) {
      if (ride.hired || (ride.vehicle && ride.vehicle.occupants.size > 1) || !this.#spawner.gone(scene, ride.agent)) continue;
      if (!this.#recycle(ride, scene, ground)) this.dismiss(ride);
      // One per frame; in a new place all of them at once, so that its streets are full at the first look.
      if (this.#settled) break;
    }
    const room = this.#settled ? BUILDING : 14;
    for (let n = 0; n < 3 && this.#pause <= 0 && this.#building < room && this.#sim.agents.size < this.#spawner.wanted; n++) {
      const place = this.#spawner.find(scene, 4.6, !this.#settled), arc = place && this.#net.arc(place.arc), manifest = arc && pickVehicle(this.#vehicles.catalogue.values(), arc, ground, this.#rng);
      if (this.#settled) this.#pause = PAUSE;
      if (place && manifest && !this.#vehicles.broken?.has(manifest.id)) this.#bring(manifest, place);
    }
  }

  /** The same car comes round the corner again somewhere else: no new model, no new figure. */
  #recycle(ride: Ride, scene: Scene, ground: Ground): boolean {
    const v = ride.vehicle;
    if (!v || v.mode !== 'kinematic' || v.health < 1000 || this.#sim.agents.size > this.#spawner.wanted || v.occupants.size > 1) return false;
    const place = this.#spawner.find(scene, v.def.dimensions.length, !this.#settled);
    if (!place || !weightOf(ride.manifest, this.#net.arc(place.arc), ground)) return false;
    this.#forget(ride);
    this.#admit(ride.manifest, place, v);
    return true;
  }

  #admit(manifest: VehicleManifest, place: Place, vehicle: Vehicle | null): Ride {
    const agent = this.#sim.add({ ...place, v: this.#net.arc(place.arc).limit * 0.55, body: bodyOf(manifest), temper: temperFor(manifest, this.#rng), top: 60 });
    return this.#register(agent, manifest, vehicle);
  }

  #register(agent: Agent, manifest: VehicleManifest, vehicle: Vehicle | null): Ride {
    const ride: Ride = { agent, manifest, vehicle, hired: false, idea: this.#rng.range(1, 4), served: -1 };
    this.rides.set(agent, ride);
    if (vehicle) {
      this.#byVehicle.set(vehicle, ride);
      vehicle.controls.steer = vehicle.controls.throttle = vehicle.controls.handbrake = 0;
      vehicle.mode = 'kinematic';
      this.#place(ride);
    }
    return ride;
  }

  #bring(manifest: VehicleManifest, place: Place): void {
    const ride = this.#admit(manifest, place, null), { agent } = ride;
    this.#building++;
    this.#vehicles.spawn(manifest.id, { position: [agent.fx, agent.y, agent.fz], yaw: agent.yaw, mode: 'kinematic', tags: ['traffic', manifest.class] }).then((v) => {
      this.#building--;
      if (this.rides.get(agent) !== ride) return this.#vehicles.despawn(v);
      ride.vehicle = v;
      this.#byVehicle.set(v, ride);
      this.#place(ride);
      // The driver gets a turn of the queue for himself: the vehicle alone fills one.
      const sit = (): void => void (this.rides.get(agent) === ride && ride.vehicle === v && this.people.seat(v)), jobs = this.#ctx.services.tryGet('jobs');
      if (jobs) void jobs.main(sit);
      else sit();
    }, (error: unknown) => {
      this.#building--;
      this.#forget(ride);
      this.#ctx.log('traffic').warn(`no ${manifest.id}:`, error instanceof Error ? error.message : error);
    });
  }

  /** Takes a vehicle that stands somewhere near a road into the simulation. Null when no lane fits. */
  adopt(vehicle: Vehicle, slack = 1): Ride | null {
    const { x, y, z } = vehicle.position, { roads } = this.#net, hit = roads.nearest(x, z, { mode: 'car', y, maxDistance: 12 * slack });
    if (!hit) return null;
    const { edge } = hit, along = hit.lane.direction === 1 ? hit.lane.s : edge.length - hit.lane.s;
    let best: { arc: number; off: number } | null = null;
    for (const sign of [1, -1] as const) {
      if (!(sign === 1 ? edge.lanesForward : edge.lanesBackward)) continue;
      const arc = this.#net.arc(arcId(edge.id, sign));
      this.#net.at(arc, sign === 1 ? along : edge.length - along, 0, at);
      const off = Math.abs(angleDelta(Math.atan2(-at.tx, -at.tz), vehicle.yaw));
      if (!best || off < best.off) best = { arc: arc.id, off };
    }
    if (!best || best.off > 0.35 * slack) return null;
    const arc = this.#net.arc(best.arc), body = bodyOf(vehicle.def), s0 = arc.sign === 1 ? along : edge.length - along, s = s0 + body.wheelbase / 2;
    this.#net.at(arc, s0, 0, at);
    const u = -(x - at.x) * at.tz + (z - at.z) * at.tx;
    // Half in the junction already: it would jump back to the stop line, into whoever stands behind it.
    if (Math.abs(u) > arc.half + 1.5 * slack || s < arc.cutIn * 0.5 || s > arc.length - arc.cutOut) return null;
    let lane = 0;
    for (let k = 1; k < arc.lanes; k++) if (Math.abs(this.#net.laneAt(arc, k) - u) < Math.abs(this.#net.laneAt(arc, lane) - u)) lane = k;
    const agent = this.#sim.add({ arc: arc.id, lane, s, v: Math.max(0, vehicle.speed), body, temper: temperFor(vehicle.def, this.#rng), top: 60, u, yaw: vehicle.yaw });
    return this.#register(agent, vehicle.def, vehicle);
  }

  /** The vehicle leaves the simulation and stays in the world. */
  release(ride: Ride): void {
    this.#forget(ride);
  }

  /** Off the road, vehicle and driver. */
  dismiss(ride: Ride): void {
    this.#forget(ride);
    if (ride.vehicle) this.clear(ride.vehicle);
  }

  clear(vehicle: Vehicle): void {
    this.#vehicles.despawn(vehicle);
    this.people.drop(vehicle);
  }

  #forget(ride: Ride): void {
    this.#sim.remove(ride.agent);
    this.rides.delete(ride.agent);
    if (ride.vehicle) {
      this.#byVehicle.delete(ride.vehicle);
      ride.vehicle.controls.horn = false;
      ride.vehicle.indicators = 'off';
      if (ride.vehicle.setDoor) ride.vehicle.setDoor(null, 0);
    }
  }

  /** After the simulation: cars to their places, lamps, horns, ideas. */
  show(dt: number, scene: Scene): void {
    for (const ride of this.rides.values()) {
      const { agent: a, vehicle: v } = ride;
      if ((ride.idea -= dt) <= 0) this.#idea(ride);
      if (!v || v.mode !== 'kinematic') continue;
      this.#place(ride);
      v.controls.horn = this.#sim.time >= a.honkAt && this.#sim.time < a.honkUntil;
      v.controls.brake = a.a < -0.7 || a.v < 0.2 ? Math.max(0.1, -a.a / 6) : 0;
      this.people.show(v, Math.hypot(a.fx - scene.x, a.fz - scene.z));
    }
    this.people.update(dt);
  }

  #place(ride: Ride): void {
    const { agent: a, vehicle } = ride;
    seat[0] = (a.fx + a.rx) / 2;
    seat[1] = a.y;
    seat[2] = (a.fz + a.rz) / 2;
    drive[0] = -Math.sin(a.yaw) * a.v;
    drive[1] = 0;
    drive[2] = -Math.cos(a.yaw) * a.v;
    vehicle!.onGround = !a.arc.edge.tunnel && !(a.turn && this.#net.arc(a.turn.to).edge.tunnel);
    vehicle!.place(seat, a.yaw, drive);
  }

  /** About once a second: indicators, bus stops, fares, a quick errand with the hazard lights on. */
  #idea(ride: Ride): void {
    const { agent: a, vehicle: v, manifest } = ride, { arc, halt } = a;
    ride.idea = 0.6 + this.#rng.next() * 0.5;
    if (!v) return;
    v.indicators = halt ? (halt.kind === 'double' || halt.kind === 'taxi' ? 'hazard' : 'right') : this.#blinks(a);
    if (halt?.kind === 'bus' || halt?.kind === 'dolmus') v.setDoor?.(null, halt.reached && halt.seconds > 1.5 ? 1 : 0);
    if (halt || a.turn || a.routed || ride.hired || a.claims.length || a.panic > 0 || arc.edge.bridge || arc.edge.tunnel || arc.rank > 7) return;
    const brake = a.s + nose(a) + 6 + (a.v * a.v) / 3, last = arc.length - arc.cutOut - 7;
    if (manifest.class === 'bus' || manifest.class === 'minibus') {
      for (const m of this.#marks.on(arc.edge.id)) {
        const s = arc.sign === 1 ? m.s : arc.length - m.s;
        if (m.kind !== 'bus' || s < brake || s > Math.min(last, brake + 60) || ride.served === m.x) continue;
        ride.served = m.x;
        a.halt = { arc: arc.id, s, seconds: this.#rng.range(7, 15), kind: 'bus', reached: false };
        return;
      }
      // A dolmuş stops wherever somebody lifts a finger.
      if (manifest.class === 'minibus' && brake < last && this.#rng.chance(0.012)) a.halt = { arc: arc.id, s: brake + 4, seconds: this.#rng.range(3, 7), kind: 'dolmus', reached: false };
      return;
    }
    if (brake + 3 > last) return;
    if (manifest.class === 'taxi') {
      const who = this.#waving(a);
      if (who) {
        a.halt = { arc: arc.id, s: Math.min(last, Math.max(brake, a.s + Math.hypot(who.position.x - a.fx, who.position.z - a.fz) - 1)), seconds: TAXI_WAITS, kind: 'taxi', reached: false };
        this.#ctx.events.emit('traffic:hailed', { vehicle: v, who });
      }
      return;
    }
    if (arc.rank <= 6 && arc.half > 3.4 && !a.body.slim && this.#rng.chance(0.004)) a.halt = { arc: arc.id, s: brake + 5, seconds: this.#rng.range(12, 40), kind: 'double', reached: false };
  }

  #waving(a: Agent): EntityRef | null {
    const ahead = { x: a.fx - Math.sin(a.yaw) * 22, y: a.y, z: a.fz - Math.cos(a.yaw) * 22 };
    return this.#entities.nearest(ahead, 22, (e) => ((e as { character?: { animation: string } }).character ?? (e as { handle?: { animation: string } }).handle)?.animation === 'wave');
  }

  #blinks(a: Agent): 'left' | 'right' | 'off' {
    const turn = a.turn ?? (a.arc.length - a.s < 40 && a.plan.length ? this.#sim.turnOf(a) : null);
    if (turn && Math.abs(turn.angle) > 0.5) return turn.angle > 0 ? 'right' : 'left';
    const off = a.turn ? 0 : this.#net.laneAt(a.arc, a.lane) - a.u;
    return Math.abs(off) > 0.9 && !a.body.slim ? (off > 0 ? 'right' : 'left') : 'off';
  }

  /** Everybody around drives for their life. */
  scare(x: number, z: number, radius: number): void {
    for (const a of this.rides.keys()) {
      if ((a.fx - x) ** 2 + (a.fz - z) ** 2 > radius * radius) continue;
      a.panic = 12 + this.#rng.next() * 8;
      if (a.halt && a.halt.kind !== 'goal') a.halt = null;
    }
  }

  /** Way for a siren: everybody ahead of it goes to the right. */
  clearWay(siren: Vehicle): void {
    const { x, z } = siren.position, fx = -Math.sin(siren.yaw), fz = -Math.cos(siren.yaw);
    for (const [a, ride] of this.rides) {
      const dx = a.fx - x, dz = a.fz - z, ahead = dx * fx + dz * fz;
      if (ride.vehicle === siren || ahead < -4 || ahead > 75 || Math.abs(dx * fz - dz * fx) > 14 || -Math.sin(a.yaw) * fx - Math.cos(a.yaw) * fz < 0.3) continue;
      a.aside = 2;
    }
  }

  dispose(): void {
    for (const ride of [...this.rides.values()]) this.dismiss(ride);
    this.people.dispose();
  }
}

