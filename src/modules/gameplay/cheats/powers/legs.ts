import type { GameContext, InputService, PhysicsService, Point3, Unsubscribe } from '@contracts';
import '@contracts/ext/player.ts';
import type { CheatPowers } from '@contracts/ext/cheats.ts';
import { approach } from '@core';
import { JetView } from './jet-view.ts';
import { Plate } from './plate.ts';

/** Metres the plate lifts the feet before it lets go; less and the player's own step finds the ground again. */
const LIFT = 0.6;
const JET = { cruise: 20, sprint: 45, up: 13, down: -10, push: 45, clear: 0.7 };
const SOLID = ['terrain', 'static', 'vehicle'] as const, GROUND = ['terrain', 'static', 'tunnel', 'vehicle'] as const;
const DOWN = { x: 0, y: -1, z: 0 }, UP = { x: 0, y: 1, z: 0 };
/** Seconds a press waits for the next physics step. */
const MEMORY = 0.12;

/**
 * Super jump, super speed and the jet pack. All three put a plate under the feet: it throws the player up, runs along under them,
 * or flies. Runs after the player: `fixedUpdate` sets the plate moving, `postFixedUpdate` puts it under the feet again.
 */
export class Legs {
  readonly #ctx: GameContext;
  readonly #powers: CheatPowers;
  readonly #physics: PhysicsService;
  readonly #input: InputService;
  readonly #view: JetView;
  readonly #v: Point3 = { x: 0, y: 0, z: 0 };
  readonly #way: Point3 = { x: 0, y: 0, z: 0 };
  readonly #feet: Point3 = { x: 0, y: 0, z: 0 };
  readonly #pressed: InputService['pressed'];
  #plate: Plate | null = null;
  #state: 'rest' | 'run' | 'jump' | 'fly' = 'rest';
  #boost = 0;
  #lifted = 0;
  #jump = 0;
  #frame = -1;
  #unlock: Unsubscribe | null = null;
  /** In the air by a cheat: the landing must not hurt. */
  soft = false;
  #softFor = 0;

