import type { EntityRef, GameContext, InputService, PlayerService, Vehicle } from '@contracts';
import type { Boom } from './boom.ts';
import type { Pose } from './pose.ts';

/** What the player does with the view in this frame, radians. */
export interface Look { x: number; y: number }

/** View angles shared by all views, so that a change of view keeps the direction. */
export class Angles {
  yaw = 0;
  /** Up positive. */
  pitch = -0.1;
  /** Seconds since the player last turned the view. */
  idle = 99;

  turn(look: Look, dt: number): void {
    this.idle = look.x || look.y ? 0 : this.idle + dt;
    this.yaw -= look.x;
    this.pitch = Math.max(-1.35, Math.min(1.25, this.pitch + look.y));
  }
}

export interface ViewContext {
  readonly ctx: GameContext;
  readonly input: InputService | undefined;
  readonly player: PlayerService;
  readonly vehicle: Vehicle | null;
  readonly carrier: EntityRef | null;
  readonly boom: Boom;
  readonly angles: Angles;
  readonly look: Look;
  /** Vertical opening angle from the settings, degrees. */
  readonly fov: number;
  readonly dt: number;
  /** Held button: view backwards for a moment. */
  readonly back: boolean;
}

export interface View {
  /** Fills the pose. False = nothing to show, the camera stays where it is. */
  update(v: ViewContext, out: Pose): boolean;
  /** After a cut or a teleport. */
  reset(): void;
  /** The own body would be in the way. */
  readonly hidesPlayer?: boolean;
}
