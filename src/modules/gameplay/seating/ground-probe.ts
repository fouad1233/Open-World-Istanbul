import type { GameContext, PhysicsLayer } from '@contracts';
import type { Probe } from './exits.ts';

const FLOORS: readonly PhysicsLayer[] = ['terrain', 'static', 'vehicle', 'tunnel'];
const WALLS: readonly PhysicsLayer[] = ['static', 'vehicle', 'prop', 'tunnel'];
const DOWN = { x: 0, y: -1, z: 0 };
/** Radius of a person who squeezes past a table. */
const BODY = 0.22;

/** Asks the world and the physics about floors, tables and water around a seat. */
export class GroundProbe {
  readonly #ctx: GameContext;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  /** Highest surface under `yMax`; decks and rooms are known to the physics only. Null over open water. */
  floor(x: number, z: number, yMax: number): number | null {
    const world = this.#ctx.services.tryGet('world');
    const hit = this.#ctx.services.tryGet('physics')?.raycast({ x, y: yMax, z }, DOWN, 3, { layers: FLOORS });
    const ground = world?.surfaceHeight(x, z, yMax) ?? -Infinity;
    const y = Math.max(hit ? hit.point[1] : -Infinity, ground);
    if (y === -Infinity || (y <= ground + 0.01 && y < 0.3 && world?.isWater(x, z))) return null;
    return y;
  }

  /** Free places on about the same level as `level`. */
  around(level: number): Probe {
    const physics = this.#ctx.services.tryGet('physics');
    return (x, z) => {
      const y = this.floor(x, z, level + 0.7);
      if (y === null || Math.abs(y - level) > 0.65) return null;
      for (const h of [0.5, 1.2]) if (physics?.overlapSphere({ x, y: y + h, z }, BODY, WALLS).length) return null;
      return y;
    };
  }
}
