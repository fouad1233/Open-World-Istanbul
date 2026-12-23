import type RAPIER from '@dimforge/rapier3d-compat';
import type { AnimationId, CharacterHandle, EntityRef, GameContext, PhysicsService, Point3, Vehicle, WorldService } from '@contracts';
import { damp } from '@core';
import { rotate, type Walker } from '../body/walker.ts';
import { chooseClip, stepLength, type Motion } from '../gait.ts';

/** How fast the picture catches up after a step of the stairs, per second. */
const STEP_BLEND = 19;

/**
 * The visible body: smooth between two fixed steps, smooth over stairs, glued to the deck of what carries it, with the right
 * clip and the sound of its feet.
 */
export class Presence {
  /** What everybody sees; `player.position`. */
  readonly position: Point3 = { x: 0, y: 0, z: 0 };
  readonly #ctx: GameContext;
  readonly #physics: PhysicsService;
  readonly #walker: Walker;
  readonly #last: Point3 = { x: 0, y: 0, z: 0 };
  readonly #lastLocal: Point3 = { x: 0, y: 0, z: 0 };
  readonly #mix: Point3 = { x: 0, y: 0, z: 0 };
  #carrier: RAPIER.RigidBody | null = null;
  #offset = 0;
  #way = 0;
  /** Last clip and rate this class asked for; others may play something in between. */
  #clip: AnimationId | null = null;
  #rate = 1;

  constructor(ctx: GameContext, physics: PhysicsService, walker: Walker) {
    this.#ctx = ctx;
    this.#physics = physics;
    this.#walker = walker;
  }

  /** Before a fixed step moves the body. */
  keep(): void {
    const w = this.#walker;
    Object.assign(this.#last, w.position);
    Object.assign(this.#lastLocal, w.local);
    this.#carrier = w.carrier;
  }

  /** After the physics step: a sudden change of height on foot is a stair, not a jump. */
  settle(wasGrounded: boolean): void {
    const w = this.#walker, on = w.carrier && w.carrier === this.#carrier, a = on ? this.#lastLocal : this.#last, b = on ? w.local : w.position, n = w.normal;
    if (!wasGrounded || !w.grounded || (w.carrier !== this.#carrier)) return;
    const slope = on ? 0 : -(n.x * (b.x - a.x) + n.z * (b.z - a.z)) / Math.max(0.3, n.y), jump = b.y - a.y - slope;
    if (Math.abs(jump) > 0.02 && Math.abs(jump) < 0.6) this.#offset -= jump;
  }

  /** Without interpolation, after a teleport. */
  snap(): void {
    this.keep();
    this.#offset = 0;
    Object.assign(this.position, this.#walker.position);
  }

  /** Between the last two fixed steps. */
  move(alpha: number, dt: number): void {
    const w = this.#walker, out = this.position, root = this.#deck();
    this.#offset = damp(this.#offset, 0, STEP_BLEND, dt);
    if (root && w.carrier === this.#carrier) {
      // In the frame of the deck and then through the picture of the vehicle: no trembling at any speed.
      const a = this.#lastLocal, b = w.local, m = this.#mix;
      m.x = a.x + (b.x - a.x) * alpha;
      m.y = a.y + (b.y - a.y) * alpha;
      m.z = a.z + (b.z - a.z) * alpha;
      rotate(m, root.quaternion, out);
      out.x += root.position.x;
      out.y += root.position.y;
      out.z += root.position.z;
    } else {
      const a = this.#last, b = w.position;
      out.x = a.x + (b.x - a.x) * alpha;
      out.y = a.y + (b.y - a.y) * alpha;
      out.z = a.z + (b.z - a.z) * alpha;
    }
    out.y += this.#offset;
  }

  get carrier(): EntityRef | null {
    const { groundCollider: c, carrier } = this.#walker;
    return carrier && c?.isValid() ? this.#physics.ownerOf(c) : null;
  }

  #deck(): Vehicle['model']['root'] | null {
    const owner = this.carrier;
    return owner?.kind === 'vehicle' ? (owner as Vehicle).model.root : null;
  }

  /** Clip and footsteps for legs that move by themselves. */
  animate(handle: CharacterHandle, m: Motion, dt: number, world: WorldService | undefined): void {
    const { id, rate } = chooseClip(m, handle.animation);
    this.play(handle, id, rate);
    if (!m.grounded || m.speed < 0.4) {
      this.#way = Math.min(this.#way, 0.4);
      return;
    }
    this.#way += (m.speed * dt) / stepLength(m.speed, m.crouched);
    if (this.#way < 1) return;
    this.#way -= 1;
    const { x, y, z } = this.position;
    this.#ctx.events.emit('player:footstep', { surface: this.surface(world), position: [x, y, z], running: m.speed > 2.4 });
  }

  /** Asks for a clip once; repeats only when it has to change. True when it did. */
  play(handle: CharacterHandle, id: AnimationId, rate = 1, once = false, cut = false): boolean {
    if (id === this.#clip && Math.abs(rate - this.#rate) < 0.03) return false;
    const same = id === this.#clip;
    this.#clip = id;
    this.#rate = rate;
    handle.play(id, { speed: rate, fade: cut ? 0 : same ? undefined : id === 'fall' ? 0.25 : 0.14, once });
    return true;
  }

  /** Somebody else has given the body a clip: ask again next time. */
  forget(): void {
    this.#clip = null;
  }

  surface(world: WorldService | undefined): string {
    if (this.#walker.carrier) return 'metal';
    const { x, y, z } = this.position;
    if (!world) return 'asphalt';
    // On stairs, decks and roofs the map does not know what is underfoot.
    return Math.abs(world.surfaceHeight(x, z, y + 0.5) - y) < 0.35 ? world.surfaceType(x, z) : 'concrete';
  }
}
