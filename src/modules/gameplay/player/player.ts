import type RAPIER from '@dimforge/rapier3d-compat';
import type {
  AnimationId, CharacterHandle, DamageInfo, EntityRef, GameContext, InputService, PhysicsService, PlayerMode, PlayerService, Point3, Unsubscribe, Vec3, Vehicle, WorldService,
} from '@contracts';
import { dampAngle } from '@core';
import { Ashore } from './ashore.ts';
import { diveDamage, fallDamage, HUNGRY, STARVING, Vitals } from './vitals.ts';
import type { Place } from './boarding.ts';
import { nearestHospital, openPlace } from './hospitals.ts';
import { Intent } from './intent.ts';
import { Presence } from './look/presence.ts';
import { Rider, type Person } from './rider.ts';
import { Glider, OPEN_ABOVE } from './body/glider.ts';
import { Climb, findLedge } from './body/ledge.ts';
import { FLOAT, Swimmer, SWIM_FROM, SWIM_TO } from './body/swimmer.ts';
import { BODY, STEP_UP, Walker } from './body/walker.ts';
import type { Motion } from './gait.ts';

const STROLL = 1.6, RUN = 4.1, SPRINT = 7, TIRED = 5.4, CROUCH = 1.4, AIMING = 2.4;
/** Walls up to this height are climbed from the ground; in a jump the hands reach a little less. */
const CLIMB_FROM_GROUND = 1.55, CLIMB_IN_AIR = 1.35;
const LYING = 1.1, GETTING_UP = 0.85, DEAD_FOR = 5.5;
const PERSON_MASS = 80;
/** Metres above the ground. No bridge and no roof is as high, every room of a home is. */
const ABOVE_THE_CITY = 300;

interface Activity { id: string; animation: AnimationId; end(): void }

