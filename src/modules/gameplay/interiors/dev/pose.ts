import type { GameContext } from '@contracts';
import type { Interiors } from '../interiors.ts';

/**
 * Development: `?interior=home-cihangir` starts in that room, `?room=x,y,z,yaw,pitch` (room metres, degrees) nails the camera
 * to a place for pictures.
 */
export class DevPose {
  readonly #interiors: Interiors;
  readonly #ctx: GameContext;
  readonly #pose: number[] | null;

  constructor(ctx: GameContext, interiors: Interiors) {
    this.#ctx = ctx;
    this.#interiors = interiors;
    this.#pose = ctx.params.get('room')?.split(',').map(Number) ?? null;
    const id = ctx.params.get('interior');
    if (id) void interiors.enter(id);
  }

  lateUpdate(): void {
    const { room } = this.#interiors;
    if (!this.#pose || !room) return;
    const [x = 0, y = 1.65, z = 0, yaw = 0, pitch = 0] = this.#pose, { camera } = this.#ctx.services.get('render');
    camera.position.set(...room.frame.toWorld([x, y, z]));
    camera.rotation.set((pitch * Math.PI) / 180, (yaw * Math.PI) / 180 + room.frame.yaw, 0, 'YXZ');
    camera.updateMatrixWorld();
  }
}
