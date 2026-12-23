import type RAPIER from '@dimforge/rapier3d-compat';
import type {
  AnimationId, CharacterHandle, DamageInfo, EntityRef, GameContext, InputService, PhysicsService, PlayerMode, PlayerService, Point3, Unsubscribe, Vec3, Vehicle, WorldService,
} from '@contracts';
import { angleDelta, dampAngle } from '@core';
import { diveDamage, fallDamage, HUNGRY, STARVING, Vitals } from './vitals.ts';
import { Boarding, distanceTo, exitPath, type Boarder, type Place } from './boarding.ts';
import { Driving } from './driving.ts';
import { nearestHospital, openPlace } from './hospitals.ts';
import { Intent } from './intent.ts';
import { Presence } from './look/presence.ts';
import { Glider, OPEN_ABOVE } from './body/glider.ts';
import { Climb, findLedge } from './body/ledge.ts';
import { FLOAT, Swimmer, SWIM_FROM, SWIM_TO } from './body/swimmer.ts';
import { BODY, STEP_UP, Walker } from './body/walker.ts';
import type { Motion } from './gait.ts';

const STROLL = 1.6, RUN = 4.1, SPRINT = 7, TIRED = 5.4, CROUCH = 1.4, AIMING = 2.4;
/** Walls up to this height are climbed from the ground; in a jump the hands reach a little less. */
const CLIMB_FROM_GROUND = 1.55, CLIMB_IN_AIR = 1.35, CLIMB_FROM_WATER = FLOAT + 2.2;
const BOARD_WITHIN = 3.4;
/** Faster than this nobody opens the door, one jumps. */
const BAIL_SPEED = 6;
const EXIT_SECONDS = 0.62, LYING = 1.1, GETTING_UP = 0.85, DEAD_FOR = 5.5;
const PERSON_MASS = 80;

interface Activity { id: string; animation: AnimationId; end(): void }
interface Exit { path: (t: number) => Place; time: number; to: Vec3 }

export class Player implements PlayerService, Boarder {
  readonly kind = 'player';
  id = 0;
  readonly radius = BODY.radius;
  readonly tags: ReadonlySet<string> = new Set(['player']);
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  readonly vitals = new Vitals();
  readonly body: RAPIER.RigidBody;
  readonly character: CharacterHandle;
  invincible = false;
  yaw = 0;
  vehicle: Vehicle | null = null;
  /** The world around the player is not there yet. */
  waiting = true;
  /** Where the canopy hangs, for the picture. */
  glider: Glider | null = null;

  readonly #ctx: GameContext;
  readonly #physics: PhysicsService;
  readonly #input: InputService;
  readonly #walker: Walker;
  readonly #presence: Presence;
  readonly #swimmer: Swimmer;
  readonly #intent: Intent;
  readonly #locks = new Set<object>();
  readonly #wish = { x: 0, z: 0, speed: 0 };
  readonly #swim = { x: 0, y: 0, z: 0, fast: false };
  readonly #motion: Motion = { grounded: true, sliding: false, crouched: false, swimming: false, gliding: false, forward: 0, speed: 0, climb: 0, airTime: 0 };
  readonly #place: Place = { x: 0, y: 0, z: 0, yaw: 0 };
  #mode: PlayerMode = 'foot';
  #climb: Climb | null = null;
  #boarding: Boarding | null = null;
  #exit: Exit | null = null;
  #driving: Driving | null = null;
  #activity: Activity | null = null;
  #faceCamera = false;
  /** Seconds on the ground after a knock, and until standing. */
  #down = 0;
  #landing = 0;
  #deadFor = 0;
  #hintedParachute = false;
  #hungerTold = 0;
  #teleports = 0;

