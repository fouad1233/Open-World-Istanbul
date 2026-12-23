import type RAPIER from '@dimforge/rapier3d-compat';
import type { Point3, WorldService } from '@contracts';

/** The part of the world service the net reads. */
export type GroundInfo = Pick<WorldService, 'surfaceHeight' | 'groundHeight' | 'isWater' | 'waterDepth' | 'isReady'>;

export interface NetBody {
  readonly body: RAPIER.RigidBody;
  readonly underground: boolean;
  /** Last place where the body was fine. */
  readonly home: Point3;
  /** Put back over a tile that is not there yet; sleeps until it is. */
  waiting: boolean;
}

/** Every body is looked at about twice a second, spread over the steps. */
const STEPS_PER_ROUND = 30;
/** Metres below the ground before a falling body counts as lost. */
const MARGIN = 4;
/** Sinking things may go a little into the sea bed; deeper means there is no bed. */
const BED_MARGIN = 15;
/** The deepest tunnel, the Eurasia tunnel, lies 106 m below the sea. */
const DEEPEST = -150;
const FALLING = -2;

/**
 * Catches bodies that fall through the world: a tile that is not loaded yet, a gap between two meshes, a car
 * squeezed through the ground by a crash. They go back on the surface at rest instead of falling forever.
 */
export class SafetyNet {
  rescued = 0;
  readonly #hasFloor: (body: RAPIER.RigidBody, at: Point3) => boolean;
  #cursor = 0;
  readonly #p: Point3 = { x: 0, y: 0, z: 0 };
  readonly #v: Point3 = { x: 0, y: 0, z: 0 };

  /** `hasFloor`: is there anything below the point that the body would land on? */
  constructor(hasFloor: (body: RAPIER.RigidBody, at: Point3) => boolean) {
    this.#hasFloor = hasFloor;
  }

  check(bodies: readonly NetBody[], ground: GroundInfo | undefined): void {
    const count = Math.min(bodies.length, Math.ceil(bodies.length / STEPS_PER_ROUND));
    for (let i = 0; i < count; i++) {
      this.#cursor = (this.#cursor + 1) % bodies.length;
      this.#checkOne(bodies[this.#cursor]!, ground);
    }
  }

  #checkOne(item: NetBody, ground: GroundInfo | undefined): void {
    const { body, underground, home } = item;
    if (!body.isDynamic() || !body.isEnabled()) return;
    if (item.waiting && (!ground || ground.isReady(home.x, home.z, 8))) {
      item.waiting = false;
      body.wakeUp();
    }
    if (body.isSleeping()) return;
    const p = body.translation(this.#p), v = body.linvel(this.#v);
    if (!Number.isFinite(p.x + p.y + p.z + v.x + v.y + v.z)) return this.#rescue(item, home, ground);
    if (p.y > this.#lowest(p, underground, ground) || v.y > FALLING) {
      if (v.y > FALLING) [home.x, home.y, home.z] = [p.x, p.y, p.z];
      return;
    }
    // Interiors, stations and basements lie below the terrain on purpose.
    if (!this.#hasFloor(body, p)) this.#rescue(item, underground ? home : p, ground);
  }

  #lowest(p: Point3, underground: boolean, ground: GroundInfo | undefined): number {
    if (underground || !ground) return DEEPEST;
    return ground.isWater(p.x, p.z) ? -ground.waterDepth(p.x, p.z) - BED_MARGIN : ground.groundHeight(p.x, p.z) - MARGIN;
  }

  #rescue(item: NetBody, to: Point3, ground: GroundInfo | undefined): void {
    this.rescued++;
    const { body, underground, home } = item, { x, z } = to;
    let y = home.y;
    if (ground && !underground) {
      // Not onto the deck of a bridge the body was driving under.
      y = Math.max(ground.groundHeight(x, z), ground.surfaceHeight(x, z, home.y + 2));
      if (ground.isWater(x, z)) y = Math.max(y, 0);
    }
    const q = body.rotation(), turn = Math.hypot(q.y, q.w);
    body.setTranslation({ x, y: y + 1, z }, true);
    body.setRotation(turn > 1e-3 ? { x: 0, y: q.y / turn, z: 0, w: q.w / turn } : { x: 0, y: 0, z: 0, w: 1 }, true);
    body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    [home.x, home.y, home.z] = [x, y, z];
    if (ground && !ground.isReady(x, z, 8)) {
      item.waiting = true;
      body.sleep();
    }
  }
}
