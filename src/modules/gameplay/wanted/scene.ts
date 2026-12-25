import type { CrimeKind } from '@contracts/ext/wanted.ts';
import type { GameContext, PlayerService, Point3, Rng, Vehicle } from '@contracts';
import '@contracts/ext/player.ts';
import type { Case } from './law/case.ts';

/** What every unit is told once per frame. */
export interface Scene {
  readonly ctx: GameContext;
  readonly file: Case;
  readonly rng: Rng;
  player: PlayerService;
  vehicle: Vehicle | null;
  /** Metres per second over the ground. */
  speed: number;
  /** In a boat or swimming. */
  afloat: boolean;
  /** Off the streets: in a room. */
  indoors: boolean;
  /** A firearm in the hand. */
  armed: boolean;
  /** Officers may shoot. */
  lethal: boolean;
  /** Hands up. */
  gaveUp: boolean;
  /** Seconds of a hand on the shoulder, on foot and through a car door. */
  grab: number;
  drag: number;
  /** 0 = day, 1 = night. */
  night: number;
  crime(kind: CrimeKind, at: Point3): void;
}

/** One thing the police send. */
export interface Unit {
  readonly position: Readonly<Point3>;
  /** The player was visible at the last look. */
  sees: boolean;
  /** Finished or lost: the dispatcher forgets it. */
  done: boolean;
  update(dt: number, s: Scene): void;
  /** Nobody is wanted any more: go home, out of sight. */
  leave(): void;
  dispose(): void;
}

/** Eye of a unit. Looks three times a second, not every frame. */
export class Eye {
  sees = false;
  #wait: number;
  readonly #reach: number;
  /** Radians to each side; people see everything within seven metres. */
  readonly #half: number;

  constructor(reach: number, half: number, rng: Rng) {
    this.#reach = reach;
    this.#half = half;
    this.#wait = rng.range(0, 0.33);
  }

  look(dt: number, s: Scene, at: Readonly<Point3>, height: number, yaw: number, not?: { readonly kind: string; readonly id: number }): boolean {
    if ((this.#wait -= dt) > 0) return this.sees;
    this.#wait = 0.33;
    return (this.sees = this.#look(s, at, height, yaw, not));
  }

  #look(s: Scene, at: Readonly<Point3>, height: number, yaw: number, not?: { readonly kind: string; readonly id: number }): boolean {
    if (s.indoors || s.player.mode === 'dead') return false;
    const t = s.player.position, dx = t.x - at.x, dz = t.z - at.z, flat = Math.hypot(dx, dz);
    const reach = this.#reach * (1 - s.night * 0.3) * (s.player.crouching && !s.vehicle ? 0.55 : 1) * (s.file.known ? 1 : 0.35);
    if (flat > reach) return false;
    if (flat > 7 && this.#half < Math.PI) {
      const off = Math.atan2(-dx, -dz) - yaw;
      if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > this.#half) return false;
    }
    const o = { x: at.x, y: at.y + height, z: at.z }, dy = t.y + (s.vehicle ? 1 : 1.3) - o.y, l = Math.hypot(dx, dy, dz);
    if (l < 1.5) return true;
    const hit = s.ctx.services.get('physics').raycast(o, { x: dx / l, y: dy / l, z: dz / l }, l - 0.5, { layers: ['terrain', 'static', 'tunnel'], ...(not ? { ignore: not as never } : {}) });
    return hit === null;
  }
}
