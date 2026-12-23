import type { GameContext, ItemDef, Unsubscribe } from '@contracts';
import '@contracts/ext/interaction.ts';
import type { SpotPlace, WorldSpot } from '@contracts/ext/spots.ts';

const SEARCH_SECONDS = 0.2, REACH = 1.9;
/** The person stands in front of the bin; its opening is an arm's length ahead. */
const AHEAD = 0.55, MOUTH = 0.95, CONTAINER_MOUTH = 1.25;

/** The big street containers take household rubbish; the small bins on the poles do not. */
export const isContainer = (spot: WorldSpot): boolean => spot.tags?.some((t) => t === 'container' || t === 'dumpster') ?? false;

/** Rubbish that fits into this bin. */
export function fitting(bag: ReadonlyArray<{ item: ItemDef; count: number }>, container: boolean): Array<{ item: ItemDef; count: number }> {
  return bag.filter(({ item, count }) => count > 0 && item.kind === 'trash' && (container || item.id !== 'garbage-bag'));
}

/** Offers the nearest bin to whoever carries rubbish, and knows where the openings of the bins are. */
export class Bins {
  readonly #ctx: GameContext;
  readonly #place: SpotPlace = { x: 0, y: -1000, z: 0, yaw: 0 };
  readonly #off: Unsubscribe;
  #bin: WorldSpot | null = null;
  #wait = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.#off = ctx.services.get('interaction').add({
      id: 'bin', position: this.#place, radius: REACH, priority: 1,
      prompt: () => {
        const list = this.#load(), n = list.reduce((sum, e) => sum + e.count, 0);
        if (list.some((e) => e.item.id === 'garbage-bag')) return { tr: 'Çöp poşetini konteynere at', en: 'Put the rubbish bag into the container' };
        return n === 1 ? { tr: `Çöpe at: ${list[0]!.item.name.tr}`, en: `Bin it: ${list[0]!.item.name.en}` } : { tr: `Çöpleri at (${n})`, en: `Bin the rubbish (${n})` };
      },
      enabled: () => this.#bin !== null && this.#load().length > 0,
      use: () => this.empty(),
    });
  }

  #load(): Array<{ item: ItemDef; count: number }> {
    return this.#bin ? fitting(this.#ctx.services.tryGet('inventory')?.list() ?? [], isContainer(this.#bin)) : [];
  }

  update(dt: number): void {
    if ((this.#wait -= dt) > 0) return;
    this.#wait = SEARCH_SECONDS;
    const { position } = this.#ctx.services.get('player'), spots = this.#ctx.services.get('spots');
    let best: WorldSpot | null = null, bestD2 = Infinity;
    const p: SpotPlace = { x: 0, y: 0, z: 0, yaw: 0 };
    for (const spot of spots.near(position.x, position.z, REACH + 0.6, 'bin')) {
      spots.place!(spot, p);
      const d2 = (p.x - position.x) ** 2 + (p.z - position.z) ** 2;
      if (d2 >= bestD2) continue;
      best = spot;
      bestD2 = d2;
      Object.assign(this.#place, p);
    }
    this.#bin = best;
    if (!best) this.#place.y = -1000;
  }

  /** Everything that fits goes in at once: nobody wants to press a key for every wrapper. */
  empty(): void {
    const { services, events } = this.#ctx, inventory = services.tryGet('inventory'), player = services.get('player');
    const list = this.#load(), { x, y, z } = this.#place;
    if (!inventory || !list.length) return;
    player.character.play('throw', { once: true, upperBody: true });
    services.tryGet('audio')?.play(list.some((e) => e.item.id === 'garbage-bag') ? 'home.garbage-bag' : 'home.bin', { position: this.#place });
    for (const { item, count } of list) {
      for (let i = 0; i < count; i++) if (inventory.remove(item.id)) events.emit('litter:thrown', { item: item.id, tidy: true, position: [x, y, z] });
    }
  }

  /** Middle of the nearest opening within `radius` of a point, for things that fly. */
  mouthNear(x: number, z: number, radius: number, item: string): { x: number; y: number; z: number; container: boolean } | null {
    const spots = this.#ctx.services.get('spots'), p: SpotPlace = { x: 0, y: 0, z: 0, yaw: 0 };
    let best: { x: number; y: number; z: number; container: boolean } | null = null, bestD2 = radius * radius;
    for (const spot of spots.near(x, z, radius + AHEAD, 'bin')) {
      const container = isContainer(spot);
      if (item === 'garbage-bag' && !container) continue;
      spots.place!(spot, p);
      const mx = p.x - Math.sin(p.yaw) * AHEAD, mz = p.z - Math.cos(p.yaw) * AHEAD, d2 = (mx - x) ** 2 + (mz - z) ** 2;
      if (d2 >= bestD2) continue;
      bestD2 = d2;
      best = { x: mx, y: p.y + (container ? CONTAINER_MOUTH : MOUTH), z: mz, container };
    }
    return best;
  }

  dispose(): void {
    this.#off();
  }
}