  constructor(ctx: GameContext, physics: PhysicsService, input: InputService, character: CharacterHandle) {
    this.#ctx = ctx;
    this.#physics = physics;
    this.#input = input;
    this.character = character;
    const { rapier } = physics;
    this.body = physics.createBody(rapier.RigidBodyDesc.kinematicPositionBased(), [
      { shape: 'cylinder', center: [0, BODY.height / 2 + 0.03, 0], radius: BODY.radius - 0.02, halfHeight: BODY.height / 2 - 0.03 },
    ], { layer: 'character', owner: this });
    this.#walker = new Walker(physics, this.body);
    this.#walker.probe.accept = (c) => {
      const owner = physics.ownerOf(c);
      // People make room, see `#giveWay`; after a hit by a car the car itself must not hold the body.
      return !owner || (owner.kind !== 'npc' && owner.kind !== 'animal' && !(this.#walker.loose && owner.kind === 'vehicle'));
    };
    this.#presence = new Presence(ctx, physics, this.#walker);
    this.#swimmer = new Swimmer(this.#walker);
    this.#intent = new Intent(ctx, input);
  }

  /* ---------------------------------------------------------------- state for others */

  get position(): Readonly<Point3> {
    return this.#presence.position;
  }

  get place(): Place {
    const { x, y, z } = this.#walker.position;
    return Object.assign(this.#place, { x, y, z, yaw: this.yaw });
  }

  get mode(): PlayerMode {
    return this.#mode;
  }

  get alive(): boolean {
    return this.#mode !== 'dead';
  }

  get grounded(): boolean {
    return this.#mode === 'foot' && this.#walker.grounded;
  }

  get crouching(): boolean {
    return this.#walker.crouched;
  }

  get carrier(): EntityRef | null {
    return this.#mode === 'vehicle' ? null : this.#presence.carrier;
  }

  get health(): number { return this.vitals.health; }
  set health(v: number) { this.vitals.health = Math.min(v, this.vitals.maxHealth); }
  get maxHealth(): number { return this.vitals.maxHealth; }
  set maxHealth(v: number) { this.vitals.maxHealth = v; }
  get armor(): number { return this.vitals.armor; }
  set armor(v: number) { this.vitals.armor = Math.max(0, v); }
  get stamina(): number { return this.vitals.stamina; }
  set stamina(v: number) { this.vitals.stamina = v; }
  get hunger(): number { return this.vitals.hunger; }
  set hunger(v: number) { this.vitals.hunger = Math.min(1, Math.max(0, v)); }

  get #world(): WorldService | undefined {
    return this.#ctx.services.tryGet('world');
  }

  get #locked(): boolean {
    return this.#locks.size > 0 || !this.alive;
  }

  lock(_reason: string): Unsubscribe {
    const token = {};
    this.#locks.add(token);
    return () => void this.#locks.delete(token);
  }

  faceCamera(on: boolean): void {
    this.#faceCamera = on;
  }

  #setMode(mode: PlayerMode): void {
    if (mode === this.#mode) return;
    const previous = this.#mode;
    this.#mode = mode;
    this.#ctx.events.emit('player:mode', { mode, previous });
  }

  /* ---------------------------------------------------------------- time */

