/** The player, the camera that follows and the input that drives both. */
import type { CharacterHandle } from './characters.ts';
import type { DamageInfo, EntityRef } from './entities.ts';
import type { Vehicle } from './vehicles.ts';
import type { Point3, Unsubscribe, Vec3 } from './common.ts';

export type PlayerMode = 'foot' | 'vehicle' | 'swim' | 'parachute' | 'activity' | 'dead';

export interface PlayerService extends EntityRef {
  readonly kind: 'player';
  readonly character: CharacterHandle;
  readonly mode: PlayerMode;
  readonly vehicle: Vehicle | null;
  health: number;
  maxHealth: number;
  armor: number;
  /** 0..1 */
  stamina: number;
  /** 0 = full, 1 = starving. Food lowers it. */
  hunger: number;
  /** Cheat switches. */
  invincible: boolean;
  /** Waits for the world, then moves the player, or the vehicle they sit in. */
  teleport(to: Vec3 | { x: number; z: number }, yaw?: number): Promise<void>;
  enterVehicle(vehicle: Vehicle, seat?: string): boolean;
  exitVehicle(): void;
  /** Hands the body to an activity: sitting, eating, fishing. `end` returns control. */
  beginActivity(id: string, pose: { position: Vec3; yaw: number; animation: string; hold?: string }): { end(): void };
  /** Stops movement input while a menu, a dialogue or a cutscene runs. */
  lock(reason: string): Unsubscribe;
  damage(info: DamageInfo): void;
  heal(amount: number): void;
  respawn(at?: Vec3): Promise<void>;
}

export type CameraMode = 'follow' | 'first-person' | 'aim' | 'vehicle' | 'vehicle-close' | 'vehicle-hood' | 'cinematic' | 'orbit' | 'free' | 'scripted';

export interface CameraService {
  mode: CameraMode;
  /** Horizontal view direction, `rotation.y` convention. */
  readonly yaw: number;
  readonly pitch: number;
  /** World ray through the crosshair. */
  aimRay(): { origin: Point3; direction: Point3 };
  shake(strength: number, seconds?: number): void;
  /** Scripted shot; resolves at its end. */
  shot(opts: { from: Vec3; to: Vec3; lookFrom: Vec3; lookTo: Vec3; seconds: number; ease?: boolean }): Promise<void>;
  release(): void;
}

export type InputContext = 'foot' | 'car' | 'boat' | 'plane' | 'helicopter' | 'rail' | 'activity' | 'menu' | 'map' | 'free';

export type ActionId =
  | 'interact' | 'enter-exit' | 'jump' | 'sprint' | 'crouch' | 'attack' | 'aim' | 'reload' | 'next-weapon' | 'prev-weapon'
  | 'holster' | 'handbrake' | 'horn' | 'siren' | 'lights' | 'look-back' | 'camera' | 'radio-next' | 'radio-prev' | 'boost' | 'gear'
  | 'flaps' | 'map' | 'pause' | 'phone' | 'photo' | 'debug' | 'confirm' | 'cancel' | 'up' | 'down' | 'left' | 'right'
  | 'inventory' | 'emote' | 'zoom-in' | 'zoom-out' | 'skip';

export type AxisId = 'move-x' | 'move-y' | 'look-x' | 'look-y' | 'throttle' | 'brake' | 'steer' | 'pitch' | 'roll' | 'yaw' | 'collective';

export interface InputService {
  /** -1..1; keyboard, gamepad and touch merged. */
  axis(id: AxisId): number;
  down(id: ActionId): boolean;
  /** True during the first frame only. */
  pressed(id: ActionId): boolean;
  released(id: ActionId): boolean;
  readonly context: InputContext;
  /** Nested contexts: the last one pushed wins until its handle is called. */
  push(context: InputContext): Unsubscribe;
  /** Every letter typed outside text fields, for cheat codes. */
  onLetter(handler: (letter: string) => void): Unsubscribe;
  readonly device: 'keyboard' | 'gamepad' | 'touch';
  /** Key label for prompts: `E`, `A`, `Dokun`. */
  label(id: ActionId): string;
  bindings(): Record<string, readonly string[]>;
  rebind(id: ActionId | AxisId, keys: readonly string[]): void;
  /** Touch controls and tests write here. */
  inject(source: string, state: { axes?: Partial<Record<AxisId, number>>; actions?: Partial<Record<ActionId, boolean>> } | null): void;
  requestPointerLock(): void;
  releasePointerLock(): void;
}
