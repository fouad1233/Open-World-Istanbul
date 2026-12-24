import type { ColliderShape, GameContext, Interactable, Npc, Unsubscribe } from '@contracts';
import type { ActivityDef, ActivityModel, ActivityPlace } from '@contracts/ext/activities.ts';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import '@contracts/ext/interaction.ts';
import '@contracts/ext/inventory.ts';
import { buildModel } from '@kit/model/index.ts';
import type { Runner } from './runner.ts';
import { settle } from './settle.ts';
import { place, spotOf, toWorld, type Spot } from './stage.ts';

/** Metres at which table and host appear and disappear. */
const NEAR = 110, FAR = 150;

interface Site {
  def: ActivityDef;
  place: ActivityPlace;
  spot: Spot;
  /** The ground is exact only when its tile has arrived. */
  settled: boolean;
  model: ActivityModel | null;
  host: Npc | null;
  offer: Unsubscribe | null;
  solid: Unsubscribe | null;
}

/** Where activities stand in the city: table, host, prompt, blip. */
export class Sites {
  readonly #ctx: GameContext;
  readonly #runner: Runner;
  readonly #sites: Site[] = [];
  readonly #offs: Unsubscribe[] = [];
  readonly #solid = new Map<string, readonly ColliderShape[]>();
  #next = 0;
  /** Lent to the nearest free spot (`fishing`) or the tool in the hand. */
  #loose: { off: Unsubscribe; key: string } | null = null;

  constructor(ctx: GameContext, runner: Runner) {
    this.#ctx = ctx;
    this.#runner = runner;
    runner.nearest = (def) => this.#nearest(def);
  }

  get shown(): number {
    return this.#sites.filter((s) => s.offer).length;
  }

  add(def: ActivityDef): void {
    const { services } = this.#ctx, world = services.tryGet('world'), map = services.tryGet('map');
    for (const p of def.places ?? []) {
      if (!world) return;
      const { x, z } = world.toLocal(p.at), site: Site = { def, place: p, spot: spotOf({ x, y: world.surfaceHeight(x, z), z }, p.headingDeg), settled: false, model: null, host: null, offer: null, solid: null };
      this.#sites.push(site);
      if (map) this.#offs.push(map.addBlip({ position: site.spot, icon: 'friend', color: '#f3d06b', label: p.name ?? def.title, show: 'map' }));
    }
  }