  fixedUpdate(dt: number): void {
    this.#intent.read(dt, this.#locked, this.yaw);
    if (this.waiting) return;
    this.#presence.keep();
    const wasGrounded = this.#walker.grounded;
    switch (this.#mode) {
      case 'foot': this.#onFoot(dt); break;
      case 'swim': this.#swimming(dt); break;
      case 'parachute': this.#gliding(dt); break;
      case 'vehicle': this.#seated(dt); break;
      case 'activity': this.#walker.remember(); break;
      case 'dead': this.#dying(dt); break;
    }
    this.#wasGrounded = wasGrounded;
    if (this.#mode !== 'vehicle') this.body.setNextKinematicTranslation(this.#walker.position);
    this.#live(dt);
  }

  #wasGrounded = false;

  postFixedUpdate(dt: number): void {
    if (this.waiting || this.#mode === 'vehicle') return;
    const w = this.#walker;
    w.follow(dt);
    this.yaw += w.carriedYaw;
    this.#presence.settle(this.#wasGrounded && this.#mode === 'foot');
    this.velocity.x = w.velocity.x + w.carried.x;
    this.velocity.y = w.velocity.y + w.carried.y;
    this.velocity.z = w.velocity.z + w.carried.z;
  }

  update(dt: number): void {
    this.#intent.read(dt, this.#locked, this.yaw);
    const { character: c } = this;
    if (this.vehicle && !this.#exit) {
      Object.assign(this.#presence.position, this.vehicle.position);
      Object.assign(this.velocity, this.vehicle.velocity);
      this.yaw = this.vehicle.yaw;
      return;
    }
    if (!this.waiting) this.#presence.move(this.#ctx.time.alpha, dt);
    this.#turn(dt);
    Object.assign(c.position, this.#presence.position);
    c.yaw = this.yaw;
    this.#animate(dt);
  }

  /** The body looks where it goes, or where the camera looks. */
  #turn(dt: number): void {
    const { x, z, right, forward } = this.#intent, walks = Math.hypot(right, forward) > 0.05, camera = this.#ctx.services.tryGet('camera');
    if (this.glider) this.yaw = this.glider.yaw;
    if (this.#climb || this.#exit || this.#down > 0 || this.#mode === 'activity' || this.#mode === 'dead' || this.glider || this.waiting) return;
    if (this.#boarding) {
      const { x: bx, z: bz, speed } = this.#boarding.wish;
      if (speed) this.yaw = dampAngle(this.yaw, Math.atan2(-bx, -bz), 11, dt);
    } else if (this.#faceCamera && camera) this.yaw = dampAngle(this.yaw, camera.yaw, 22, dt);
    else if (walks) this.yaw = dampAngle(this.yaw, Math.atan2(-x, -z), this.#walker.grounded ? 14 : 5, dt);
  }

  #animate(dt: number): void {
    const { character: c } = this, w = this.#walker, m = this.#motion, p = this.#presence;
    if (this.#activity || this.#exit || this.waiting) return;
    if (this.#climb) return p.play(c, 'climb', 1 / this.#climb.seconds, true);
    if (this.#mode === 'dead') return p.play(c, 'die', 1, true);
    if (w.loose || this.#down > GETTING_UP) return p.play(c, 'knockdown', 1, true);
    if (this.#down > 0) return p.play(c, 'get-up', 1, true);
    if (this.#boarding && this.#boarding.phase !== 'walk') return;
    if (this.#landing > 0) {
      this.#landing -= dt;
      if (w.speed < 1.5) return p.play(c, 'land', 1, true);
    }
    m.grounded = w.grounded;
    m.sliding = w.sliding;
    m.crouched = w.crouched;
    m.swimming = this.#mode === 'swim';
    m.gliding = this.#mode === 'parachute';
    m.speed = w.speed;
    m.forward = -w.velocity.x * Math.sin(this.yaw) - w.velocity.z * Math.cos(this.yaw);
    m.climb = w.velocity.y;
    m.airTime = w.airTime;
    p.animate(c, m, dt, this.#world);
  }

  #live(dt: number): void {
    if (!this.alive) return;
    const { vitals: v } = this, moving = Math.hypot(this.#intent.right, this.#intent.forward) > 0.1;
    const effort = this.#sprints && (this.#mode === 'swim' || this.#walker.grounded) ? 'sprint' : moving && !this.vehicle ? 'walk' : 'rest';
    const lost = v.tick(dt, effort, this.#mode === 'swim' && this.#swimmer.under);
    if (lost) this.damage({ amount: lost, type: 'drown' });
    const level = v.hunger >= STARVING ? 2 : v.hunger >= HUNGRY ? 1 : 0;
    if (level > this.#hungerTold) {
      this.#ctx.events.emit('ui:toast', { icon: 'food', text: level === 1
        ? { tr: 'Karnın acıktı, bir şeyler atıştır.', en: 'You are getting hungry. Grab a bite.' }
        : { tr: 'Açlıktan bitkinsin: çabuk yoruluyorsun.', en: 'You are starving: you tire quickly.' } });
    }
    this.#hungerTold = level;
  }

  /* ---------------------------------------------------------------- on foot */

  get #sprints(): boolean {
    const i = this.#intent;
    return i.sprint && !this.vitals.exhausted && Math.hypot(i.right, i.forward) > 0.5 && !this.#faceCamera && !this.#walker.crouched;
  }

  #onFoot(dt: number): void {
    const w = this.#walker, i = this.#intent, wish = this.#wish;
    if (this.#exit) return this.#climbOut(dt);
    if (this.#climb) {
      if (this.#climb.step(dt)) this.#climb = null;
      return;
    }
    if (this.#boarding && this.#board(dt)) return;
    if (!this.#groundLoaded()) return;
    if (this.#down > 0) {
      this.#down -= dt;
      wish.x = wish.z = 0;
    } else if (w.loose) {
      wish.x = wish.z = 0;
      if (w.grounded && w.speed < 0.6) this.#down = LYING + GETTING_UP;
      if (this.#down > 0) w.loose = false;
    } else if (this.#boarding) Object.assign(wish, this.#boarding.wish);
    else {
      this.#walkWish();
      this.#jumps();
      if (this.#climb) return;
      if (i.takeBoard()) this.#boardNearest();
    }
    this.#giveWay();
    w.step(dt, wish);
    if (w.landed) this.#touchDown(w.landed);
    if (this.#mode !== 'foot') return;
    const depth = this.#depth();
    if (depth > SWIM_FROM && !w.carrier) this.#enterWater(w.landed || -w.velocity.y);
    else if (!w.grounded && w.airTime > 1.1) this.#offerParachute();
    this.#rescue();
  }

  #walkWish(): void {
    const w = this.#walker, i = this.#intent, wish = this.#wish, push = Math.hypot(i.right, i.forward), sprint = this.#sprints;
    if (i.sprint && push > 0.5) i.crouch = false;
    if (!w.crouch(i.crouch && w.grounded)) i.crouch = true;
    wish.x = push ? i.x / push : 0;
    wish.z = push ? i.z / push : 0;
    // The first half of the stick is a stroll, the rest goes over into a run.
    const run = push < 0.5 ? push * 2 * STROLL : STROLL + (push - 0.5) * 2 * (RUN - STROLL);
    wish.speed = w.crouched ? CROUCH * push : sprint ? (this.vitals.weak ? TIRED : SPRINT) : this.#faceCamera ? Math.min(run, AIMING) : run;
    // Uphill costs a little, downhill gives nothing.
    if (w.grounded) wish.speed *= 1 - 0.45 * Math.max(0, -(w.normal.x * wish.x + w.normal.z * wish.z));
  }

  #jumps(): void {
    const w = this.#walker, i = this.#intent, wish = this.#wish;
    if (i.wantsJump) {
      const x = wish.x || -Math.sin(this.yaw), z = wish.z || -Math.cos(this.yaw);
      const ledge = w.grounded || w.airTime < 0.1 ? findLedge(w, x, z, CLIMB_FROM_GROUND) : null;
      if (ledge && ledge.height > STEP_UP) {
        i.takeJump();
        this.#climb = new Climb(w, ledge);
        this.yaw = Math.atan2(-x, -z);
      } else if (w.canJump()) {
        i.takeJump();
        i.crouch = false;
        w.crouch(false);
        w.jump(this.vitals.weak ? 4.6 : undefined);
        const { x: px, y, z: pz } = w.position;
        this.#ctx.events.emit('player:jumped', { position: [px, y, pz] });
      }
      return;
    }
    if (w.grounded) return;
    if (!i.jumpHeld) w.cutJump();
    else if ((wish.x || wish.z) && w.velocity.y < 1.2 && w.velocity.y > -7) {
      const ledge = findLedge(w, wish.x, wish.z, CLIMB_IN_AIR);
      if (ledge) this.#climb = new Climb(w, ledge);
    }
  }

  /** People are soft: they slow the player down and get out of the way instead of being a wall. */
  #giveWay(): void {
    const entities = this.#ctx.services.tryGet('entities');
    if (!entities) return;
    const p = this.#walker.position, v = this.#walker.velocity;
    for (const e of entities.near(p, 1.3, ['npc', 'animal'])) {
      const dx = p.x - e.position.x, dz = p.z - e.position.z, d = Math.hypot(dx, dz) || 1, room = this.radius + Math.min(e.radius, 0.35);
      if (d >= room || Math.abs(e.position.y - p.y) > 1.5) continue;
      const nx = dx / d, nz = dz / d, into = v.x * nx + v.z * nz, push = (room - d) * 3 - Math.min(0, into) * 0.75;
      v.x += nx * push;
      v.z += nz * push;
    }
  }

  #touchDown(speed: number): void {
    const { x, y, z } = this.#walker.position, info = fallDamage(speed);
    this.#hintedParachute = false;
    this.#ctx.events.emit('player:landed', { position: [x, y, z], speed, surface: this.#presence.surface(this.#world) });
    if (speed > 6) this.#landing = 0.35;
    if (!info) return;
    if (speed > 15) this.#walker.loose = true;
    this.damage({ amount: info, type: 'fall' });
  }

  /** Falling below everything: a hole in the map. */
  #rescue(): void {
    const w = this.#walker, world = this.#world;
    if (w.grounded || w.airTime < 2 || !world || this.#physics.isUnderground(this.body)) return;
    const { x, y, z } = w.position;
    if (y > world.groundHeight(x, z) - 25 || w.probe.rayDown(x, y, z, 300)) return;
    this.#ctx.log('player').warn(`fell through the world at ${x.toFixed(1)}, ${z.toFixed(1)}`);
    w.place(x, world.surfaceHeight(x, z) + 0.5, z);
    this.#presence.snap();
  }

  /** False while the tile below is still on its way; the player then hangs in the air instead of falling through. */
  #groundLoaded(): boolean {
    const p = this.#walker.position, world = this.#world;
    return !world || world.isReady(p.x, p.z, 4);
  }

  /* ---------------------------------------------------------------- water */

  #surface(): number {
    const { x, z } = this.#walker.position;
    return this.#ctx.services.tryGet('water')?.heightAt(x, z) ?? 0;
  }

  /** Water above the feet; negative = dry. */
  #depth(): number {
    const p = this.#walker.position, world = this.#world;
    if (!world?.isWater(p.x, p.z) || p.y > 3 || this.#physics.isUnderground(this.body)) return -1;
    return this.#surface() - p.y;
  }

  #enterWater(speed: number): void {
    const { x, y, z } = this.#walker.position;
    this.#swimmer.enter();
    this.#intent.crouch = false;
    this.#boarding = null;
    this.#hintedParachute = false;
    this.#setMode('swim');
    this.#ctx.events.emit('player:water', { inside: true, position: [x, y + FLOAT, z], speed: Math.max(0, speed) });
    this.#ctx.services.tryGet('vfx')?.burst('splash', { x, y: this.#surface(), z }, { scale: Math.min(2.5, 0.4 + speed / 8) });
    const amount = diveDamage(speed);
    if (amount) this.damage({ amount, type: 'fall' });
  }

  #leaveWater(): void {
    const { x, y, z } = this.#walker.position;
    this.#setMode('foot');
    this.#walker.airTime = 0;
    this.#ctx.events.emit('player:water', { inside: false, position: [x, y, z], speed: 0 });
  }

  #swimming(dt: number): void {
    const w = this.#walker, i = this.#intent, s = this.#swim, world = this.#world, push = Math.hypot(i.right, i.forward), surface = this.#surface();
    const under = this.#swimmer.under, tilt = under ? (this.#intent.camera?.pitch ?? 0) : 0;
    s.x = i.x * Math.cos(tilt);
    s.z = i.z * Math.cos(tilt);
    // Under water one swims where one looks.
    s.y = i.diveHeld ? -1 : i.jumpHeld ? 1 : under && Math.abs(i.forward) > 0.3 ? Math.sin(tilt) * i.forward : 0;
    s.fast = this.#sprints;
    const { x, z } = w.position;
    this.#swimmer.step(dt, s, surface, world ? -world.waterDepth(x, z) : -Infinity);
    i.crouch = false;
    if (i.takeBoard()) this.#boardNearest();
    if (this.#mode !== 'swim') return;
    if (push > 0.3 && !under) {
      const ledge = findLedge(w, i.x / push, i.z / push, CLIMB_FROM_WATER);
      if (ledge) {
        this.#climb = new Climb(w, ledge);
        this.yaw = Math.atan2(-ledge.x, -ledge.z);
        return this.#leaveWater();
      }
    }
    if (surface - w.position.y < SWIM_TO + 0.25 && w.settle(0.25) && surface - w.position.y < SWIM_TO) this.#leaveWater();
    else w.grounded = false;
    if (!world?.isWater(x, z) && this.#mode === 'swim') this.#leaveWater();
  }

  /* ---------------------------------------------------------------- parachute */

  #height(): number {
    const { x, y, z } = this.#walker.position, world = this.#world;
    const down = this.#walker.probe.rayDown(x, y, z, 80);
    return down ? y - down.y : world ? y - Math.max(world.surfaceHeight(x, z, y), world.isWater(x, z) ? 0 : -Infinity) : 80;
  }

  #offerParachute(): void {
    const i = this.#intent, high = (i.wantsJump || !this.#hintedParachute) && this.#walker.velocity.y < -6 && this.#height() > OPEN_ABOVE;
    if (!high) return;
    if (!this.#hintedParachute) {
      this.#hintedParachute = true;
      this.#ctx.events.emit('ui:help', { text: { tr: '{jump} ile paraşütü aç.', en: 'Open your parachute with {jump}.' }, seconds: 3 });
    }
    if (!i.wantsJump) return;
    i.takeJump();
    this.glider = new Glider(this.#walker, this.yaw);
    this.#setMode('parachute');
    this.#ctx.events.emit('player:parachute', { open: true });
  }

  #gliding(dt: number): void {
    const i = this.#intent, g = this.glider!, landed = g.step(dt, i.right, i.forward, this.#ctx.services.tryGet('environment')?.wind ?? null);
    const wet = this.#depth() > 0.6, cut = i.takeBoard();
    if (!landed && !wet && !cut) return;
    this.glider = null;
    this.#setMode('foot');
    this.#walker.airTime = 0;
    this.#ctx.events.emit('player:parachute', { open: false });
    if (wet) this.#enterWater(3);
    else if (landed) this.#touchDown(5);
  }

  /* ---------------------------------------------------------------- vehicles */

  hold(at: Place, animation: 'enter-car' | 'exit-car'): void {
    const w = this.#walker;
    Object.assign(w.position, { x: at.x, y: at.y, z: at.z });
    w.velocity.x = w.velocity.y = w.velocity.z = 0;
    this.yaw = at.yaw;
    this.#presence.play(this.character, animation, 1, true);
  }

  #boardNearest(): void {
    const vehicles = this.#ctx.services.tryGet('vehicles');
    if (!vehicles) return;
    const { x, y, z } = this.#walker.position, deck = this.#presence.carrier;
    let best: Vehicle | null = null, least = BOARD_WITHIN;
    for (const v of vehicles.all) {
      if (!v.alive || Math.abs(v.position.y - y) > 5 || Math.abs(v.speed) > 5 || Math.abs(v.position.x - x) + Math.abs(v.position.z - z) > 160) continue;
      if (v === deck) {
        best = v;
        break;
      }
      const away = Math.abs(angleDelta(this.yaw, Math.atan2(x - v.position.x, z - v.position.z)));
      // Of two cars side by side the one in front of the eyes.
      const d = distanceTo(v, x, z), score = d + away * 0.5;
      if (d < BOARD_WITHIN && score < least + 1.6) [best, least] = [v, score];
    }
    if (best) this.enterVehicle(best);
  }

  enterVehicle(vehicle: Vehicle, seat?: string): boolean {
    const vehicles = this.#ctx.services.tryGet('vehicles');
    if (!vehicles || !vehicle.alive || (this.#mode !== 'foot' && this.#mode !== 'swim' && this.#mode !== 'activity') || this.#exit) return false;
    const { x, y, z } = this.#walker.position, id = seat ?? this.#chooseSeat(vehicle, [x, y, z]);
    if (!id) return false;
    this.#activity?.end();
    const { length } = vehicle.def.dimensions, far = distanceTo(vehicle, x, z) > BOARD_WITHIN || length > 14 || this.#mode === 'swim';
    if (far) {
      if (!vehicles.enter(this, vehicle, id)) return false;
      this.#sitDown(vehicle, id);
      return true;
    }
    this.#intent.crouch = false;
    this.#walker.crouch(false);
    this.#boarding = new Boarding(vehicles, this, vehicle, id, (phase) => this.#ctx.events.emit('player:boarding', { phase }));
    return true;
  }

  /** The wheel, also when somebody holds it; but nobody drags the captain off a ferry or the driver out of a tram. */
  #chooseSeat(v: Vehicle, from: Vec3): string | null {
    const driver = v.def.seats.find((s) => s.role === 'driver')?.id ?? null, sitting = driver ? v.occupants.get(driver) : undefined;
    const crew = v.def.kind === 'rail' || v.def.dimensions.length > 14 || sitting?.tags.has('friend');
    if (driver && (!sitting || !crew)) return driver;
    return this.#ctx.services.tryGet('vehicles')?.freeSeat?.(v, from, 'passenger') ?? v.def.seats.find((s) => !v.occupants.has(s.id))?.id ?? null;
  }

  /** True while the body is in the hands of the boarding and must not walk. */
  #board(dt: number): boolean {
    const b = this.#boarding!;
    this.#intent.takeBoard();
    const broken = b.phase === 'walk' && (this.#intent.moved || this.#walker.loose || this.#down > 0);
    const state = broken ? 'cancelled' : b.step(dt);
    if (state === 'going') return b.phase !== 'walk';
    this.#boarding = null;
    if (state === 'inside') this.#sitDown(b.vehicle, b.seat);
    else {
      this.#ctx.events.emit('player:boarding', { phase: 'cancelled' });
      this.#walker.place(this.#walker.position.x, this.#walker.position.y, this.#walker.position.z);
    }
    return true;
  }

  #sitDown(vehicle: Vehicle, seat: string): void {
    this.vehicle = vehicle;
    this.#walker.leaveCarrier(false);
    this.body.setEnabled(false);
    this.#driving = new Driving(this.#input, vehicle, seat);
    this.#presence.play(this.character, vehicle.def.seats.find((s) => s.id === seat)?.pose === 'stand' ? 'idle' : this.#driving.isDriver ? 'sit-drive' : 'sit-ride');
    this.#setMode('vehicle');
  }

  #seated(_dt: number): void {
    const v = this.vehicle!, d = this.#driving!;
    if (v.occupants.get(d.seat) !== this) return this.#standUp(null, null);
    d.write(!this.#locked);
    Object.assign(this.#walker.position, v.position);
    if (this.#intent.takeBoard()) this.exitVehicle();
  }

  exitVehicle(): void {
    const v = this.vehicle, d = this.#driving, vehicles = this.#ctx.services.tryGet('vehicles');
    if (!v || !d || !vehicles) return;
    const speed = Math.hypot(v.velocity.x, v.velocity.z), seat = d.seat, velocity: Vec3 = [v.velocity.x, v.velocity.y, v.velocity.z];
    const to = vehicles.leave(this);
    if (!to) {
      this.#ctx.events.emit('ui:toast', { text: { tr: 'Burada inecek yer yok.', en: 'There is no room to get out here.' } });
      return;
    }
    this.#standUp(to, speed > BAIL_SPEED ? velocity : null);
    // Slowly enough for a door.
    if (speed <= BAIL_SPEED && v.alive && Math.hypot(to[0] - v.position.x, to[2] - v.position.z) < 6) {
      const door = v.def.seats.find((s) => s.id === seat)?.door;
      this.#exit = { path: exitPath(v, seat, to), time: 0, to };
      if (door) {
        v.setDoor?.(door, 1);
        setTimeout(() => v.setDoor?.(door, 0), EXIT_SECONDS * 1000);
      }
    }
  }

  /** Out of the seat, wanted or not. `to` = place beside the vehicle, `velocity` = thrown out. */
  #standUp(to: Vec3 | null, velocity: Vec3 | null): void {
    const v = this.vehicle, w = this.#walker;
    this.#driving?.end();
    this.#driving = null;
    this.vehicle = null;
    this.body.setEnabled(true);
    const { x, y, z } = v?.position ?? w.position;
    w.place(to?.[0] ?? x, to?.[1] ?? y + (v?.def.dimensions.height ?? 0) + 0.1, to?.[2] ?? z);
    this.#presence.snap();
    if (this.alive) this.#setMode('foot');
    if (velocity) this.knock(velocity);
  }

  #climbOut(dt: number): void {
    const e = this.#exit!;
    e.time += dt;
    const t = Math.min(1, e.time / EXIT_SECONDS);
    this.hold(e.path(t), 'exit-car');
    if (t < 1) return;
    this.#exit = null;
    this.#walker.place(...e.to);
  }

  /* ---------------------------------------------------------------- activities */

  beginActivity(id: string, pose: { position: Vec3; yaw: number; animation: AnimationId | string; hold?: string }): { end(): void } {
    this.#activity?.end();
    this.#boarding = this.#climb = this.#exit = null;
    this.glider = null;
    if (this.vehicle) this.exitVehicle();
    const w = this.#walker, back: Vec3 = [w.position.x, w.position.y, w.position.z], carrier = w.carrier, release = this.#input.push('activity');
    w.crouch(false);
    Object.assign(w.position, { x: pose.position[0], y: pose.position[1], z: pose.position[2] });
    w.velocity.x = w.velocity.y = w.velocity.z = 0;
    w.remember();
    this.yaw = pose.yaw;
    this.#presence.snap();
    this.#presence.play(this.character, pose.animation as AnimationId);
    if (pose.hold) this.character.hold(pose.hold);
    this.#setMode('activity');
    const activity: Activity = {
      id, animation: pose.animation as AnimationId,
      end: () => {
        if (this.#activity !== activity) return;
        this.#activity = null;
        release();
        if (pose.hold) this.character.hold(null);
        if (this.#mode !== 'activity') return;
        this.#stepOut(carrier ? null : back);
        this.#setMode('foot');
      },
    };
    this.#activity = activity;
    return { end: activity.end };
  }

  /** From the seat to a place where one can stand: in front of it, else where the player came from. */
  #stepOut(back: Vec3 | null): void {
    const w = this.#walker, { x, y, z } = w.position;
    for (const ahead of [0.6, 0.9, -0.7]) {
      const px = x - Math.sin(this.yaw) * ahead, pz = z - Math.cos(this.yaw) * ahead, ground = w.probe.rayDown(px, y + 0.9, pz, 2);
      if (!ground || Math.abs(ground.y - y) > 1.1 || !w.probe.isFree(w.shape, px, ground.y + w.up + 0.03, pz)) continue;
      w.place(px, ground.y, pz);
      return this.#presence.snap();
    }
    w.place(...(back ?? [x, y + 0.3, z]));
    this.#presence.snap();
  }

  /* ---------------------------------------------------------------- harm */

  damage(info: DamageInfo): void {
    if (!this.alive || this.invincible) return;
    this.vitals.hurt(info.amount, info.type);
    this.#ctx.events.emit('player:damaged', { info, health: this.vitals.health });
    if (info.impulse && !this.vehicle && Math.hypot(...info.impulse) > 3 * PERSON_MASS) this.knock([info.impulse[0] / PERSON_MASS, info.impulse[1] / PERSON_MASS, info.impulse[2] / PERSON_MASS]);
    if (this.vitals.health <= 0) this.#die(info);
  }

  heal(amount: number): void {
    if (this.alive) this.vitals.heal(amount);
  }

  knock(velocity: Vec3): void {
    if (this.vehicle || this.#mode === 'swim') return;
    this.#activity?.end();
    this.#boarding = this.#climb = this.#exit = null;
    if (this.glider) {
      this.glider = null;
      if (this.alive) this.#setMode('foot');
    }
    this.#down = 0;
    this.#intent.crouch = false;
    this.#walker.crouch(false);
    this.#walker.launch({ x: velocity[0], y: Math.max(1.5, velocity[1]), z: velocity[2] });
  }

  /** A car ran into the player: `physics` reports the push. */
  hitBy(vehicle: EntityRef, impulse: number): void {
    const speed = impulse / PERSON_MASS;
    if (this.vehicle || this.#walker.loose || this.#down > 0 || speed < 2) return;
    const { x, z } = this.#walker.position, vx = vehicle.velocity.x, vz = vehicle.velocity.z, v = Math.hypot(vx, vz) || 1;
    // Away from the bonnet and partly to the side.
    const dx = x - vehicle.position.x, dz = z - vehicle.position.z, side = Math.sign(dx * vz - dz * vx) || 1, k = Math.min(speed, 14) * 0.75;
    this.knock([(vx / v) * k + (vz / v) * side * k * 0.3, 1.6 + k * 0.28, (vz / v) * k - (vx / v) * side * k * 0.3]);
    this.damage({ amount: Math.max(0, speed - 3) ** 1.35 * 1.9, type: 'collision', source: vehicle });
  }

  #die(info: DamageInfo): void {
    this.#activity?.end();
    this.#boarding = this.#climb = this.#exit = null;
    if (this.glider) this.glider = null;
    this.#deadFor = 0;
    this.#setMode('dead');
    this.#ctx.events.emit('player:died', { info });
  }

  #dying(dt: number): void {
    const w = this.#walker, wish = this.#wish;
    wish.x = wish.z = 0;
    if (!this.vehicle && this.#groundLoaded()) {
      if (this.#depth() > 0.7) this.#swimmer.step(dt, Object.assign(this.#swim, { x: 0, y: -0.25, z: 0, fast: false }), this.#surface(), -(this.#world?.waterDepth(w.position.x, w.position.z) ?? 0));
      else w.step(dt, wish);
    }
    this.#deadFor += dt;
    if (this.#deadFor >= DEAD_FOR) {
      this.#deadFor = -Infinity;
      void this.respawn();
    }
  }

  /* ---------------------------------------------------------------- travel */

  async respawn(at?: Vec3): Promise<void> {
    const world = this.#world, refuge = at || !world ? null : nearestHospital(world, this.#walker.position);
    const to = at ?? refuge?.at ?? ([0, 0, 0] as const);
    if (this.vehicle) {
      this.#ctx.services.tryGet('vehicles')?.leave(this);
      this.#standUp(to, null);
    }
    const move = this.teleport(at ? at : { x: to[0], z: to[2] });
    const loading = this.#ctx.services.tryGet('loading');
    await (loading ? loading.during(move, { title: refuge?.name ?? { tr: 'Hastane', en: 'Hospital' } }) : move);
    this.vitals.reset();
    this.#down = this.#landing = 0;
    this.#walker.loose = false;
    this.#setMode('foot');
    const { x, y, z } = this.#walker.position;
    this.#ctx.events.emit('player:respawned', { position: [x, y, z] });
  }

  async teleport(to: Vec3 | { x: number; z: number }, yaw?: number): Promise<void> {
    const world = this.#world, [x, height, z] = 'x' in to ? [to.x, null, to.z] : to, mine = ++this.#teleports;
    this.#activity?.end();
    this.#boarding = this.#climb = this.#exit = null;
    this.waiting = true;
    try {
      await world?.prepare(x, z, 140);
    } finally {
      // A later call has taken over; its place counts.
      if (mine === this.#teleports) this.waiting = false;
    }
    if (mine !== this.#teleports) return;
    const v = this.vehicle, camera = this.#ctx.services.tryGet('camera');
    if (v) {
      const ground = height ?? (world ? Math.max(world.surfaceHeight(x, z), world.isWater(x, z) ? 0 : -Infinity) : 0);
      v.place([x, ground + (height === null ? 0.3 : 0), z], yaw ?? v.yaw, [0, 0, 0]);
    } else {
      const free = height === null && world && !world.isWater(x, z) ? openPlace(world, x, z) : ([x, height ?? 0, z] as const);
      if (this.glider) this.glider = null;
      if (this.#mode === 'parachute' || this.#mode === 'swim') this.#setMode('foot');
      this.#physics.setUnderground(this.body, false);
      this.#walker.place(...free);
      this.body.setTranslation(this.#walker.position, true);
      this.yaw = yaw ?? this.yaw;
      this.#presence.snap();
    }
    if (yaw !== undefined) camera?.lookTo?.(yaw);
  }

  dispose(): void {
    this.#activity?.end();
    this.#driving?.end();
    this.#physics.removeBody(this.body);
    this.character.dispose();
  }
}
