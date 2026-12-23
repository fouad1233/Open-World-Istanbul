/** Additions of the `player` and `camera` modules. */
import type RAPIER from '@dimforge/rapier3d-compat';
import type { EntityRef } from '../entities.ts';
import type { Vec3 } from '../common.ts';

declare module '../player.ts' {
  interface PlayerService {
    /** Kinematic capsule on the `character` layer. Tunnels call `physics.setUnderground(player.body, true)`. */
    readonly body?: RAPIER.RigidBody;
    /** What the player stands on when it moves: ferry, train, lift, roof of a car. */
    readonly carrier?: EntityRef | null;
    readonly grounded?: boolean;
    readonly crouching?: boolean;
    /** The body keeps looking where the camera looks: aiming, fighting. The player walks sideways then. */
    faceCamera?(on: boolean): void;
    /** Throws the player off their feet: explosions, trains, a fist. Metres per second. */
    knock?(velocity: Vec3): void;
  }
  interface CameraService {
    /** Turns the view, for a spawn or after a cutscene. */
    lookTo?(yaw: number, pitch?: number): void;
    /** Metres; the wish of the player on foot, changed with the wheel. */
    distance?: number;
  }
}

declare module '../vehicles.ts' {
  interface Vehicle {
    /**
     * Rotation of the picture, changes together with `position`. `model.root` follows only after all updates,
     * so whoever stands on a vehicle or films it reads this.
     */
    readonly turn?: { readonly x: number; readonly y: number; readonly z: number; readonly w: number };
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    'player:jumped': { position: Vec3 };
    /** Metres per second downwards at the moment of touching the ground. */
    'player:landed': { position: Vec3; speed: number; surface: string };
    /** Into or out of the water. */
    'player:water': { inside: boolean; position: Vec3; speed: number };
    'player:parachute': { open: boolean };
    /** Walks to the door, opens it, pulls somebody out; ends with `vehicle:entered` or with `cancelled`. */
    'player:boarding': { phase: 'walk' | 'steal' | 'enter' | 'cancelled' };
    'camera:mode': { mode: string };
  }
}
