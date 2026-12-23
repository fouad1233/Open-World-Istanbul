import { Vector3 } from 'three/webgpu';
import type { CameraMode, CameraService, GameContext, InputService, PlayerService, Point3, RenderService, Unsubscribe, Vehicle } from '@contracts';
import { clamp } from '@core';
import { Boom } from './boom.ts';
import { EyeView, FootView, OrbitView } from './foot-view.ts';
import { Pose, viewDirection } from './pose.ts';
import { Shake } from './shake.ts';
import { Blend, FreeView, RoadsideView, settleZoom, Shot, type ShotOptions } from './stage-views.ts';
import { ChaseView, HoodView } from './vehicle-view.ts';
import { Angles, type View, type ViewContext } from './views.ts';

type FootMode = 'follow' | 'first-person';
type RideMode = 'vehicle' | 'vehicle-close' | 'vehicle-hood' | 'cinematic';
/** Chosen by code or by the developer; stays until something else is chosen. */
type FixedMode = 'aim' | 'cinematic' | 'orbit' | 'free' | 'scripted';

const RIDE: readonly RideMode[] = ['vehicle', 'vehicle-close', 'vehicle-hood', 'cinematic'];
const NO_LOOK = { x: 0, y: 0 };
/** Closer than this the camera would look out of the head. */
const HEAD = 0.62;
const JUMP_CUT = 25;

export class CameraSystem implements CameraService {
  readonly #ctx: GameContext;
  readonly #render: RenderService;
  readonly #angles = new Angles();
  readonly #foot = new FootView();
  readonly #eyes = new EyeView();
  readonly #orbit = new OrbitView();
  readonly #chase = new ChaseView();
  readonly #hood = new HoodView();
  readonly #roadside: RoadsideView;
  readonly #free = new FreeView();
  readonly #shake = new Shake();
  readonly #blend = new Blend();
  readonly #pose = new Pose();
  readonly #old = new Pose();
  readonly #focus = new Vector3();
  readonly #ray = { origin: new Vector3(), direction: new Vector3() };
  #boom: Boom | null = null;
  #frame: ViewContext | null = null;
  #footMode: FootMode = 'follow';
  #rideMode: RideMode = 'vehicle';
  #fixed: FixedMode | null = null;
  #told: CameraMode = 'follow';
  #view: View | null = null;
  #vehicle: Vehicle | null = null;
  #shot: Shot | null = null;
  #context: Unsubscribe | null = null;
  #hidden = false;
  #fov: number;

  constructor(ctx: GameContext, render: RenderService) {
    this.#ctx = ctx;
    this.#render = render;
    this.#fov = ctx.settings.get('fov');
    const rng = ctx.rng('camera');
    this.#roadside = new RoadsideView(() => rng.next());
  }