  #nearest(def: ActivityDef): { spot: Spot; host: Npc | null } | null {
    const p = this.#ctx.services.get('player').position;
    let best: Site | null = null, reach = 60;
    for (const s of this.#sites) {
      const d = Math.hypot(s.spot.x - p.x, s.spot.z - p.z);
      if (s.def === def && d < reach) [best, reach] = [s, d];
    }
    if (!best) return null;
    this.#show(best);
    return best;
  }

  update(dt: number): void {
    if ((this.#next -= dt) > 0) return;
    this.#next = 0.4;
    const { services } = this.#ctx, player = services.tryGet('player');
    if (!player) return;
    const p = player.position, inside = !!services.tryGet('interiors')?.current;
    for (const s of this.#sites) {
      const d = Math.hypot(s.spot.x - p.x, s.spot.z - p.z), busy = this.#runner.active === s.def.id && d < FAR;
      if (!s.offer && d < NEAR && !inside && this.#open(s.def)) this.#show(s);
      else if (s.offer && !busy && (d > FAR || inside || !this.#open(s.def))) this.#hide(s);
    }
    this.#lend(player.position, inside);
  }

  #open({ hours }: ActivityDef): boolean {
    const now = this.#ctx.services.tryGet('environment')?.timeOfDay;
    if (!hours || now === undefined) return true;
    const [from, to] = hours;
    return from <= to ? now >= from && now < to : now >= from || now < to;
  }

  #show(s: Site): void {
    const { services } = this.#ctx, world = services.tryGet('world'), { def, spot } = s;
    if (s.offer || !world) return;
    if (!s.settled) {
      const { x, z } = world.toLocal(s.place.at), ground = settle(world, x, z, s.place.exact);
      Object.assign(spot, ground);
      s.settled = world.isReady?.(x, z, 40) ?? true;
      if (!s.settled) return;
    }
    if (def.setup) {
      s.model = place(this.#ctx, `${def.id}/setup`, def.setup, spot);
      const shapes = this.#shapes(def);
      s.solid = shapes.length ? (services.tryGet('physics')?.addStatic(shapes, { position: [spot.x, spot.y, spot.z], yaw: spot.yaw }) ?? null) : null;
    }
    if (def.host) {
      const { archetype, at, yaw, activity, animation } = def.host, npcs = services.tryGet('npcs');
      s.host = npcs?.spawn({ archetype, position: toWorld(spot, at), yaw: spot.yaw + yaw, activity, persistent: true, tags: ['activity'] }) ?? null;
      if (animation) s.host?.command({ type: 'animate', animation });
    }
    const item: Interactable = {
      id: `activity-${def.id}`, position: spot, radius: 2.4, priority: 3, prompt: def.prompt, detail: def.title,
      enabled: () => !this.#runner.active, use: () => void this.#runner.start(def.id, { spot: s.spot, host: s.host }),
    };
    s.offer = services.tryGet('interaction')?.add(item) ?? (() => {});
  }

  /** Tables stop people, too. */
  #shapes(def: ActivityDef): readonly ColliderShape[] {
    let known = this.#solid.get(def.id);
    if (!known) this.#solid.set(def.id, (known = buildModel(def.setup!, { seed: `${def.id}/setup` }).colliders));
    return known;
  }

  #hide(s: Site): void {
    s.offer?.();
    s.model?.remove();
    s.solid?.();
    if (s.host) this.#ctx.services.tryGet('npcs')?.despawn(s.host);
    s.offer = s.model = s.host = s.solid = null;
  }

  /** Activities without a fixed place: a fishing spot nearby, or a tool in the hand. */
  #lend(at: { x: number; y: number; z: number }, inside: boolean): void {
    const { services } = this.#ctx, interaction = services.tryGet('interaction'), spots = services.tryGet('spots'), hand = services.tryGet('inventory')?.equipped;
    let found: { def: ActivityDef; spot: Spot; key: string } | null = null;
    const player = services.get('player');
    for (const def of inside || this.#runner.active ? [] : this.#runner.all.values()) {
      if (def.tool && hand === def.tool.item && (def.tool.where?.(this.#ctx) ?? true)) found = { def, spot: { ...at, yaw: player.yaw }, key: `${def.id} hand` };
      else if (def.spot && !found) {
        const free: WorldSpot | null = spots?.nearestFree(at.x, at.z, 3, (s) => s.kind === def.spot) ?? null;
        if (free) found = { def, spot: { x: free.position[0], y: free.position[1], z: free.position[2], yaw: free.yaw }, key: `${def.id} ${free.position.join()}` };
      }
    }
    if (found?.key === this.#loose?.key) return;
    this.#loose?.off();
    this.#loose = null;
    if (!found || !interaction) return;
    const { def, spot, key } = found, hands = key.endsWith('hand');
    this.#loose = { key, off: interaction.add({
      id: `activity-${def.id}-loose`, position: hands ? player.position : spot, radius: 3, priority: hands ? 1 : 2, prompt: def.prompt, enabled: () => !this.#runner.active,
      use: () => void this.#runner.start(def.id, hands ? { spot: { x: player.position.x, y: player.position.y, z: player.position.z, yaw: services.tryGet('camera')?.yaw ?? player.yaw }, host: null } : { spot, host: null }),
    }) };
  }

  dispose(): void {
    for (const s of this.#sites) this.#hide(s);
    this.#loose?.off();
    for (const off of this.#offs) off();
  }
}
