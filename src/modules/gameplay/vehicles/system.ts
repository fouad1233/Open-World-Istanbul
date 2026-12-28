import type RAPIER from '@dimforge/rapier3d-compat';
import type {
  DamageInfo, EntityRef, EntityService, GameContext, PhysicsService, Point3, Unsubscribe, Vec3, Vehicle, VehicleController, VehicleDef, VehicleKind,
  VehicleManifest, VehicleMode, VehicleService, VehicleSpawn,
} from '@contracts';
import { hash32 } from '@core';
import type { Standing } from '@kit/vehicle/stand.ts';
import { VehicleActor, type Yard } from './actor.ts';
import { bedUnder } from './bed.ts';
import { createBody, onWheels, settle } from './body.ts';
import type { Catalogue } from './catalogue.ts';
import { Crashes } from './crashes.ts';
import { Crew } from './crew.ts';
import { burn, BURNS, FULL } from './damage.ts';
import { bareModel } from './bare-model.ts';
import { VehicleModels } from './models.ts';
import { aboutToHit } from './takeover.ts';
import { setTurn, upright, type Quat } from './quat.ts';
import type { Stage } from './view/stage.ts';

/** Vehicles heavier than this (kg) and everything on rails push others aside and stay on their line. */
const UNSTOPPABLE = 60_000;
/** Seconds between two explosions, so that a row of cars goes up one after the other. */
const NEXT_BLAST = 0.22;
/** Seconds a wreck stays at least, and metres nobody may be near when it goes. */
const WRECK_STAYS = 90, WRECK_AWAY = 120;

/** Slower than this (m/s) two cars only lean on each other: no reason for a led one to become a real one, unless the player pushes. */
const NUDGE = 2.5;
/** Metres from the wheels down to what counts as the ground they stand on. */
const STANDS = 2;

type Create = (vehicle: Vehicle) => VehicleController;

/** The `vehicles` service: owns every vehicle from `spawn` to `despawn` and runs it in all three modes. */
export class VehicleSystem implements VehicleService, Yard {
  readonly all = new Set<VehicleActor>();
  readonly crew: Crew;
  readonly crashes: Crashes;
  /** Milliseconds of the last frame, smoothed: fixed steps, and the picture. */
  readonly cost = { step: 0, frame: 0 };
  readonly #ctx: GameContext;
  readonly #physics: PhysicsService;
  readonly #entities: EntityService;
  readonly #catalogue: Catalogue;
  readonly models: VehicleModels;
  readonly #controllers = new Map<VehicleKind, Create>();
  readonly #offs: Unsubscribe[];
  /** Real cars whose ground is not there yet: they wait in their place instead of falling through the city. */
  readonly #waiting = new Set<VehicleActor>();
  #stage: Stage | null = null;
  #stepping = false;
  #blastAt = 0;
  #serial = 0;
  #stepMs = 0;