export class Player implements PlayerService, Person {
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
  readonly #rider: Rider;
  readonly #ashore: Ashore;
  readonly #locks = new Set<object>();
  readonly #wish = { x: 0, z: 0, speed: 0 };
  readonly #swim = { x: 0, y: 0, z: 0, fast: false };
  readonly #motion: Motion = { grounded: true, sliding: false, crouched: false, swimming: false, gliding: false, forward: 0, speed: 0, climb: 0, airTime: 0 };
  readonly #place: Place = { x: 0, y: 0, z: 0, yaw: 0 };
  #mode: PlayerMode = 'foot';
  #climb: Climb | null = null;
  #activity: Activity | null = null;
  #faceCamera = false;
  #wasGrounded = false;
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
    this.#ashore = new Ashore(ctx, input, this.#walker, this.#intent);
    this.#rider = new Rider(ctx, input, this, this.#walker, this.#presence, this.#intent);
  }

  /* ---------------------------------------------------------------- state for others */

  get position(): Readonly<Point3> {
    return this.#presence.position;
  }

  get place(): Place {
    const { x, y, z } = this.#walker.position;
    return Object.assign(this.#place, { x, y, z, yaw: this.yaw });
  }

  get vehicle(): Vehicle | null {
    return this.#rider.vehicle;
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

  /** No longer crouching, as soon as there is room overhead. */
  standUp(): void {
    this.#intent.crouch = false;
  }

  setMode(mode: PlayerMode): void {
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
      case 'vehicle': this.#rider.drive(!this.#locked); break;
      case 'activity': this.#walker.remember(); break;
      case 'dead': this.#dying(dt); break;
    }
    this.#wasGrounded = wasGrounded;
    this.#shrink();
    if (this.#mode !== 'vehicle') this.body.setNextKinematicTranslation(this.#walker.position);
    this.#live(dt);
  }

  /** Bullets and cars pass over somebody who crouches. */
  #shrink(): void {
    const collider = this.body.collider(0), half = (this.#walker.crouched ? BODY.crouched : BODY.height) / 2 - 0.03;
    if (Math.abs(collider.halfHeight() - half) < 0.01) return;
    collider.setHalfHeight(half);
    collider.setTranslationWrtParent({ x: 0, y: half + 0.06, z: 0 });
  }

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
    if (this.vehicle) {
      Object.assign(this.#presence.position, this.vehicle.position);
      Object.assign(this.velocity, this.vehicle.velocity);
      this.yaw = this.vehicle.yaw;
      this.#rider.frame(!this.#locked);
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
    if (this.#climb || this.#rider.atDoor || this.#down > 0 || this.#mode === 'activity' || this.#mode === 'dead' || this.glider || this.waiting) return;
    const { boarding } = this.#rider;
    if (boarding) {
      const { x: bx, z: bz, speed } = boarding.wish;
      if (speed) this.yaw = dampAngle(this.yaw, Math.atan2(-bx, -bz), 11, dt);
    } else if (this.#faceCamera && camera) this.yaw = dampAngle(this.yaw, camera.yaw, 22, dt);
    else if (walks) this.yaw = dampAngle(this.yaw, Math.atan2(-x, -z), this.#walker.grounded ? 14 : 5, dt);
  }

  #animate(dt: number): void {
    const { character: c } = this, w = this.#walker, m = this.#motion, p = this.#presence;
    if (this.#activity || this.#rider.atDoor || this.waiting) return;
    if (this.#climb) return void p.play(c, 'climb', 2);
    if (this.#mode === 'dead') return void p.play(c, 'die', 1, true);
    if (w.loose || this.#down > GETTING_UP) return void p.play(c, 'knockdown', 1, true);
    if (this.#down > 0) return void p.play(c, 'get-up', 1, true);
    if (this.#landing > 0) {
      this.#landing -= dt;
      if (w.speed < 1.5) return void p.play(c, 'land', 1, true);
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
    if (this.#climb) {
      if (this.#climb.step(dt)) this.#climb = null;
      return;
    }
    if (this.#rider.step(dt, w.loose || this.#down > 0)) return;
    if (!this.#groundLoaded()) return;
    if (this.#down > 0) {
      this.#down -= dt;
      wish.x = wish.z = 0;
      // Pressed while lying down: forgotten, or the body would run to a car seconds later.
      i.takeBoard();
    } else if (w.loose) {
      wish.x = wish.z = 0;
      i.takeBoard();
      if (w.grounded && w.speed < 0.6) this.#down = LYING + GETTING_UP;
      if (this.#down > 0) w.loose = false;
    } else if (this.#rider.boarding) Object.assign(wish, this.#rider.boarding.wish);
    else {
      this.#walkWish();
      // Wading in front of a wall: from here the land is as high as for a swimmer.
      if (!w.carrier && this.#ashore.depth > 0.2 && this.#climbsOut(dt, Math.hypot(i.right, i.forward), this.#ashore.surface)) return;
      this.#jumps();
      if (this.#climb) return;
      if (i.takeBoard()) this.#rider.boardNearest();
    }
    this.#giveWay();
    w.step(dt, wish);
    if (w.landed) this.#touchDown(w.landed);
    if (this.#mode !== 'foot') return;
    const depth = this.#ashore.depth;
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
        w.jump(this.vitals.weak ? 3.9 : undefined);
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
    if (speed < 1) return;
    this.#ctx.events.emit('player:landed', { position: [x, y, z], speed, surface: this.#presence.surface(this.#world) });
    if (speed > 6) this.#landing = 0.35;
    if (!info) return;
    if (speed > 15) {
      this.#walker.loose = true;
      // Lies down instead; without this the knees would bend once more after getting up.
      this.#landing = 0;
    }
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

  /**
   * False while the tile below is still on its way; the player then hangs in the air instead of falling through. The rooms float high above
   * the city, where the streets below are given up after a while: nobody up there needs them.
   */
  #groundLoaded(): boolean {
    const p = this.#walker.position, world = this.#world;
    return !world || world.isReady(p.x, p.z, 4) || p.y > world.groundHeight(p.x, p.z) + ABOVE_THE_CITY;
  }

  /* ---------------------------------------------------------------- water */

  #enterWater(speed: number): void {
    const { x, y, z } = this.#walker.position;
    this.#swimmer.enter();
    this.#intent.crouch = false;
    this.#rider.cancel();
    this.#hintedParachute = false;
    this.#ashore.begin();
    this.setMode('swim');
    this.#ctx.events.emit('player:water', { inside: true, position: [x, y + FLOAT, z], speed: Math.max(0, speed) });
    this.#ctx.services.tryGet('vfx')?.burst('splash', { x, y: this.#ashore.surface, z }, { scale: Math.min(2.5, 0.4 + speed / 8) });
    const amount = diveDamage(speed);
    if (amount) this.damage({ amount, type: 'fall' });
  }

  #leaveWater(): void {
    const { x, y, z } = this.#walker.position;
    this.setMode('foot');
    this.#walker.airTime = 0;
    this.#ctx.events.emit('player:water', { inside: false, position: [x, y, z], speed: 0 });
  }

  #swimming(dt: number): void {
    const w = this.#walker, i = this.#intent, s = this.#swim, world = this.#world, push = Math.hypot(i.right, i.forward), surface = this.#ashore.surface;
    const under = this.#swimmer.under, tilt = under ? (this.#intent.camera?.pitch ?? 0) : 0;
    s.x = i.x * Math.cos(tilt);
    s.z = i.z * Math.cos(tilt);
    s.y = this.#swimmer.steer(i.diveHeld, i.jumpHeld, tilt, i.forward);
    s.fast = this.#sprints;
    const { x, z } = w.position;
    this.#swimmer.step(dt, s, surface, world?.isWater(x, z) ? -world.waterDepth(x, z) : -Infinity);
    i.crouch = false;
    if (i.takeBoard()) this.#rider.boardNearest();
    if (this.#mode !== 'swim') return;
    if (!under && this.#climbsOut(dt, push, surface)) return;
    if (surface - w.position.y < SWIM_TO + 0.25 && w.settle(0.25) && surface - w.position.y < SWIM_TO) this.#leaveWater();
    else w.grounded = false;
    if (this.#mode !== 'swim') return;
    if (!this.#ashore.atSea) this.#leaveWater();
    else if (!this.#swimmer.under) this.#ashore.tell(dt, this.yaw, surface);
  }

  #climbsOut(dt: number, push: number, surface: number): boolean {
    const ledge = this.#ashore.find(dt, this.yaw, push, surface);
    if (!ledge) return false;
    this.#climb = new Climb(this.#walker, ledge);
    this.yaw = Math.atan2(-ledge.x, -ledge.z);
    if (this.#mode === 'swim') this.#leaveWater();
    return true;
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
    this.setMode('parachute');
    this.#ctx.events.emit('player:parachute', { open: true });
  }

  #gliding(dt: number): void {
    const i = this.#intent, g = this.glider!, landed = g.step(dt, i.right, i.forward, this.#ctx.services.tryGet('environment')?.wind ?? null);
    const wet = this.#ashore.depth > 0.6, cut = i.takeBoard();
    if (!landed && !wet && !cut) return;
    this.glider = null;
    this.setMode('foot');
    this.#walker.airTime = 0;
    this.#ctx.events.emit('player:parachute', { open: false });
    if (wet) this.#enterWater(3);
    else if (landed) this.#touchDown(5);
  }

  /* ---------------------------------------------------------------- vehicles */

  hold(at: Place, animation: AnimationId, rate = 1, cut = false): void {
    const w = this.#walker;
    w.position.x = at.x;
    w.position.y = at.y;
    w.position.z = at.z;
    w.velocity.x = w.velocity.y = w.velocity.z = 0;
    this.yaw = at.yaw;
    if (!this.#presence.play(this.character, animation, rate, animation !== 'idle' && !animation.startsWith('sit'), cut)) return;
    // The clip carries on where the body was, although the origin is somewhere else now.
    if (cut) this.#presence.snap();
  }

  enterVehicle(vehicle: Vehicle, seat?: string): boolean {
    return this.#rider.enter(vehicle, seat);
  }

  exitVehicle(): void {
    this.#rider.exit();
  }

  /* ---------------------------------------------------------------- activities */

  beginActivity(id: string, pose: { position: Vec3; yaw: number; animation: AnimationId | string; hold?: string }): { end(): void } {
    this.endActivity();
    this.#halt();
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
    this.setMode('activity');
    const activity: Activity = {
      id, animation: pose.animation as AnimationId,
      end: () => {
        if (this.#activity !== activity) return;
        this.#activity = null;
        release();
        if (pose.hold) this.character.hold(null);
        if (this.#mode !== 'activity') return;
        this.#stepOut(carrier ? null : back);
        this.setMode('foot');
      },
    };
    this.#activity = activity;
    return { end: activity.end };
  }

  endActivity(): void {
    this.#activity?.end();
  }

  /** Whatever the body was in the middle of. */
  #halt(): void {
    this.#climb = null;
    this.#rider.cancel();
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
    this.endActivity();
    this.#halt();
    if (this.glider) {
      this.glider = null;
      if (this.alive) this.setMode('foot');
    }
    this.#down = 0;
    this.#intent.crouch = false;
    this.#walker.crouch(false);
    this.#walker.launch({ x: velocity[0], y: Math.max(1.5, velocity[1]), z: velocity[2] });
  }

  /** A car ran into the player: `physics` reports the push. */
  hitBy(vehicle: EntityRef, impulse: number): void {
    const { x, z } = this.#walker.position, vx = vehicle.velocity.x, vz = vehicle.velocity.z, v = Math.hypot(vx, vz);
    // Somebody who runs into a parked car pushes too, but is not run over by it.
    const speed = Math.min(impulse / PERSON_MASS, v * 1.3);
    if (this.vehicle || this.#walker.loose || this.#down > 0 || speed < 2) return;
    // Away from the bonnet and partly to the side.
    const dx = x - vehicle.position.x, dz = z - vehicle.position.z, side = Math.sign(dx * vz - dz * vx) || 1, k = Math.min(speed, 14) * 0.75;
    this.knock([(vx / v) * k + (vz / v) * side * k * 0.3, 1.6 + k * 0.28, (vz / v) * k - (vx / v) * side * k * 0.3]);
    this.damage({ amount: Math.max(0, speed - 3) ** 1.35 * 1.9, type: 'collision', source: vehicle });
  }

  #die(info: DamageInfo): void {
    this.endActivity();
    this.#halt();
    if (this.glider) this.glider = null;
    this.#deadFor = 0;
    this.#rider.letGo();
    this.setMode('dead');
    this.#ctx.events.emit('player:died', { info });
  }

  #dying(dt: number): void {
    const w = this.#walker, wish = this.#wish;
    wish.x = wish.z = 0;
    if (!this.vehicle && this.#groundLoaded()) {
      if (this.#ashore.depth > 0.7) this.#swimmer.step(dt, Object.assign(this.#swim, { x: 0, y: -0.25, z: 0, fast: false }), this.#ashore.surface, -(this.#world?.waterDepth(w.position.x, w.position.z) ?? 0));
      else w.step(dt, wish);
    }
    this.#deadFor += dt;
    if (this.#deadFor >= DEAD_FOR) void this.respawn();
  }

  /* ---------------------------------------------------------------- travel */

  async respawn(at?: Vec3): Promise<void> {
    // Somebody may call before the time is up: once is enough.
    this.#deadFor = -Infinity;
    const world = this.#world, refuge = at || !world ? null : nearestHospital(world, this.#walker.position);
    const to = at ?? refuge?.at ?? ([0, 0, 0] as const);
    if (this.vehicle) {
      this.#ctx.services.tryGet('vehicles')?.leave(this);
      this.#rider.standUp(to, null);
    }
    const move = this.teleport(at ? at : { x: to[0], z: to[2] });
    const loading = this.#ctx.services.tryGet('loading');
    await (loading ? loading.during(move, { title: refuge?.name ?? { tr: 'Hastane', en: 'Hospital' } }) : move);
    this.vitals.reset();
    this.#down = this.#landing = 0;
    this.#walker.loose = false;
    this.setMode('foot');
    // The view still looks down at where the body lay.
    this.#ctx.services.tryGet('camera')?.lookTo?.(this.yaw);
    const { x, y, z } = this.#walker.position;
    this.#ctx.events.emit('player:respawned', { position: [x, y, z] });
  }

  async teleport(to: Vec3 | { x: number; z: number }, yaw?: number): Promise<void> {
    const world = this.#world, [x, height, z] = 'x' in to ? [to.x, null, to.z] : to, mine = ++this.#teleports;
    this.endActivity();
    this.#halt();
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
      if (this.#mode === 'parachute' || this.#mode === 'swim') this.setMode('foot');
      this.#physics.setUnderground(this.body, false);
      // Whoever lay on the ground stands at the new place.
      this.#down = this.#landing = 0;
      this.#walker.loose = false;
      this.#walker.place(...free);
      this.body.setTranslation(this.#walker.position, true);
      this.yaw = yaw ?? this.yaw;
      this.#presence.snap();
    }
    if (yaw !== undefined) camera?.lookTo?.(yaw);
  }

  dispose(): void {
    this.endActivity();
    this.#rider.dispose();
    this.#physics.removeBody(this.body);
    this.character.dispose();
  }
}
