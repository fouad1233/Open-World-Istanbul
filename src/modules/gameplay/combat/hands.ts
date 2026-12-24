import type { CombatService, EntityRef, GameContext, InputService, Point3, Vehicle, WeaponDef } from '@contracts';
import '@contracts/ext/player.ts';
import '@contracts/ext/input.ts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/inventory.ts';
import { angleDelta, clamp } from '@core/math/index.ts';
import { lookFrom, softLock } from './aim-assist.ts';
import type { Arsenal } from './arsenal.ts';
import type { Projectiles } from './flight/projectiles.ts';
import { FISTS, type Melee } from './melee.ts';
import { heatAfter, heatAfterShot, kick, scatter, spreadOf } from './shots/ballistics.ts';
import { heightOf, untouchable } from './shots/bodies.ts';
import type { Wheel } from './wheel/wheel.ts';

const DEG = Math.PI / 180;
/** Seconds a key is held before the wheel opens. */
const HOLD = 0.24;
/** Seconds the weapon stays up after a shot from the hip. */
const UP = 1.1;

export interface HandsParts {
  arsenal: Arsenal;
  melee: Melee;
  projectiles: Projectiles;
  wheel: Wheel | null;
  shoot: NonNullable<CombatService['shoot']>;
}

/** The player with something in the hand: keys, aiming, trigger, recoil, reloading. */
export class Hands {
  readonly #ctx: GameContext;
  readonly #o: HandsParts;
  readonly #rng;
  readonly #muzzle = { x: 0, y: 0, z: 0 };
  readonly #dir = { x: 0, y: 0, z: 0 };
  aiming = false;
  heat = 0;
  /** Seconds of reloading left. */
  reloading = 0;
  #wait = 0;
  #burst = 0;
  #up = 0;
  #held = 0;
  #shown: string | null | undefined;
  #pose: 'none' | 'aim' = 'none';
  #faces = false;
  #lock: EntityRef | null = null;
  #dry = false;
  #release: { left: number; def: WeaponDef } | null = null;

  constructor(ctx: GameContext, parts: HandsParts) {
    this.#ctx = ctx;
    this.#o = parts;
    this.#rng = ctx.rng('combat/hands');
  }

  get weapon(): WeaponDef | null {
    return this.#o.arsenal.def;
  }

