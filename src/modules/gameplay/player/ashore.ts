/** Where the sea is for a body, and how somebody in it gets out: looks for the edge and tells the player what to press. */
import type { GameContext, InputService, Point3, WorldService } from '@contracts';
import type { Ledge } from './body/ledge.ts';
import type { Walker } from './body/walker.ts';
import { around, besides, findWayOut, isNearWall } from './body/way-out.ts';
import type { Intent } from './intent.ts';

/** The map knows the sea in squares of a metre, walls stand exactly on its edge: water this near counts for a body below the water line. */
const BESIDE = 0.75;
/** Ground this deep is the bed of the sea, also where the map shows a pier or a house on piles above it; the few cuttings inland lie further from the water. */
const BED = -0.25, OFFSHORE = [4, 8, 12];
/** Seconds beside a wall before the player is told how to get out, and how often at most. */
const LOST = 1.6, HINTS = 3;
/** Seconds for which one press of the jump button looks for a way out. */
const SEEK = 0.4;

/** Is a body at this place in the water, or would it be if it were deep enough? */
function atSea(world: WorldService, { x, y, z }: Readonly<Point3>): boolean {
  if (world.isWater(x, z)) return true;
  if (y > BED) return false;
  if (wetWithin(world, x, z, BESIDE)) return true;
  const bed = world.groundHeight(x, z);
  // A room below the level of the sea has a floor of its own.
  if (bed > BED || world.surfaceHeight(x, z, y + 0.5) > bed + 0.3) return false;
  return world.groundAt(x, z).id === 'pier' || OFFSHORE.some((r) => wetWithin(world, x, z, r));
}

/** Is there water in one of eight directions, `r` metres away? */
function wetWithin(world: WorldService, x: number, z: number, r: number): boolean {
  for (let k = 0; k < 8; k++) if (world.isWater(x + Math.sin((k * Math.PI) / 4) * r, z + Math.cos((k * Math.PI) / 4) * r)) return true;
  return false;
}

export class Ashore {
  readonly #ctx: GameContext;
  readonly #input: InputService;
  readonly #walker: Walker;
  readonly #intent: Intent;
  /** Counts the directions looked into: one per step. */
  #looks = 0;
  #seek = 0;
  /** Seconds beside something one could climb. */
  #lost = 0;
  #told = 0;

  constructor(ctx: GameContext, input: InputService, walker: Walker, intent: Intent) {
    this.#ctx = ctx;
    this.#input = input;
    this.#walker = walker;
    this.#intent = intent;
  }

  /** Height of the water here. */
  get surface(): number {
    const { x, z } = this.#walker.position;
    return this.#ctx.services.tryGet('water')?.heightAt(x, z) ?? 0;
  }

  get atSea(): boolean {
    const world = this.#ctx.services.tryGet('world');
    return !!world && atSea(world, this.#walker.position);
  }

  /** Lowest place for the feet, where the map knows it; beside a wall and under a pier only the bodies there do. */
  get bed(): number {
    const { x, z } = this.#walker.position, world = this.#ctx.services.tryGet('world');
    return world?.isWater(x, z) ? -world.waterDepth(x, z) : -Infinity;
  }

  /** Water above the feet; negative = dry. */
  get depth(): number {
    const { position: p, probe } = this.#walker;
    return p.y > 3 || !this.atSea || probe.physics.isUnderground(probe.body) ? -1 : this.surface - p.y;
  }

  /** Just fell in. */
  begin(): void {
    this.#lost = 0;
  }

  /** Swimming against a wall is enough; with the jump button the way out may be on any side. `push` = how far the stick is moved. */
  find(dt: number, yaw: number, push: number, surface: number): Ledge | null {
    const w = this.#walker, i = this.#intent;
    this.#seek = i.wantsJump ? SEEK : this.#seek - dt;
    const swims = push > 0.3, seeks = this.#seek > 0 || i.jumpHeld;
    if ((!swims && !seeks) || !isNearWall(w)) return null;
    // Both at once: every other look goes where the stick points.
    const n = this.#looks++, ahead = swims && (!seeks || n % 2 === 1), k = swims && seeks ? n >> 1 : n;
    const ledge = findWayOut(w, ahead ? besides(Math.atan2(-i.x, -i.z), k) : around(yaw, k), surface);
    if (!ledge) return null;
    i.takeJump();
    this.#seek = 0;
    // Who has done it once knows how.
    this.#told = HINTS;
    return ledge;
  }

  /** For somebody who floats beside a quay and does not know how to get up. */
  tell(dt: number, yaw: number, surface: number): void {
    if (this.#told >= HINTS) return;
    if ((this.#lost = isNearWall(this.#walker) ? this.#lost + dt : 0) < LOST) return;
    if (!findWayOut(this.#walker, around(yaw, this.#looks++), surface)) return;
    this.#lost = -12;
    this.#told++;
    this.#ctx.events.emit('ui:help', {
      text: this.#input.device === 'touch'
        ? { tr: 'Çıkmak için kıyıya doğru yüz ya da Yukarı düğmesine bas.', en: 'To get out, swim against the shore or press Up.' }
        : { tr: 'Çıkmak için kıyıya doğru yüz ya da {jump} tuşuna bas.', en: 'To get out, swim against the shore or press {jump}.' },
      seconds: 5,
    });
  }
}