  constructor(ctx: GameContext, catalogue: Catalogue) {
    this.#ctx = ctx;
    this.#catalogue = catalogue;
    this.#physics = ctx.services.get('physics');
    this.#entities = ctx.services.get('entities');
    this.models = new VehicleModels(() => ctx.services.tryGet('jobs'));
    this.crew = new Crew(ctx, this.#physics);
    this.crashes = new Crashes(ctx, this.crew, (v) => this.#stage?.burn(v));
    this.crashes.onDent = (v, dent) => this.#stage?.dent(v, dent);
    this.crew.onBreak = (v, node) => this.#stage?.breakGlass(v, node);
    const mine = (e: EntityRef | null): VehicleActor | null => (e instanceof VehicleActor ? e : null);
    this.#offs = [
      this.#physics.onContact((c) => this.crashes.contact(c, mine)),
      ctx.events.on('entity:died', ({ entity }) => this.crew.drop(entity)),
    ];
  }

  /** Everything that is drawn. Without it (tests) the vehicles still drive. */
  set stage(stage: Stage | null) {
    this.#stage = stage;
  }

  get catalogue(): ReadonlyMap<string, VehicleManifest> {
    return this.#catalogue.entries;
  }
  get broken(): ReadonlyMap<string, string> {
    return this.#catalogue.broken;
  }

  /* ---------------------------------------------------------------- coming and going */

  load(id: string): Promise<VehicleDef> {
    return this.#catalogue.load(id);
  }

  async spawn(id: string, at: VehicleSpawn): Promise<VehicleActor> {
    const { services } = this.#ctx, reason = this.#catalogue.broken.get(id);
    if (reason) throw new Error(`vehicle "${id}" is out of order: ${reason}`);
    const def = await this.#catalogue.load(id);
    let model;
    try {
      model = await this.models.get(def, 0, at.livery, at.mode === 'dynamic' ? 2 : 1);
    } catch (error) {
      this.#catalogue.reject(id, `build() failed: ${error instanceof Error ? error.message : String(error)}`);
      throw error;
    }
    const create = (): VehicleActor => {
      const { data } = model, models = services.tryGet('models'), seed = at.seed ?? hash32(`${id}/${this.#serial++}`);
      const instance = models ? models.instantiate(VehicleModels.key(id, 0, at.livery), data) : bareModel(data);
      const v = new VehicleActor(def, instance, data.nodes.map((n) => n.name), this, {
        color: at.color ?? def.colors[seed % Math.max(1, def.colors.length)] ?? '#9aa0a6', seed, ...(at.livery ? { livery: at.livery } : {}), ...(at.tags ? { tags: at.tags } : {}),
      });
      v.rooms = model.rooms;
      return this.#admit(v, at);
    };
    const jobs = services.tryGet('jobs');
    if (!jobs) return create();
    const done = await services.tryGet('models')?.prepare?.(VehicleModels.key(id, 0, at.livery), model.data, { priority: at.mode === 'dynamic' ? 2 : 0 });
    try {
      return await jobs.main(create, { priority: at.mode === 'dynamic' ? 2 : 0 });
    } finally {
      done?.();
    }
  }

  #admit(v: VehicleActor, at: VehicleSpawn): VehicleActor {
    const mode = at.mode ?? 'dynamic', p: Point3 = { x: at.position[0], y: at.position[1], z: at.position[2] }, turn = { x: 0, y: 0, z: 0, w: 1 };
    const stands = settle(this.#physics, v.def, p, at.yaw, turn);
    if (!stands) this.#lay(v, p, at.yaw, turn);
    v.modeIs(mode);
    v.engineOn = mode === 'kinematic';
    v.body = createBody(this.#physics, v.def, v, p, turn, mode);
    v.motion.jump(v.body);
    v.paint(...v.colors);
    this.#entities.add(v);
    this.all.add(v);
    this.#stage?.add(v);
    this.#control(v);
    if (mode === 'dynamic' && !stands) this.#wait(v);
    this.#ctx.events.emit('vehicle:spawned', { vehicle: v });
    return v;
  }

  despawn(vehicle: Vehicle): void {
    const v = vehicle as VehicleActor;
    if (!this.all.delete(v)) return;
    this.#waiting.delete(v);
    this.crew.clear(v);
    v.removed = true;
    this.#ctx.events.emit('vehicle:despawned', { vehicle: v });
    v.controller?.dispose();
    v.controller = null;
    this.#stage?.remove(v);
    this.crashes.forget(v);
    this.#entities.remove(v);
    this.#physics.removeBody(v.body);
    v.model.dispose();
    this.models.trim(this.all);
  }

  nearest(x: number, z: number, radius: number, filter?: (v: Vehicle) => boolean): Vehicle | null {
    let best: Vehicle | null = null, least = radius * radius;
    for (const v of this.all) {
      const d = (v.position.x - x) ** 2 + (v.position.z - z) ** 2;
      if (d < least && (!filter || filter(v))) [best, least] = [v, d];
    }
    return best;
  }

  /* ---------------------------------------------------------------- modes */

  registerController(kind: VehicleKind, create: Create): void {
    this.#controllers.set(kind, create);
    for (const v of this.all) if (v.def.kind === kind) this.#control(v);
  }

  /** Only vehicles with physics need a controller; it stays when they are parked again. */
  #control(v: VehicleActor): void {
    if (v.controller || v.mode !== 'dynamic' || v.wreck >= 0) return;
    const create = this.#controllers.get(v.def.kind);
    if (!create) return;
    try {
      v.controller = create(v);
    } catch (error) {
      this.#ctx.log('vehicles').error(`no controller for ${v.def.id}:`, error);
    }
  }

  setMode(v: VehicleActor, mode: VehicleMode): void {
    const previous = v.mode, { body } = v, { RigidBodyType } = this.#physics.rapier;
    if (mode === previous || v.removed) return;
    const u = v.velocity, moving = previous === 'kinematic';
    v.modeIs(mode);
    if (mode === 'kinematic') {
      body.setBodyType(RigidBodyType.KinematicPositionBased, true);
      // Whoever leads it along has started it.
      v.engineOn = v.wreck < 0 && !v.flood?.drowned;
    } else {
      if (moving) {
        // Take up the exact place and speed of the picture: no jump, no jolt.
        const { at, turn } = v.motion.shown;
        body.setBodyType(RigidBodyType.Dynamic, true);
        body.setTranslation(at as RAPIER.Vector, true);
        body.setRotation(turn, true);
        body.setLinvel(mode === 'parked' ? ZERO : (u as RAPIER.Vector), true);
        body.setAngvel(ZERO, true);
        v.motion.jump(body);
        if (mode === 'dynamic') Object.assign(v.motion.velocity, u);
      }
      if (mode === 'parked') {
        body.setLinvel(ZERO, false);
        body.setAngvel(ZERO, false);
        body.sleep();
        v.motion.jump(body);
      } else body.wakeUp();
    }
    if (mode === 'dynamic') {
      const known = v.controller !== null;
      this.#control(v);
      if (known) v.controller?.reset?.();
      if (moving) this.#wait(v);
    }
    this.#ctx.events.emit('vehicle:mode', { vehicle: v, mode, previous });
  }

  place(v: VehicleActor, position: Vec3, yaw: number, velocity?: Vec3): void {
    if (v.removed) return;
    const { time } = this.#ctx;
    if (v.mode === 'kinematic') {
      v.motion.lead(v.body, position, yaw, velocity, this.#stepping ? time.fixedDt : Math.max(time.dt, 1e-3), this.#stepping, this.#bed(v, position[0], position[1], position[2], yaw));
      if (!this.#stepping) this.#stage?.carry(v);
      return;
    }
    const p: Point3 = { x: position[0], y: position[1], z: position[2] }, turn = { x: 0, y: 0, z: 0, w: 1 }, { body } = v;
    if (!settle(this.#physics, v.def, p, yaw, turn, body)) this.#lay(v, p, yaw, turn);
    body.setTranslation(p as RAPIER.Vector, true);
    body.setRotation(turn, true);
    body.setLinvel(velocity ? { x: velocity[0], y: velocity[1], z: velocity[2] } : ZERO, true);
    body.setAngvel(ZERO, true);
    v.motion.jump(body);
    if (v.mode === 'parked') body.sleep();
    else v.controller?.reset?.();
  }

  /** Is there ground for the wheels in physics? `strict` = right below them; otherwise also deeper, if the map agrees that nothing is missing above it. */
  #grounded(v: VehicleActor, strict: boolean): boolean {
    const { x, y, z } = v.position, hit = this.#physics.raycast({ x, y: y + 1.2, z }, DOWN, strict ? 1.2 + STANDS : 400, { layers: ['terrain', 'static', 'tunnel'], ignore: v.body });
    if (!hit) return false;
    const world = this.#ctx.services.tryGet('world');
    return y - hit.point[1] < STANDS || !world || Math.abs(world.surfaceHeight(x, z, y + 1.2) - hit.point[1]) < 1;
  }

  #wait(v: VehicleActor): void {
    if (!onWheels(v.def) || v.wreck >= 0 || this.#grounded(v, false)) return;
    this.#waiting.add(v);
    v.body.setGravityScale(0, true);
  }

  /** Still no ground: true. Once it is there the car stands on it. */
  #waits(v: VehicleActor): boolean {
    if (!this.#waiting.has(v)) return false;
    const { body } = v, ready = this.#grounded(v, false);
    body.setLinvel(ZERO, true);
    body.setAngvel(ZERO, true);
    if (!ready) return true;
    this.#waiting.delete(v);
    body.setGravityScale(1, true);
    if (this.#grounded(v, true)) this.place(v, [v.position.x, v.position.y, v.position.z], v.yaw);
    return false;
  }

  /** How the wheels stand on what is drawn under them; null = the driver knows better. */
  #bed(v: VehicleActor, x: number, y: number, z: number, yaw: number): Standing | null {
    const world = this.#ctx.services.tryGet('world');
    return world && v.onGround && v.flood ? bedUnder(world, v.motion.track, x, y, z, yaw) : null;
  }

  /** Where physics has no ground yet, the map has. */
  #lay(v: VehicleActor, at: Point3, yaw: number, turn: Quat): void {
    const bed = this.#bed(v, at.x, at.y, at.z, yaw);
    if (!bed) return;
    at.y = bed.y;
    setTurn(turn, yaw, bed.pitch, bed.roll);
  }

  /* ---------------------------------------------------------------- people */

  enter(who: EntityRef, vehicle: Vehicle, seat: string): boolean {
    const v = vehicle as VehicleActor;
    if (!this.all.has(v) || !this.crew.enter(who, v, seat)) return false;
    if (v.driver === who && who.kind === 'player' && v.mode !== 'dynamic') v.mode = 'dynamic';
    return true;
  }

  leave(who: EntityRef): Vec3 | null {
    return this.crew.leave(who, who.kind !== 'player');
  }

  vehicleOf(who: EntityRef): Vehicle | null {
    return this.crew.vehicleOf(who);
  }

  doorOf(vehicle: Vehicle, seat: string): { position: Vec3; yaw: number } | null {
    return (vehicle as VehicleActor).doorAt(seat);
  }

  freeSeat(vehicle: Vehicle, from: Vec3, role?: 'driver' | 'passenger'): string | null {
    return this.crew.freeSeat(vehicle, from, role);
  }

  /* ---------------------------------------------------------------- damage */

  hurt(v: VehicleActor, info: DamageInfo): void {
    this.crashes.hurt(v, info);
  }

  explode(v: VehicleActor): void {
    if (v.wreck >= 0 || v.removed) return;
    this.crashes.blow(v);
    // What is left rolls no more: it lies on its belly.
    v.controller?.dispose();
    v.controller = null;
  }

  repair(v: VehicleActor): void {
    if (v.removed) return;
    v.health = FULL;
    v.fire = v.wreck = -1;
    v.doors.mend();
    if (v.flood) Object.assign(v.flood, { filled: 0, drowned: false });
    if (v.driver) v.engineOn = true;
    this.#stage?.mend(v);
    this.#control(v);
    // On its wheels again. The origin is under the floor: of a car on its roof it is up in the air.
    const up = upright(v.turn);
    if (up < 0.5) this.place(v, [v.position.x, v.position.y + Math.min(0, up) * v.def.dimensions.height + 0.3, v.position.z], v.yaw);
    v.controller?.reset?.();
  }

  /* ---------------------------------------------------------------- every step */

  fixedUpdate(dt: number): void {
    const t = performance.now(), { services } = this.#ctx;
    this.#stepping = true;
    this.crashes.step();
    for (const v of this.all) {
      if (v.mode === 'kinematic') continue;
      if (v.mode === 'parked') {
        // Something pushed it: from here on it needs its springs.
        if (v.body.isSleeping() || this.#brushed(v)) continue;
        v.mode = 'dynamic';
      }
      if (this.#waiting.size && this.#waits(v)) continue;
      this.#lookAhead(v);
      v.controller?.fixedUpdate(dt);
      if (!v.flood || v.position.y > 3) continue;
      if (!this.#atSea(v)) v.flood.dry(dt);
      else if (v.flood.step(v.body, services.tryGet('water'), dt)) this.#drown(v);
    }
    this.#stepMs += performance.now() - t;
  }

  /** The sea ends at the shore, but its level does not: roads on low ground and tunnels below the Bosphorus stay dry. */
  #atSea(v: VehicleActor): boolean {
    const { services } = this.#ctx, { x, y, z } = v.position, world = services.tryGet('world');
    if (services.get('physics').isUnderground?.(v.body)) return false;
    return world ? world.isWater(x, z) : y < -0.1;
  }

  postFixedUpdate(dt: number): void {
    const t = performance.now();
    for (const v of this.all) {
      if (v.mode !== 'dynamic') continue;
      v.motion.capture(v.body);
      if (!v.driver && !v.submerged && v.body.isSleeping() && (onWheels(v.def) || v.rests(dt))) v.mode = 'parked';
    }
    this.#stepMs += performance.now() - t;
  }

  /** A led car squeezed past in a narrow street and touched it: a parked one stays where it is, or whole rows would roll downhill. True = it sleeps again. */
  #brushed(v: VehicleActor): boolean {
    let led = false;
    for (const e of this.#entities.near(v.position, v.radius + 7, ONLY_VEHICLES)) {
      const o = e as VehicleActor;
      if (o === v || o.mode === 'parked' || !aboutToHit(v, o)) continue;
      if (o.mode === 'dynamic') return false;
      led = true;
    }
    if (!led) return false;
    const { at, turn } = v.motion.shown;
    v.body.setTranslation(at as RAPIER.Vector, false);
    v.body.setRotation(turn, false);
    v.body.setLinvel(ZERO, false);
    v.body.setAngvel(ZERO, false);
    v.body.sleep();
    return true;
  }

  /** Cars led along a line weigh nothing or everything. Just before somebody hits one, it becomes a real car. */
  #lookAhead(v: VehicleActor): void {
    const u = v.velocity, speed2 = u.x * u.x + u.z * u.z;
    if (speed2 < 1) return;
    for (const e of this.#entities.near(v.position, v.radius + 7 + Math.sqrt(speed2) * 0.05, ONLY_VEHICLES)) {
      const o = e as VehicleActor;
      if (o === v || o.mode !== 'kinematic' || o.def.kind === 'rail' || o.def.physics.mass > UNSTOPPABLE || !aboutToHit(v, o)) continue;
      if (v.driver?.kind !== 'player' && Math.hypot(u.x - o.velocity.x, u.z - o.velocity.z) < NUDGE) continue;
      // Over a hole in the world it stays on its line.
      if (onWheels(o.def) && !this.#grounded(o, true)) continue;
      WAKE.push(o);
    }
    for (const o of WAKE) o.mode = 'dynamic';
    WAKE.length = 0;
  }

  #drown(v: VehicleActor): void {
    v.engineOn = false;
    v.siren = false;
    this.#ctx.events.emit('vehicle:sinking', { vehicle: v });
  }

  /* ---------------------------------------------------------------- every frame */

  update(dt: number): void {
    const t = performance.now(), { time, services } = this.#ctx;
    this.#stepping = false;
    const env = services.tryGet('environment'), dark = env !== undefined && (env.night > 0.3 || env.weather === 'fog' || env.weather === 'storm');
    for (const v of this.all) {
      if (v.mode !== 'parked' && v.motion.show(time.alpha)) this.#stage?.carry(v);
      if (v.mode === 'dynamic') v.controller?.update?.(dt);
      v.switchLights(dark);
      if (v.alarmFor > 0 && (v.alarmFor -= dt) <= 0) this.#ctx.events.emit('vehicle:alarm', { vehicle: v, active: false });
      this.#smoulder(v, dt);
      const u = v.velocity;
      if (v.mode !== 'parked' && u.x * u.x + u.z * u.z > 6) this.crashes.sweep(v, this.#entities.near(v.position, v.radius + 1, PEOPLE));
    }
    this.cost.step += (this.#stepMs - this.cost.step) * 0.05;
    this.#stepMs = 0;
    this.cost.frame += (performance.now() - t - this.cost.frame) * 0.05;
  }

  /** Fire, explosion, and the end of wrecks. */
  #smoulder(v: VehicleActor, dt: number): void {
    if (v.wreck >= 0) {
      v.wreck += dt;
      if (v.wreck > WRECK_STAYS || v.flood?.gone) this.#clear(v);
      return;
    }
    if (v.flood?.gone) return this.#clear(v);
    if (v.health > BURNS) {
      v.fire = -1;
      return;
    }
    if (v.submerged > 0.4) v.health = Math.max(v.health, 1);
    else if (v.health > 0) {
      v.fire = Math.max(0, v.fire) + dt;
      v.health = burn(v.health, dt);
    }
    if (v.health > 0 || this.#ctx.time.elapsed < this.#blastAt) return;
    this.#blastAt = this.#ctx.time.elapsed + NEXT_BLAST;
    this.explode(v);
  }

  #clear(v: VehicleActor): void {
    const p = this.#ctx.services.tryGet('player')?.position;
    if (v.tags.has('mission') || (p && (p.x - v.position.x) ** 2 + (p.z - v.position.z) ** 2 < WRECK_AWAY ** 2)) return;
    GONE.push(v);
  }

  lateUpdate(dt: number): void {
    const t = performance.now();
    while (GONE.length) this.despawn(GONE.pop()!);
    this.crew.update();
    this.#stage?.update(dt, this.all);
    this.cost.frame += (performance.now() - t) * 0.05;
  }

  dispose(): void {
    for (const off of this.#offs) off();
    for (const v of [...this.all]) this.despawn(v);
    this.#stage?.dispose();
  }
}

const ZERO = { x: 0, y: 0, z: 0 }, DOWN = { x: 0, y: -1, z: 0 };
const ONLY_VEHICLES = ['vehicle'] as const, PEOPLE = ['npc', 'animal'] as const;
const WAKE: VehicleActor[] = [];
const GONE: VehicleActor[] = [];
