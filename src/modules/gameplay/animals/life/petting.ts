import type { GameContext, Interactable, LocalText } from '@contracts';
import '@contracts/ext/animals.ts';
import { petCat } from '../brains/cat.ts';
import { petDog } from '../brains/dog.ts';
import type { Creature } from './creature.ts';
import { likes } from './food.ts';

/** Seconds of stroking. */
const STROKE = 4.5;
const NAMES = { cat: { tr: 'Kedi', en: 'cat', object: 'Kediyi', dative: 'Kediye' }, dog: { tr: 'Köpek', en: 'dog', object: 'Köpeği', dative: 'Köpeğe' } } as const;

/** One prompt that follows the nearest friend on four legs: stroke it, or give it something it likes. */
export class Petting {
  readonly #ctx: GameContext;
  readonly #position = { x: 0, y: -1000, z: 0 };
  readonly #off: () => void;
  readonly #now: () => number;
  readonly #animals: Iterable<Creature>;
  #near: Creature | null = null;
  #item: string | null = null;
  #wait = 0;
  #busy: { left: number; end(): void } | null = null;

  constructor(ctx: GameContext, animals: Iterable<Creature>, now: () => number) {
    this.#ctx = ctx;
    this.#animals = animals;
    this.#now = now;
    const item: Interactable = { id: 'animals-pet', position: this.#position, radius: 1.7, priority: 1, prompt: () => this.#prompt(), enabled: () => this.#near !== null && !this.#busy, use: () => this.#use() };
    this.#off = ctx.services.tryGet('interaction')?.add(item) ?? ((): void => {});
  }

  update(dt: number): void {
    if (this.#busy && (this.#busy.left -= dt) <= 0) this.#stop();
    if (this.#near) Object.assign(this.#position, this.#near.position);
    if ((this.#wait -= dt) > 0) return;
    this.#wait = 0.2;
    const player = this.#ctx.services.tryGet('player');
    let best = 2.2;
    this.#near = null;
    if (!player || player.vehicle || this.#busy) return;
    for (const c of this.#animals) {
      if ((c.species !== 'cat' && c.species !== 'dog') || c.mode === 'flee' || c.mode === 'chase' || c.jump || Math.abs(c.position.y - player.position.y) > 1.7) continue;
      const d = Math.hypot(c.position.x - player.position.x, c.position.z - player.position.z);
      if (d < best) {
        best = d;
        this.#near = c;
      }
    }
    if (!this.#near) this.#position.y = -1000;
    this.#item = null;
    if (!this.#near || this.#near.full > this.#now()) return;
    for (const { item } of this.#ctx.services.tryGet('inventory')?.list() ?? []) {
      if (item.kind !== 'food' && item.kind !== 'ingredient') continue;
      if (likes(this.#near.species, item.id)) this.#item = item.id;
    }
  }

  #prompt(): LocalText {
    const n = NAMES[this.#near?.species === 'dog' ? 'dog' : 'cat'], food = this.#item && this.#ctx.services.tryGet('inventory')?.items.get(this.#item)?.name;
    return food ? { tr: `${n.dative} ver: ${food.tr}`, en: `Feed the ${n.en}: ${food.en}` } : { tr: `${n.object} sev`, en: `Pet the ${n.en}` };
  }

  #use(): void {
    const { services, events } = this.#ctx, c = this.#near, player = services.tryGet('player');
    if (!c || !player) return;
    const dx = c.position.x - player.position.x, dz = c.position.z - player.position.z, yaw = Math.atan2(-dx, -dz);
    if (this.#item && services.tryGet('inventory')?.remove(this.#item)) {
      const { x, y, z } = player.position, d = Math.hypot(dx, dz) || 1, item = this.#item;
      this.#item = null;
      services.tryGet('animals')?.feed([x + (dx / d) * 0.7, y + 0.02, z + (dz / d) * 0.7], item);
      c.friend = this.#now() + 240;
      player.character.play('pickup');
      events.emit('animal:fed', { animal: c, item });
      return;
    }
    // A cat decides for itself. The shy ones want to be fed first.
    if (c.species === 'cat' && c.trust < 0.18 && c.friend < this.#now()) {
      services.tryGet('animals')?.scare([player.position.x, player.position.y, player.position.z], 1.9);
      events.emit('ui:toast', { text: { tr: 'Ürktü, kaçtı. Yanına yiyecek bir şeyle gel.', en: 'It got scared and ran. Bring something to eat next time.' }, icon: 'info', seconds: 3 });
      return;
    }
    if (c.species === 'cat') petCat(c, STROKE);
    else petDog(c, STROKE);
    c.friend = Math.max(c.friend, this.#now() + 90);
    const body = player.beginActivity('pet', { position: [player.position.x, player.position.y, player.position.z], yaw, animation: 'pet' });
    const purr = c.species === 'cat' ? services.tryGet('audio')?.play('animal.cat-purr', { position: c.position, volume: 0.9 }) : undefined;
    this.#busy = {
      left: STROKE - 0.4,
      end: () => {
        body.end();
        purr?.stop(1.2);
      },
    };
    events.emit('animal:petted', { animal: c });
  }

  #stop(): void {
    this.#busy?.end();
    this.#busy = null;
  }

  dispose(): void {
    this.#stop();
    this.#off();
  }
}