  get #player(): PlayerService | undefined {
    return this.#ctx.services.tryGet('player');
  }

  get #input(): InputService | undefined {
    return this.#ctx.services.tryGet('input');
  }

  /* ---------------------------------------------------------------- service */

  get mode(): CameraMode {
    if (this.#fixed) return this.#fixed;
    if (this.#vehicle) return this.#rideMode;
    return this.#foot.aiming ? 'aim' : this.#footMode;
  }

  set mode(mode: CameraMode) {
    if (mode !== 'scripted') this.#endShot();
    const wasFree = this.#fixed === 'free';
    if (mode === 'follow' || mode === 'first-person') {
      this.#fixed = null;
      this.#footMode = mode;
    } else if (mode === 'vehicle' || mode === 'vehicle-close' || mode === 'vehicle-hood') {
      this.#fixed = null;
      this.#rideMode = mode;
    } else this.#fixed = mode;
    if (wasFree !== (this.#fixed === 'free')) this.#toggleFree(!wasFree);
  }

  get yaw(): number {
    return this.#angles.yaw;
  }

  get pitch(): number {
    return this.#angles.pitch;
  }

  get distance(): number {
    return 3.1 * this.#foot.zoom;
  }

  set distance(metres: number) {
    this.#foot.zoom = clamp(metres / 3.1, 0.5, 2.5);
  }

  get reach(): number {
    return this.#boom?.reach ?? 0;
  }

  lookTo(yaw: number, pitch = -0.1): void {
    this.#angles.yaw = yaw;
    this.#angles.pitch = pitch;
    this.#cut();
  }

  aimRay(): { origin: Point3; direction: Point3 } {
    const { camera } = this.#render;
    this.#ray.origin.copy(camera.position);
    this.#ray.direction.set(0, 0, -1).applyQuaternion(camera.quaternion);
    return this.#ray;
  }

  shake(strength: number, seconds?: number): void {
    this.#shake.add(strength, seconds);
  }

  async shot(opts: ShotOptions): Promise<void> {
    this.#shot?.stop();
    const shot = (this.#shot = new Shot(opts));
    this.mode = 'scripted';
    // The first picture must not wait for the next frame of a stopped clock.
    if (!shot.update(0, this.#fov, this.#pose)) this.#shot = null;
    this.#write();
    return shot.done;
  }

  release(): void {
    this.#endShot();
    if (this.#fixed === 'free') this.#toggleFree(false);
    this.#fixed = null;
  }

  #endShot(): void {
    this.#shot?.stop();
    this.#shot = null;
  }

  settingsChanged(): void {
    this.#fov = this.#ctx.settings.get('fov');
  }

  /* ---------------------------------------------------------------- the frame */

  update(dt: number): void {
    if (this.#fixed === 'scripted') {
      if (!this.#shot) return this.#announce();
      if (!this.#shot.update(dt, this.#fov, this.#pose)) this.#shot = null;
      this.#hide(false);
      this.#write();
      return this.#announce();
    }
    const player = this.#player, input = this.#input;
    if (this.#fixed === 'free') {
      this.#free.update(input, this.#angles, input?.look ?? NO_LOOK, this.#fov, dt, this.#pose);
      this.#write();
      return this.#announce();
    }
    // Before the player has a place there is nothing to look at.
    if (!player || (player.position.x === 0 && player.position.z === 0 && player.position.y === 0)) return;
    this.#vehicle = player.vehicle;
    if (input) this.#keys(input, player);

    const view = this.#choose(), boom = this.#boomFor();
    if (!boom) return;
    const at = this.#vehicle?.position ?? player.character.position;
    if (this.#focus.distanceTo(at as Vector3) > JUMP_CUT) this.#cut();
    this.#focus.set(at.x, at.y, at.z);
    const v = (this.#frame ??= { ctx: this.#ctx, angles: this.#angles, input, player, vehicle: null, carrier: null, boom, look: NO_LOOK, fov: 0, dt: 0, back: false });
    v.input = input;
    v.vehicle = this.#vehicle;
    v.carrier = player.carrier ?? null;
    v.look = input?.look ?? NO_LOOK;
    v.fov = this.#fov;
    v.dt = dt;
    v.back = input?.down('look-back') ?? false;
    const { camera } = this.#render;
    this.#old.position.copy(camera.position);
    this.#old.quaternion.copy(camera.quaternion);
    this.#old.fov = camera.fov;
    const changed = view !== this.#view, known = this.#view !== null;
    if (changed) view.reset();
    this.#view = view;
    if (!view.update(v, this.#pose)) return;
    if (changed) {
      // Cuts for television cameras, a short glide for everything else.
      if (known && view !== this.#roadside && this.#old.position.distanceTo(this.#pose.position) < 60) this.#blend.start(this.#old, this.#pose, view.hidesPlayer ? 0.25 : 0.5);
      else this.#blend.stop();
    }
    if (this.#blend.active) {
      this.#blend.apply(this.#pose, dt);
      const root = this.#ray.origin.set(at.x, at.y + 1.3, at.z);
      if (boom.pull(root, this.#pose.position)) this.#blend.stop();
    }
    this.#hide(view.hidesPlayer === true || (!this.#vehicle && view !== this.#roadside && this.#pose.position.distanceTo(this.#ray.origin.set(at.x, at.y + 1.5, at.z)) < HEAD));
    this.#shake.hum = this.#vehicle ? clamp((Math.abs(this.#vehicle.speed) - 38) / 60, 0, 1) : 0;
    this.#shake.apply(this.#pose.position, this.#pose.quaternion, dt);
    this.#write();
    this.#announce();
  }

  #keys(input: InputService, player: PlayerService): void {
    if (input.pressed('camera')) {
      if (this.#fixed === 'orbit' || this.#fixed === 'cinematic') this.#fixed = null;
      else if (this.#vehicle) this.#rideMode = RIDE[(RIDE.indexOf(this.#rideMode) + 1) % RIDE.length]!;
      else this.#footMode = this.#footMode === 'follow' ? 'first-person' : 'follow';
    }
    if (this.#vehicle) this.#chase.zoom = settleZoom(this.#chase.zoom, input);
    if (this.#fixed === 'orbit') this.#orbit.zoom = settleZoom(this.#orbit.zoom, input);
    const armed = this.#ctx.services.tryGet('combat')?.current;
    this.#foot.aiming = this.#fixed === 'aim' || (player.mode === 'foot' && armed != null && armed.def.kind !== 'melee' && input.down('aim'));
  }

  #choose(): View {
    if (this.#fixed === 'orbit') return this.#orbit;
    if (this.#fixed === 'cinematic') return this.#roadside;
    if (!this.#vehicle) return this.#footMode === 'first-person' && this.#fixed !== 'aim' ? this.#eyes : this.#foot;
    if (this.#rideMode === 'cinematic') return this.#roadside;
    if (this.#rideMode === 'vehicle-hood') return this.#hood;
    this.#chase.close = this.#rideMode === 'vehicle-close';
    return this.#chase;
  }

  #boomFor(): Boom | null {
    const physics = this.#ctx.services.tryGet('physics');
    if (!this.#boom && physics) this.#boom = new Boom(physics, () => this.#ctx.services.tryGet('world'));
    if (this.#boom) {
      // Distance from the eye to the corner of the picture on the near plane.
      const { near, fov, aspect } = this.#render.camera, t = Math.tan((fov * Math.PI) / 360);
      this.#boom.radius = clamp(near * Math.sqrt(1 + t * t * (1 + aspect * aspect)) + 0.03, 0.17, 0.32);
    }
    return this.#boom;
  }

  /** Forgets everything that smooths. */
  #cut(): void {
    this.#boom?.reset();
    this.#view?.reset();
    this.#blend.stop();
  }

  #hide(hide: boolean): void {
    if (hide === this.#hidden) return;
    this.#hidden = hide;
    const character = this.#player?.character;
    if (character) character.visible = !hide;
  }

  #toggleFree(on: boolean): void {
    this.#context?.();
    this.#context = on ? (this.#input?.push('free') ?? null) : null;
    const world = this.#ctx.services.tryGet('world'), player = this.#player;
    if (on) {
      const { camera } = this.#render, d = viewDirection(0, 0, this.#ray.direction).set(0, 0, -1).applyQuaternion(camera.quaternion);
      this.#old.position.copy(camera.position);
      this.#free.start(this.#old);
      this.#angles.yaw = Math.atan2(-d.x, -d.z);
      this.#angles.pitch = Math.asin(clamp(d.y, -1, 1));
      this.#hide(false);
      world?.setFocus(() => this.#free.position);
    } else {
      this.#cut();
      this.#view = null;
      if (player) world?.setFocus(() => player.position);
    }
  }

  #write(): void {
    const { camera } = this.#render, p = this.#pose;
    if (!Number.isFinite(p.position.x + p.position.y + p.position.z + p.quaternion.w)) return;
    camera.position.copy(p.position);
    camera.quaternion.copy(p.quaternion);
    if (Math.abs(camera.fov - p.fov) > 0.01) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  #announce(): void {
    const { mode } = this;
    if (mode === this.#told) return;
    this.#told = mode;
    this.#ctx.events.emit('camera:mode', { mode });
  }

  dispose(): void {
    this.release();
    this.#hide(false);
  }
}
