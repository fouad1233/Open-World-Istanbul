import type { GameContext } from '@contracts';
import type { Collectible, CollectibleKind, CollectibleService } from '@contracts/ext/collectibles.ts';
import { catalogue, HINT_PRICE, REWARDS, TOTAL, type Item } from './catalogue.ts';

export interface Thing extends Collectible { item: Item }

/** What there is, what has been found, what is marked on the map. */
export class Collection implements CollectibleService {
  all: Thing[] = [];
  /** Bought hints that have not been used yet. */
  readonly marked = new Set<string>();
  /** Told when the list, the finds or the marks change. */
  onChange: () => void = () => {};
  readonly #ctx: GameContext;
  readonly #found = new Set<string>();

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  rebuild(): void {
    const world = this.#ctx.services.get('world');
    this.all = catalogue(world.districts.values(), this.#found).map((item): Thing => {
      const { x, z } = world.toLocal(item.at);
      return { id: item.id, kind: item.kind, hint: item.hint, item, position: { x, y: world.groundHeight(x, z) + item.y, z } };
    });
    this.onChange();
  }

  has(id: string): boolean {
    return this.#found.has(id);
  }

  total(kind: CollectibleKind): number {
    return Math.min(TOTAL[kind], this.all.filter((t) => t.kind === kind).length);
  }

  found(kind: CollectibleKind): number {
    return this.all.filter((t) => t.kind === kind && this.#found.has(t.id)).length;
  }

  take(thing: Thing): void {
    if (this.#found.has(thing.id)) return;
    this.#found.add(thing.id);
    this.marked.delete(thing.id);
    const { kind, id, item } = thing, found = this.found(kind), { events, services } = this.#ctx;
    events.emit('collectible:found', { kind, id, total: this.total(kind), found });
    if (item.tape) events.emit('ui:subtitle', { text: { tr: `Kaset: “${item.tape.title}”, ${item.tape.artist}`, en: `Tape: “${item.tape.title}” by ${item.tape.artist}` }, seconds: 5 });
    const reward = REWARDS[kind].find((r) => r.count === found);
    if (reward) {
      services.tryGet('economy')?.earn(reward.money, `collectible:${kind}`);
      const bag = services.tryGet('inventory');
      for (const i of reward.items ?? []) if (bag?.items.has(i)) bag.add(i);
      events.emit('ui:title', { text: reward.text, subtitle: { tr: `${found} tane buldun: ${reward.money} ₺`, en: `${found} found: ₺${reward.money}` }, style: 'success', seconds: 5 });
    }
    this.onChange();
  }

  buyHint(kind: CollectibleKind): Thing | null {
    const { services, events } = this.#ctx, p = services.get('player').position;
    let best: Thing | null = null, reach = Infinity;
    for (const t of this.all) {
      const d = Math.hypot(t.position.x - p.x, t.position.z - p.z);
      if (t.kind === kind && d < reach && !this.#found.has(t.id) && !this.marked.has(t.id)) [best, reach] = [t, d];
    }
    if (!best) return null;
    if (services.has('economy') && !services.tryGet('economy')!.spend(HINT_PRICE[kind], 'collectible:hint')) {
      events.emit('ui:toast', { text: { tr: 'İpucuna paran yetmiyor', en: 'You cannot afford the hint' }, icon: 'warning' });
      return null;
    }
    this.marked.add(best.id);
    events.emit('ui:toast', { text: { tr: `İpucu haritada: ${best.hint.tr}`, en: `Marked on the map: ${best.hint.en}` }, icon: 'map', seconds: 6 });
    this.onChange();
    return best;
  }

  save(): unknown {
    return { found: [...this.#found], marked: [...this.marked] };
  }

  load(data: unknown): void {
    const { found = [], marked = [] } = (data && typeof data === 'object' ? data : {}) as { found?: string[]; marked?: string[] };
    this.#found.clear();
    this.marked.clear();
    for (const id of found) this.#found.add(id);
    for (const id of marked) this.marked.add(id);
    this.rebuild();
  }
}