  constructor(ctx: GameContext, powers: CheatPowers) {
    this.#ctx = ctx;
    this.#powers = powers;
    this.#physics = ctx.services.get('physics');
    this.#view = new JetView(ctx);
    // A jump of ours must not also be a jump of the player, who asks first.
    const input = (this.#input = ctx.services.get('input')), pressed = (this.#pressed = input.pressed.bind(input));
    input.pressed = (id) => (id === 'jump' && this.#takesJump ? false : pressed(id));
  }

  dispose(): void {
    this.#input.pressed = this.#pressed;
    this.#rest();
    this.#view.dispose();
    this.#plate?.dispose();
    this.#plate = null;
  }

  get #takesJump(): boolean {
    const { jumpSpeed, jetpack } = this.#powers, player = this.#ctx.services.tryGet('player');
    // In a long fall the key belongs to the parachute.
    return (jetpack || jumpSpeed > 0) && player?.mode === 'foot' && this.#input.context === 'foot' && (this.#state !== 'rest' || (player.grounded ?? false));
  }

  #read(dt: number): void {
    const { frame } = this.#ctx.time;
    if (frame === this.#frame) return;
    this.#frame = frame;
    this.#jump = this.#takesJump && this.#pressed('jump') ? MEMORY : Math.max(0, this.#jump - dt);
  }

  update(dt: number): void {
    this.#read(dt);
    this.#view.update(this.#powers.jetpack, this.#state === 'fly', this.#v.y);
  }

  fixedUpdate(dt: number): void {
    const { runBoost, jumpSpeed, jetpack } = this.#powers, player = this.#ctx.services.tryGet('player'), body = player?.body;
    if (!player || !body || (!runBoost && !jumpSpeed && !jetpack && this.#state === 'rest' && !this.soft)) return;
    this.#read(dt);
    if (player.mode !== 'foot') {
      this.soft = false;
      return this.#rest();
    }
    // Where the body will be after this step; the picture is a frame behind.
    Object.assign(this.#feet, body.nextTranslation());
    if (this.soft) {
      this.#softFor = player.grounded && this.#state !== 'jump' && this.#state !== 'fly' ? this.#softFor + dt : 0;
      if (this.#softFor > 0.25) this.soft = false;
    }
    if (this.#state === 'fly') return this.#fly(dt, jetpack);
    if (this.#state === 'jump') return this.#rise(dt);
    if (this.#jump > 0 && player.grounded) {
      this.#jump = 0;
      if (jetpack) return this.#lift('fly', 3);
      if (jumpSpeed) return this.#lift('jump', jumpSpeed);
    }
    this.#run(dt, player.grounded === true && runBoost > 0 && this.#input.down('sprint') && !player.crouching);
  }

  postFixedUpdate(): void {
    const plate = this.#plate, body = this.#ctx.services.tryGet('player')?.body;
    if (!plate?.on || !body) return;
    // Now there is nothing underneath: the body keeps the speed of the plate, as when jumping off a train.
    if (this.#state === 'jump' && this.#lifted >= LIFT) this.#rest();
    // Only here: between its step and the physics step the player would be carried off to where the plate goes.
    if (this.#state === 'rest') plate.on = false;
    if (this.#state === 'fly') return plate.put(this.#feet.x, plate.at.y, this.#feet.z);
    if (this.#state === 'run') this.#lay();
  }

  #floor(): Plate {
    return (this.#plate ??= new Plate(this.#physics, 0.7));
  }

  #rest(): void {
    if (this.#state === 'rest') return;
    this.#state = 'rest';
    this.#boost = 0;
    this.#unlock?.();
    this.#unlock = null;
    this.#ctx.services.tryGet('player')?.faceCamera?.(false);
  }

  /** Way the player wants to go, seen from the camera. False = nowhere. */
  #wish(): boolean {
    const { services } = this.#ctx, right = this.#input.axis('move-x'), forward = this.#input.axis('move-y'), l = Math.max(1, Math.hypot(right, forward));
    const yaw = services.tryGet('camera')?.yaw ?? services.tryGet('player')!.yaw, c = Math.cos(yaw), s = Math.sin(yaw), w = this.#way;
    w.x = (right * c - forward * s) / l;
    w.z = (-right * s - forward * c) / l;
    return Math.hypot(w.x, w.z) > 0.1;
  }

  /** Share of a flat way that is free. */
  #free(x: number, z: number): number {
    const l = Math.hypot(x, z), p = this.#feet, ignore = this.#ctx.services.tryGet('player')!.body;
    if (l < 1e-4) return 1;
    const d = { x: x / l, y: 0, z: z / l };
    let free = l;
    for (const h of [0.55, 1.6]) for (const side of [-0.25, 0.25]) {
      const hit = this.#physics.raycast({ x: p.x - d.z * side, y: p.y + h, z: p.z + d.x * side }, d, l + JET.clear, { layers: SOLID, ...(ignore ? { ignore } : {}) });
      if (hit) free = Math.min(free, Math.max(0, hit.distance - JET.clear));
    }
    return free / l;
  }

  /* ---------------------------------------------------------------- run */

  #run(dt: number, wants: boolean): void {
    const goes = this.#wish() && wants;
    this.#boost = approach(this.#boost, goes ? this.#powers.runBoost : 0, (goes ? 14 : 50) * dt);
    if (this.#boost < 0.2) return this.#rest();
    const plate = this.#floor();
    if (this.#state !== 'run') {
      this.#state = 'run';
      plate.on = true;
      this.#lay();
      return;
    }
    if (!plate.on) return this.#rest();
    const step = this.#boost * dt, k = this.#free(this.#way.x * step, this.#way.z * step), dx = this.#way.x * step * k, dz = this.#way.z * step * k;
    if (k < 0.5) this.#boost *= 0.6;
    plate.carry(dx, 0, dz);
    this.#feet.x += dx;
    this.#feet.z += dz;
  }

  /** On the street under the feet, with its slope. */
  #lay(): void {
    const { x, y, z } = this.#feet, plate = this.#floor(), down = this.#physics.raycast({ x, y: y + 0.8, z }, DOWN, 1.8, { layers: GROUND, ignore: plate.body });
    if (!down || down.normal[1] < 0.75) plate.on = false;
    else plate.put(x, down.point[1] + 0.03, z, { x: down.normal[0], y: down.normal[1], z: down.normal[2] });
  }

  /* ---------------------------------------------------------------- jump and jet pack */

  #lift(how: 'jump' | 'fly', speed: number): void {
    const player = this.#ctx.services.tryGet('player')!, plate = this.#floor(), { x, y, z } = this.#feet;
    this.#rest();
    this.#state = how;
    this.#lifted = 0;
    Object.assign(this.#v, { x: 0, y: speed, z: 0 });
    if (how === 'fly') {
      this.#unlock = player.lock('jetpack');
      player.faceCamera?.(true);
    }
    plate.on = true;
    plate.put(x, y + 0.01, z);
    this.soft = true;
  }

  #rise(dt: number): void {
    const d = this.#v.y * dt;
    this.#floor().carry(0, d, 0);
    this.#lifted += d;
  }

  #fly(dt: number, fuel: boolean): void {
    if (!fuel) return this.#rest();
    const v = this.#v, w = this.#way, p = this.#feet, plate = this.#floor(), { services } = this.#ctx, player = services.tryGet('player')!, input = this.#input;
    const speed = this.#wish() ? (input.down('sprint') ? JET.sprint : JET.cruise) : 0, push = JET.push * dt, up = input.down('jump');
    v.x = approach(v.x, w.x * speed, push);
    v.z = approach(v.z, w.z * speed, push);
    v.y = approach(v.y, up ? JET.up : input.down('crouch') ? JET.down : 0, push);
    const k = this.#free(v.x * dt, v.z * dt);
    v.x *= k;
    v.z *= k;
    if (v.y > 0 && this.#physics.raycast({ x: p.x, y: p.y + 1.7, z: p.z }, UP, 0.6, { layers: SOLID })) v.y = 0;

    const y = plate.at.y, below = this.#physics.raycast({ x: p.x, y: y + 0.4, z: p.z }, DOWN, 6, { layers: GROUND, ignore: plate.body });
    const waves = services.tryGet('world')?.isWater(p.x, p.z) ? (services.tryGet('water')?.heightAt(p.x, p.z) ?? 0) + 0.4 : -Infinity, ground = below ? below.point[1] : -Infinity;
    if (v.y <= 0 && !up && speed < 1 && ground > waves && y - ground < 0.25 && this.#lifted > LIFT) return this.#rest();
    // Roofs and waves lift the feet instead of catching them.
    const dy = Math.max(v.y * dt, Math.min(0.3, Math.max(ground, waves) + 0.05 - y)), dx = v.x * dt, dz = v.z * dt;
    this.#lifted += Math.abs(dy);
    plate.carry(dx, dy, dz);
    p.x += dx;
    p.z += dz;
    if (player.character.animation !== 'fall') player.character.play('fall', { speed: 0.35, fade: 0.3 });
  }
}
