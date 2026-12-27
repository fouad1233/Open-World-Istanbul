import type { EntityRef, GameContext, LocalText, Vehicle } from '@contracts';
import type { DriverService } from '@contracts/ext/drivers.ts';
import type { Net } from '../net/net.ts';
import { laneAhead } from '../pilot/drivers.ts';
import { Line } from '../pilot/line.ts';
import { WheelPilot } from '../pilot/wheel-pilot.ts';
import type { Fleet } from './fleet.ts';
import type { Scene } from './spawner.ts';
import { SHOUTS } from './words.ts';

/** Seconds of shock, of trying to get back into a lane, of revenge. */
const SHOCK = 2.2, RETURN = 14, REVENGE = 22;
/** Change of speed (m/s) from which a hit is no trifle, and from which nobody drives on. */
const BUMP = 1.2, WRECK = 9;

interface Case {
  vehicle: Vehicle;
  state: 'shock' | 'return' | 'chase' | 'wreck';
  left: number;
  /** m/s the worst hit changed. */
  force: number;
  enemy: EntityRef | null;
  pilot: WheelPilot | null;
  line: Line | null;
  /** How often it has tried to drive on. */
  tries: number;
}

/** What happens after a crash: fright, shouting, driving on, revenge, or a wreck with its hazard lights on. */
export class Aftermath {
  readonly #ctx: GameContext;
  readonly #net: Net;
  readonly #fleet: Fleet;
  readonly #drivers: DriverService;
  readonly #cases = new Map<Vehicle, Case>();
  /** Left behind by the player or by their drivers: taken away when nobody looks. */
  readonly #orphans = new Set<Vehicle>();
  #quiet = 0;
  #sweep = 0;

  constructor(ctx: GameContext, net: Net, fleet: Fleet, drivers: DriverService) {
    this.#ctx = ctx;
    this.#net = net;
    this.#fleet = fleet;
    this.#drivers = drivers;
  }

  get count(): number {
    return this.#cases.size;
  }

  open(vehicle: Vehicle): void {
    vehicle.indicators = 'hazard';
    this.#cases.set(vehicle, { vehicle, state: 'shock', left: SHOCK, force: 0, enemy: null, pilot: null, line: null, tries: 0 });
  }

  /** `vehicle:crash`, once for each side. */
  crash(vehicle: Vehicle, other: EntityRef | null, impulse: number): void {
    for (const [mine, enemy] of [[vehicle, other], [other, vehicle]] as const) {
      const c = mine && this.#cases.get(mine as Vehicle);
      if (!c) continue;
      const force = impulse / c.vehicle.def.physics.mass, player = playerOf(enemy);
      if (player) c.enemy = player;
      if (force > c.force) c.force = force;
      if (c.state === 'return') this.#shock(c);
      if (player && force > BUMP) this.shout('hit', c.vehicle);
    }
  }

  orphan(vehicle: Vehicle): void {
    this.#cases.delete(vehicle);
    this.#orphans.add(vehicle);
  }

  forget(vehicle: Vehicle): void {
    this.#cases.delete(vehicle);
    this.#orphans.delete(vehicle);
  }

  shout(kind: keyof typeof SHOUTS, from: Vehicle): void {
    const player = this.#ctx.services.tryGet('player');
    if (!player || this.#quiet > 0 || Math.hypot(player.position.x - from.position.x, player.position.z - from.position.z) > 22) return;
    this.#quiet = 7;
    const text: LocalText = this.#ctx.rng(`shout/${this.#ctx.time.frame}`).pick(SHOUTS[kind]);
    this.#ctx.events.emit('ui:subtitle', { speaker: this.#ctx.settings.get('language') === 'tr' ? 'Şoför' : 'Driver', text, seconds: 3 });
  }

  #shock(c: Case): void {
    c.state = 'shock';
    c.left = SHOCK * (c.force > BUMP ? 1.6 : 0.7);
    c.vehicle.indicators = 'hazard';
  }

  fixedUpdate(dt: number): void {
    const entities = this.#ctx.services.get('entities');
    for (const c of this.#cases.values()) {
      const { vehicle: v } = c;
      if (v.mode !== 'dynamic') {
        if (c.state === 'wreck' || v.mode === 'kinematic' || c.state === 'chase') continue;
        // Standing still after the crash it fell asleep.
        if (c.state === 'return') v.mode = 'dynamic';
      }
      if (c.state === 'return' && c.line) (c.pilot ??= new WheelPilot(v)).step(dt, c.line, { speed: 7, nerve: 0.2 }, entities);
      else if (c.state === 'shock' || c.state === 'wreck') Object.assign(v.controls, { throttle: 0, brake: 1, steer: 0, handbrake: 0 });
    }
  }

