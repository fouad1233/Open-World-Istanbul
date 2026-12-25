import type { GameContext, ModelInstance, Unsubscribe } from '@contracts';
import '@contracts/ext/interaction.ts';
import { buildModel } from '@kit/model/index.ts';
import type { Sprite } from 'three/webgpu';
import type { Collection, Thing } from './collection.ts';
import { DRAW, glow } from './looks.ts';

const NEAR = 130, FAR = 160;

interface Shown { thing: Thing; model: ModelInstance | null; glow: Sprite | null; prompt: Unsubscribe | null; chime: number }

/** The things near the player: model, glow, chime, picking up. */
export class Scene {
  readonly #ctx: GameContext;
  readonly #collection: Collection;
  readonly #shown = new Map<string, Shown>();
  readonly #blips = new Map<string, Unsubscribe>();
  #next = 0;
  #time = 0;
  #busy = false;

  constructor(ctx: GameContext, collection: Collection) {
    this.#ctx = ctx;
    this.#collection = collection;
  }

  get count(): number {
    return this.#shown.size;
  }

  /** The list, the finds or the marks have changed. */
  refresh(): void {
    const c = this.#collection, map = this.#ctx.services.tryGet('map');
    for (const s of [...this.#shown.values()]) if (c.has(s.thing.id) || !c.all.includes(s.thing)) this.#hide(s);
    for (const [id, off] of this.#blips) if (!c.marked.has(id)) {
      off();
      this.#blips.delete(id);
    }
    for (const t of c.all) if (c.marked.has(t.id) && !this.#blips.has(t.id) && map) this.#blips.set(t.id, map.addBlip({ position: t.position, icon: 'collectible', color: '#4aa8ff', label: t.hint, sticky: true }));
  }

  update(dt: number): void {
    const { services } = this.#ctx, player = services.tryGet('player'), c = this.#collection;
    if (!player) return;
    this.#time += dt;
    const p = player.position;
    if ((this.#next -= dt) <= 0) {
      this.#next = 0.5;
      const inside = !!services.tryGet('interiors')?.current;
      for (const t of c.all) {
        const d = Math.hypot(t.position.x - p.x, t.position.z - p.z), shown = this.#shown.get(t.id);
        if (!shown && !inside && d < NEAR && !c.has(t.id)) this.#show(t);
        else if (shown && (inside || d > FAR)) this.#hide(shown);
      }
    }
    for (const s of this.#shown.values()) {
      const { position, kind } = s.thing, d = Math.hypot(position.x - p.x, position.z - p.z);
      if (kind === 'photo') continue;
      if (s.model) {
        s.model.root.rotation.y = this.#time * 0.9;
        s.model.root.position.y = position.y + Math.sin(this.#time * 1.6) * 0.06;
      }
      if (d < 1.5 && Math.abs(position.y - p.y) < 2.4) {
        c.take(s.thing);
        break;
      }
      if (d > 32 || (s.chime -= dt) > 0) continue;
      s.chime = 3.5 + (d / 32) * 3;
      services.tryGet('audio')?.play('collectible.chime', { position, volume: 0.45, refDistance: 6, rate: kind === 'bead' ? 1 : 0.72 });
    }
  }

  #show(thing: Thing): void {
    const { services } = this.#ctx, render = services.tryGet('render'), models = services.tryGet('models'), world = services.get('world'), { item, position, kind } = thing;
    if (world.isReady && !world.isReady(position.x, position.z, 20)) return;
    // Exact ground arrives with the tile; nothing may hide inside a wall or in the sea.
    if (!item.id.includes('-', kind.length + 1)) {
      for (let i = 0, r = 0; i < 90 && (world.isInsideBuilding(position.x, position.z) || world.isWater(position.x, position.z)); i++) {
        if (i % 10 === 0) r += 3;
        const { x, z } = world.toLocal(item.at);
        Object.assign(position, { x: x + Math.sin(i * 0.628) * r, z: z + Math.cos(i * 0.628) * r });
      }
    }
    position.y = world.surfaceHeight(position.x, position.z) + item.y;
    const model = render ? (models?.instantiate(`collectibles/${kind}`, () => buildModel(DRAW[kind], { seed: kind })) ?? null) : null;
    if (model) {
      model.root.position.set(position.x, position.y, position.z);
      render!.scene.add(model.root);
    }
    const light = render && kind !== 'photo' ? glow(kind) : null;
    if (light) {
      light.position.set(position.x, position.y + 0.05, position.z);
      render!.scene.add(light);
    }
    const prompt = kind === 'photo' ? (services.tryGet('interaction')?.add({ id: `view-${thing.id}`, position, radius: 1.8, priority: 1, prompt: { tr: 'Manzarayı çek', en: 'Photograph the view' }, detail: thing.hint, enabled: () => !this.#busy, use: () => this.#photograph(thing) }) ?? null) : null;
    this.#shown.set(thing.id, { thing, model, glow: light, prompt, chime: 1 });
  }

  async #photograph(thing: Thing): Promise<void> {
    const { services } = this.#ctx, player = services.get('player'), { x, y, z } = player.position;
    this.#busy = true;
    const body = player.beginActivity('view', { position: [x, y, z], yaw: services.tryGet('camera')?.yaw ?? player.yaw, animation: 'phone', hold: 'phone' });
    try {
      await new Promise((r) => setTimeout(r, 900));
      services.tryGet('audio')?.play('ui.camera', { bus: 'ui' });
      this.#collection.take(thing);
      await new Promise((r) => setTimeout(r, 500));
    } finally {
      body.end();
      this.#busy = false;
    }
  }

  /** Any picture taken next to a view counts. */
  picture(): void {
    const p = this.#ctx.services.get('player').position;
    for (const s of this.#shown.values()) if (s.thing.kind === 'photo' && Math.hypot(s.thing.position.x - p.x, s.thing.position.z - p.z) < 10) return this.#collection.take(s.thing);
  }

  #hide(s: Shown): void {
    this.#shown.delete(s.thing.id);
    s.model?.root.removeFromParent();
    s.model?.dispose();
    s.glow?.removeFromParent();
    s.glow?.material.dispose();
    s.prompt?.();
  }

  dispose(): void {
    for (const s of [...this.#shown.values()]) this.#hide(s);
    for (const off of this.#blips.values()) off();
    this.#blips.clear();
  }
}
