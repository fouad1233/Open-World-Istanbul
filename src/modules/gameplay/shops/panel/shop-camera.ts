import type { GameContext, Vec3 } from '@contracts';

/** Looks at the car, the coat or the haircut while the panel covers a part of the screen. */
export class ShopCamera {
  readonly #ctx: GameContext;
  #at: Vec3 | null = null;
  #last = '';

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  /** `yaw` = direction from the thing to the camera (`rotation.y`), `distance` in metres. */
  frame(p: { x: number; y: number; z: number }, yaw: number, distance: number): void {
    const camera = this.#ctx.services.tryGet('camera'), key = [p.x, p.y, p.z, yaw, distance].map((n) => n.toFixed(1)).join();
    if (!camera || key === this.#last) return;
    const tall = innerHeight > innerWidth, far = distance * (tall ? 1.5 : 1.15), sin = Math.sin(yaw), cos = Math.cos(yaw);
    const to: Vec3 = [p.x - sin * far, p.y + distance * 0.22, p.z - cos * far];
    // The panel is on the right, on a phone at the bottom: aim past the thing so that it sits in the free part.
    const side = tall ? 0 : distance * 0.34, down = tall ? distance * 0.5 : 0;
    const look: Vec3 = [p.x - cos * side, p.y - down, p.z + sin * side], from = this.#at ?? [to[0] - sin * 0.6, to[1] + 0.3, to[2] - cos * 0.6];
    this.#at = to;
    this.#last = key;
    void camera.shot({ from, to, lookFrom: look, lookTo: look, seconds: 0.9, ease: true });
  }

  release(): void {
    if (this.#at) this.#ctx.services.tryGet('camera')?.release();
    this.#at = null;
    this.#last = '';
  }
}
