import type { GameContext, Npc } from '@contracts';
import type { WorldItem, WorldItems } from '../world-items.ts';

const THINK = 1;
/** Litter lies for a while before somebody comes for it. */
const OLD = 75, SEARCH = 45, REACH = 1.3, GIVE_UP = 40;
/** Nobody sees it here: the cleaners have been. */
const UNSEEN = 90;
const SWEEP_SECONDS = 2.2;
const isCleaner = (id: string, tags?: Iterable<string>): boolean => /clean|sweep/.test(id) || [...(tags ?? [])].some((t) => /clean|sweep/.test(t));

interface Job {
  npc: Npc;
  item: WorldItem;
  seconds: number;
  /** Seconds the broom still moves; 0 = on the way. */
  sweeping: number;
}

/** The street is clean again after a while: far away at once, nearby by a street cleaner if one of them is around. */
export class Cleaner {
  readonly #ctx: GameContext;
  readonly #items: WorldItems;
  #job: Job | null = null;
  #wait = 0;

  constructor(ctx: GameContext, items: WorldItems) {
    this.#ctx = ctx;
    this.#items = items;
  }

  update(dt: number): void {
    if ((this.#wait -= dt) > 0) return;
    this.#wait = THINK;
    if (this.#job) this.#work(this.#job);
    const { x, z } = this.#ctx.services.get('player').position;
    let near: WorldItem | null = null;
    for (const item of this.#items.all) {
      if (!item.trash || item.state !== 'resting' || item.age < OLD) continue;
      const d = Math.hypot(item.x - x, item.z - z);
      if (d > UNSEEN) this.#items.remove(item);
      else if (d < SEARCH) near ??= item;
    }
    if (near && !this.#job) this.#send(near);
  }

  #send(item: WorldItem): void {
    const npcs = this.#ctx.services.tryGet('npcs');
    let best: Npc | null = null, bestD2 = SEARCH ** 2;
    for (const npc of npcs?.all ?? []) {
      const d2 = (npc.position.x - item.x) ** 2 + (npc.position.z - item.z) ** 2;
      if (d2 < bestD2 && npc.alive && isCleaner(npc.archetype, npc.tags)) [best, bestD2] = [npc, d2];
    }
    if (!best) return;
    best.command({ type: 'goto', to: [item.x, item.y - item.look.half.y, item.z], speed: 'walk' });
    this.#job = { npc: best, item, seconds: 0, sweeping: 0 };
  }

  #work(job: Job): void {
    const { npc, item } = job;
    job.seconds += THINK;
    if (!npc.alive || !this.#items.all.has(item) || job.seconds > GIVE_UP) return this.#finish(job);
    if (job.sweeping > 0) {
      if ((job.sweeping -= THINK) > 0) return;
      this.#items.remove(item);
      return this.#finish(job);
    }
    if (Math.hypot(npc.position.x - item.x, npc.position.z - item.z) > REACH) return;
    npc.command({ type: 'animate', animation: 'sweep', seconds: SWEEP_SECONDS });
    job.sweeping = SWEEP_SECONDS;
  }

  #finish(job: Job): void {
    if (job.npc.alive) job.npc.release();
    this.#job = null;
  }

  dispose(): void {
    if (this.#job) this.#finish(this.#job);
  }
}
