import type { CharacterHandle, GameContext, ModelData, ModelInstance, Npc, ShopType, Unsubscribe, Vec3 } from '@contracts';
import type { ShopSite } from '@contracts/ext/shops.ts';
import '@contracts/ext/spots.ts';
import { hash32 } from '@core/math/rng.ts';
import type { Standing } from './placement.ts';

/** Distance at which a seller is there, and at which the cart is drawn. */
const SELLER = 65, CART = 150;

export interface StallModel {
  key: string;
  data: ModelData;
}

/** A cart with its seller. In the morning it is pushed out, at closing time it goes home. */
export class Stall {
  readonly site: ShopSite;
  readonly #ctx: GameContext;
  readonly #type: ShopType;
  readonly #at: Standing;
  /** Null when somebody else has put the cart there: then only the seller is ours. */
  readonly #model: StallModel | null;
  #cart: ModelInstance | null = null;
  #wall: Unsubscribe | null = null;
  #npc: Npc | null = null;
  #figure: CharacterHandle | null = null;
  out = false;

  constructor(ctx: GameContext, type: ShopType, site: ShopSite, at: Standing, model: StallModel | null) {
    this.#ctx = ctx;
    this.#type = type;
    this.site = site;
    this.#at = at;
    this.#model = model;
  }

  /** A few times per second. */
  update(player: { x: number; z: number }, open: boolean): void {
    const { x, z } = this.#at, d = Math.hypot(x - player.x, z - player.z);
    this.out = open;
    this.#show(open && d < CART);
    this.#staff(open && d < SELLER);
  }

  #show(on: boolean): void {
    if (!this.#model || on === (this.#cart !== null)) return;
    const { services } = this.#ctx;
    if (!on) {
      this.#cart?.dispose();
      this.#wall?.();
      this.#cart = this.#wall = null;
      return;
    }
    const models = services.tryGet('models'), scene = services.tryGet('render')?.scene;
    if (!models || !scene) return;
    const { x, y, z, yaw } = this.#at, { key, data } = this.#model;
    this.#cart = models.instantiate(key, data);
    this.#cart.root.position.set(x, y, z);
    this.#cart.root.rotation.y = yaw;
    scene.add(this.#cart.root);
    if (data.colliders.length) this.#wall = services.tryGet('physics')?.addStatic(data.colliders, { position: [x, y, z], yaw }) ?? null;
  }

  #staff(on: boolean): void {
    if (on === (this.#npc !== null || this.#figure !== null)) return;
    const { services } = this.#ctx;
    if (!on) return this.#dismiss();
    const { x, y, z, yaw } = this.#at, back = 0.95, position: Vec3 = [x + Math.sin(yaw) * back, y, z + Math.cos(yaw) * back];
    const npcs = services.tryGet('npcs'), characters = services.tryGet('characters'), archetype = this.#type.keeper;
    // Whoever fills the streets may have sent somebody already.
    if (this.#taken(position)) return;
    if (npcs) this.#npc = npcs.spawn({ archetype, position, yaw, activity: 'sell', persistent: true, tags: ['shopkeeper', this.#type.id] });
    else if (characters?.archetypes.has(archetype)) {
      const figure = (this.#figure = characters.create(characters.randomLook(archetype, hash32(this.site.id)), { detail: 'crowd' }));
      Object.assign(figure.position, { x: position[0], y, z: position[2] });
      figure.yaw = yaw;
      figure.play('sell');
    }
  }

  #taken([x, , z]: Vec3): boolean {
    const spots = this.#ctx.services.tryGet('spots');
    return spots?.near(x, z, 0.8, 'seller').some((s) => !spots.isFree(s)) ?? false;
  }

  #dismiss(): void {
    if (this.#npc) this.#ctx.services.tryGet('npcs')?.despawn(this.#npc);
    this.#figure?.dispose();
    this.#npc = this.#figure = null;
  }

  dispose(): void {
    this.#show(false);
    this.#dismiss();
  }
}