  update(dt: number, scene: Scene): void {
    this.#quiet -= dt;
    for (const c of this.#cases.values()) {
      if ((c.left -= dt) > 0 && c.state !== 'return') continue;
      this.#next(c);
    }
    if ((this.#sweep -= dt) > 0) return;
    this.#sweep = 1;
    const player = this.#ctx.services.tryGet('player');
    for (const v of this.#orphans) {
      const { x, y, z } = v.position, d = Math.hypot(x - scene.x, z - scene.z);
      if (v.tags.has('mission') || v.tags.has('owned') || player?.vehicle === v || d < 60 || (d < 240 && scene.sees(x, y, z))) continue;
      this.#orphans.delete(v);
      this.#fleet.clear(v);
    }
  }

  #next(c: Case): void {
    const { vehicle: v } = c, who = this.#fleet.people.of(v);
    if (c.state === 'wreck') return who && v.alive && v.health > 250 && c.force <= WRECK && c.tries++ < 3 ? this.#home(c) : this.orphan(v);
    if (c.state === 'chase') {
      this.#drivers.driverOf(v)?.release();
      return this.#home(c);
    }
    if (c.state === 'return') {
      // On the lane again: back into the simulation.
      if (!this.#touching(v) && this.#fleet.adopt(v)) {
        v.indicators = 'off';
        this.#cases.delete(v);
      } else if (c.left < 0) this.#give(c);
      return;
    }
    const upset = c.enemy !== null && c.force > BUMP;
    if (!who || v.health < 250 || c.force > WRECK || !v.alive) return this.#give(c);
    if (upset && who.courage > 0.6 && c.enemy) {
      const car = (c.enemy as { vehicle?: Vehicle | null }).vehicle;
      if (car && car !== v) {
        c.state = 'chase';
        c.left = REVENGE;
        this.#ctx.services.tryGet('drivers')?.drive(v, { follow: car, style: 'chase', topSpeed: 27 });
        v.controls.horn = true;
        return;
      }
      // Stands beside the car: this one gets out.
      if (this.#ctx.services.has('npcs')) {
        this.#fleet.people.out(v, c.enemy);
        return this.#give(c);
      }
    }
    this.#home(c);
  }

  /** A led car that starts bumper in bumper would tear itself and the other one apart: first it has to drive clear. */
  #touching(v: Vehicle): boolean {
    const { length } = v.def.dimensions;
    return this.#ctx.services.get('entities').nearest(v.position, length + 4, (e) => {
      if (e.kind !== 'vehicle' || e === v || (e as Vehicle).mode === 'kinematic') return false;
      const dx = e.position.x - v.position.x, dz = e.position.z - v.position.z, s = Math.sin(v.yaw), c = Math.cos(v.yaw), { dimensions } = (e as Vehicle).def;
      return Math.abs(dx * s + dz * c) < (length + dimensions.length) / 2 + 0.4 && Math.abs(dx * c - dz * s) < (v.def.dimensions.width + dimensions.width) / 2 + 0.4;
    }) !== null;
  }

  #home(c: Case): void {
    const { vehicle: v } = c, { x, y, z } = v.position, hit = this.#net.roads.nearest(x, z, { mode: 'car', y, maxDistance: 40 });
    v.controls.horn = false;
    if (!hit || c.state === 'return') return this.#give(c);
    // Only a bump, and it still stands in its lane.
    if (Math.abs(v.speed) < 8 && !this.#touching(v) && this.#fleet.adopt(v)) {
      v.indicators = 'off';
      this.#cases.delete(v);
      return;
    }
    c.state = 'return';
    c.left = RETURN;
    c.force = 0;
    c.line = new Line(laneAhead(this.#net, hit.edge.id, x, z, v.yaw));
    v.indicators = 'left';
  }

  /** It stays where it is, with its hazard lights on. */
  #give(c: Case): void {
    c.state = 'wreck';
    c.left = 5;
    c.vehicle.indicators = 'hazard';
    c.vehicle.controls.horn = false;
  }
}

function playerOf(e: EntityRef | null): EntityRef | null {
  if (!e) return null;
  if (e.kind === 'player') return e;
  const driver = e.kind === 'vehicle' ? (e as Vehicle).driver : null;
  return driver?.kind === 'player' ? driver : null;
}