  update(dt: number): void {
    const { services } = this.#ctx, player = services.get('player'), input = services.tryGet('input'), { arsenal, melee, wheel } = this.#o;
    melee.update(dt);
    this.heat = heatAfter(this.heat, dt);
    this.#wait -= dt;
    this.#up -= dt;
    this.#throwNow(dt);
    const car = player.vehicle, foot = player.mode === 'foot', free = (foot || (player.mode === 'vehicle' && car !== null)) && player.alive;
    const busy = !input || !free || services.tryGet('ui')?.menuOpen || services.tryGet('dialog')?.open || services.tryGet('inventory')?.busy || services.tryGet('camera')?.mode === 'free';
    if (car && arsenal.def && !arsenal.def.oneHanded) arsenal.select(null);
    if (busy) {
      wheel?.close(false);
      this.#lower(player.mode === 'dead' || !free);
      return;
    }
    if (this.reloading > 0 && (this.reloading -= dt) <= 0) arsenal.reload();
    if (foot) this.#choose(input, dt);
    if (wheel?.open) return void wheel.update(dt);
    const def = arsenal.def;
    this.aiming = Boolean(def && def.kind !== 'melee' && input.down('aim'));
    if (car) this.#fromCar(input, car);
    else {
      this.#show(def);
      const up = this.aiming || (this.#up > 0 && def !== null && def.kind !== 'melee');
      this.#raise(up, def);
      if (this.aiming) this.#assist(dt, input.device !== 'keyboard');
      else this.#lock = null;
      if (input.pressed('reload')) this.reload();
      this.#trigger(input, def ?? FISTS, null);
    }
    if (!input.down('attack')) {
      this.#burst = 0;
      this.#dry = false;
    }
  }

  /** Holster, next, previous; a held key opens the wheel. */
  #choose(input: InputService, dt: number): void {
    const { arsenal, wheel } = this.#o, holds = input.down('holster') || input.down('next-weapon') || input.down('prev-weapon');
    if (wheel?.open) {
      if (holds) return;
      wheel.close(true);
      this.#held = 0;
      this.reloading = 0;
      return;
    }
    if (holds) {
      this.#held += dt;
      if (this.#held > HOLD) wheel?.show();
      // The mouse wheel is down for a single frame.
      if (input.device !== 'keyboard' || !(input.pressed('next-weapon') || input.pressed('prev-weapon'))) return;
    }
    if (input.device === 'keyboard' && (input.pressed('next-weapon') || input.pressed('prev-weapon'))) this.#cycle(input.pressed('next-weapon') ? 1 : -1);
    else if (!holds && this.#held > 0) {
      if (input.released('next-weapon')) this.#cycle(1);
      else if (input.released('prev-weapon')) this.#cycle(-1);
      else if (input.released('holster')) this.#select(arsenal.hand === null ? (arsenal.last ?? arsenal.list()[0]?.id ?? null) : null);
    }
    if (!holds) this.#held = 0;
  }

  #cycle(step: 1 | -1): void {
    const before = this.#o.arsenal.hand;
    this.#o.arsenal.cycle(step);
    if (before !== this.#o.arsenal.hand) this.changed();
  }

  #select(id: string | null): void {
    if (this.#o.arsenal.select(id)) this.changed();
  }

  changed(): void {
    this.reloading = this.heat = this.#burst = 0;
    this.#ctx.services.tryGet('audio')?.play('body.cloth', { position: this.#ctx.services.get('player').position, volume: 0.5 });
  }

  reload(): void {
    const { arsenal } = this.#o, player = this.#ctx.services.get('player'), def = arsenal.def;
    if (this.reloading > 0 || !arsenal.canReload || !def) return;
    this.reloading = def.reload ?? 1.6;
    player.character.play('reload', { once: true, upperBody: true, speed: 2 / this.reloading });
    this.#pose = 'none';
    this.#ctx.services.tryGet('audio')?.play('weapon.reload', { position: player.position });
  }

  /** The hands are needed for something else: a cup, a steering wheel, a hospital bed. */
  empty(): void {
    if (this.#shown) this.#ctx.services.get('player').character.hold(null, 'right');
    this.#shown = undefined;
  }

  /** `quiet` = somebody else moves the body now. */
  #lower(quiet: boolean): void {
    this.aiming = false;
    this.#lock = null;
    if (this.#faces) this.#ctx.services.get('player').faceCamera?.(this.#faces = false);
    if (quiet) {
      this.#pose = 'none';
      return;
    }
    if (this.#pose === 'aim') this.#ctx.services.get('player').character.play('idle', { upperBody: true });
    this.#pose = 'none';
  }

  #show(def: WeaponDef | null): void {
    const thing = def ? (def.hold === undefined ? def.prop : def.hold) : null;
    if (thing === (this.#shown ?? null) && this.#shown !== undefined) return;
    // Empty hands belong to whoever wants to put something into them.
    if (this.#shown === undefined && thing === null) return;
    this.#shown = thing === null ? undefined : thing;
    this.#ctx.services.get('player').character.hold(thing, 'right');
  }

  #raise(up: boolean, def: WeaponDef | null): void {
    const player = this.#ctx.services.get('player');
    if (up !== this.#faces && (up || this.#faces)) player.faceCamera?.((this.#faces = up));
    const wish = up && def && def.kind !== 'thrown' && this.reloading <= 0 && !this.#release ? 'aim' : 'none';
    if (wish === this.#pose) return;
    this.#pose = wish;
    if (this.reloading <= 0 && !this.#release) player.character.play(wish === 'aim' ? 'aim' : 'idle', { upperBody: true });
    if (wish === 'none') player.character.lookAt(null);
  }

  /** Gamepads and fingers get help: the view swings to the nearest target and follows it gently. */
  #assist(dt: number, helps: boolean): void {
    const { services } = this.#ctx, camera = services.tryGet('camera'), def = this.weapon;
    if (!camera || !def) return;
    const { origin: o, direction: d } = camera.aimRay(), far = 60;
    services.get('player').character.lookAt({ x: o.x + d.x * far, y: o.y + d.y * far, z: o.z + d.z * far });
    if (!helps || def.kind === 'thrown') return;
    const look = services.tryGet('input')?.look;
    if (this.#lock && (!this.#lock.alive || Math.hypot(look?.x ?? 0, look?.y ?? 0) > 0.06)) this.#lock = null;
    this.#lock ??= this.#nearest(o, d, 0.24, def.range);
    if (!this.#lock) return;
    const p = this.#lock.position, want = lookFrom(o, { x: p.x, y: p.y + heightOf(this.#lock, false) * 0.72, z: p.z }), yaw = angleDelta(camera.yaw, want.yaw), pitch = want.pitch - camera.pitch, k = Math.min(1, dt * 9);
    if (Math.abs(yaw) > 0.35) this.#lock = null;
    else if (Math.abs(yaw) + Math.abs(pitch) > 0.004) camera.lookTo?.(camera.yaw + yaw * k, camera.pitch + pitch * k);
  }

  #nearest(o: Point3, d: Point3, widest: number, reach: number): EntityRef | null {
    const { services } = this.#ctx, player = services.get('player'), fits = [...services.get('entities').near(player.position, Math.min(reach, 70), ['npc'])].filter((e) => e.alive && !untouchable(e) && !e.tags.has('driver'));
    // Whoever attacks comes before passers-by.
    const foes = fits.filter((e) => e.tags.has('fighter')), pick = (list: EntityRef[]): EntityRef | null => list[softLock(o, d, list.map((e) => ({ x: e.position.x, y: e.position.y + 1.2, z: e.position.z })), widest, reach)] ?? null;
    const best = pick(foes) ?? pick(fits);
    if (!best) return null;
    const dx = best.position.x - o.x, dy = best.position.y + 1.2 - o.y, dz = best.position.z - o.z, l = Math.hypot(dx, dy, dz);
    return services.get('physics').raycast(o, { x: dx / l, y: dy / l, z: dz / l }, l - 0.4, { layers: ['terrain', 'static'] }) ? null : best;
  }

  #trigger(input: InputService, def: WeaponDef, own: Vehicle | null): void {
    const { arsenal, melee } = this.#o, pulls = def.automatic || def.kind === 'melee' ? input.down('attack') : input.pressed('attack');
    if (!pulls) return;
    if (def.kind === 'melee') {
      if (!own && (input.pressed('attack') || melee.wait <= 0)) melee.strike(def);
      return;
    }
    if (this.#wait > 0 || this.reloading > 0 || this.#release) return;
    const rounds = arsenal.rounds;
    if (!rounds || rounds.magazine <= 0) {
      if (!this.#dry) this.#ctx.services.tryGet('audio')?.play('weapon.empty', { position: this.#ctx.services.get('player').position });
      this.#dry = true;
      return this.reload();
    }
    this.#wait = 60 / def.rate;
    this.#up = UP;
    if (def.kind === 'thrown' && !own) {
      this.#ctx.services.get('player').character.play('throw', { once: true, upperBody: true, speed: 1.4 });
      this.#release = { left: 0.38, def };
      return;
    }
    this.#fire(def, own);
  }

  #throwNow(dt: number): void {
    if (!this.#release || (this.#release.left -= dt) > 0) return;
    const { def } = this.#release;
    this.#release = null;
    if (this.#o.arsenal.def === def) this.#fire(def, null);
  }

  #fire(def: WeaponDef, own: Vehicle | null): void {
    const { services } = this.#ctx, player = services.get('player'), camera = services.tryGet('camera'), { arsenal, projectiles } = this.#o, m = this.#muzzle;
    if (!arsenal.spend()) return;
    const ray = camera?.aimRay(), o = ray?.origin ?? { x: player.position.x, y: player.position.y + 1.5, z: player.position.z }, d = ray?.direction ?? { x: -Math.sin(player.yaw), y: 0, z: -Math.cos(player.yaw) };
    if (own) {
      const side = angleDelta(player.yaw, Math.atan2(-d.x, -d.z)) > 0 ? -1 : 1, w = own.def.dimensions.width / 2 + 0.12;
      Object.assign(m, { x: own.position.x + Math.cos(own.yaw) * w * side - Math.sin(own.yaw) * 0.3, y: own.position.y + Math.min(1.25, own.def.dimensions.height * 0.75), z: own.position.z - Math.sin(own.yaw) * w * side - Math.cos(own.yaw) * 0.3 });
    } else {
      player.character.bone('hand.r', m);
      // A body that was not drawn yet has its hands at the hips.
      m.y = Math.max(m.y, player.position.y + (player.crouching ? 0.85 : 1.25));
      m.x += d.x * 0.35;
      m.y += d.y * 0.35;
      m.z += d.z * 0.35;
    }
    // Shoot from the hand at what the crosshair covers, but never at something behind the hand.
    const back = Math.hypot(o.x - player.position.x, o.y - player.position.y - 1.4, o.z - player.position.z), start = { x: o.x + d.x * back, y: o.y + d.y * back, z: o.z + d.z * back };
    const hit = services.get('physics').raycast(start, d, def.range * 1.5, { layers: ['terrain', 'static', 'vehicle', 'prop', 'tunnel'], ignore: own ?? player }), far = back + (hit?.distance ?? def.range);
    const at = { x: o.x + d.x * far, y: o.y + d.y * far, z: o.z + d.z * far }, speed = Math.hypot(player.velocity.x, player.velocity.z);
    const spread = spreadOf(def, { aiming: this.aiming, crouching: player.crouching ?? false, speed: own ? 0 : speed, inVehicle: own !== null }, this.heat);
    if (def.projectile) {
      const l = Math.hypot(at.x - m.x, at.y - m.y, at.z - m.z) || 1, way = scatter(def.kind === 'thrown' ? d : { x: (at.x - m.x) / l, y: (at.y - m.y) / l, z: (at.z - m.z) / l }, spread, this.#rng.next(), this.#rng.next(), this.#dir);
      projectiles.launch(def, player, m, way, own);
      services.tryGet('audio')?.play(def.kind === 'launcher' ? 'weapon.launcher' : 'weapon.thrown', { position: m });
      if (def.kind === 'launcher') services.tryGet('vfx')?.burst('smoke', { x: m.x - d.x * 1.4, y: m.y, z: m.z - d.z * 1.4 }, { direction: { x: -d.x, y: 0, z: -d.z } });
      this.#ctx.events.emit('combat:shot', { who: player, weapon: def, from: [m.x, m.y, m.z] });
    } else {
      this.#o.shoot({ who: player, weapon: def.id, from: [m.x, m.y, m.z], at: [at.x, at.y, at.z], spread });
      if (!own) player.character.play('shoot', { once: true, upperBody: true });
    }
    this.heat = heatAfterShot(this.heat);
    if (def.kind !== 'thrown') {
      const k = kick(def, this.#burst++), soft = this.aiming ? 1 : 0.6;
      camera?.lookTo?.(camera.yaw + k.yaw * DEG * soft, clamp(camera.pitch + k.pitch * DEG * soft, -1.4, 1.4));
      camera?.shake(0.02 + (def.recoil ?? 0) * 0.02, 0.09);
    }
    if (!arsenal.def) this.changed();
    else if (arsenal.rounds && arsenal.rounds.magazine <= 0) this.#dry = true;
  }

  /** One hand at the wheel, the other out of the window. */
  #fromCar(input: InputService, car: Vehicle): void {
    const { arsenal } = this.#o, player = this.#ctx.services.get('player');
    if (!arsenal.def && (input.pressed('aim') || input.pressed('attack'))) {
      const fits = arsenal.list().filter((d) => d.oneHanded && d.kind !== 'melee'), pick = fits.find((d) => d.id === arsenal.last) ?? fits.find((d) => d.kind === 'smg') ?? fits[0];
      if (pick) this.#select(pick.id);
      return;
    }
    const def = arsenal.def;
    if (!def || def.kind === 'melee') return;
    const up = this.aiming || this.#up > 0;
    if (up !== (this.#pose === 'aim')) {
      this.#pose = up ? 'aim' : 'none';
      player.character.hold(up ? def.prop : null, 'right');
      this.#shown = undefined;
      player.character.play(up ? 'aim' : 'idle', { upperBody: true });
    }
    this.#trigger(input, def, car);
    if (arsenal.canReload && arsenal.rounds?.magazine === 0) this.reload();
  }
}
