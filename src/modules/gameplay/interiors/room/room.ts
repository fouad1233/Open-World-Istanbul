import { Group, Vector3, type Mesh } from 'three/webgpu';
import type { CharacterLook, GameContext, Interactable, InteriorDef, InteriorRoom, ModelData, ModelInstance, Npc, SoundHandle, Unsubscribe, Vec3 } from '@contracts';
import '@contracts/ext/interaction.ts';
import '@contracts/ext/environment.ts';
import type { InteriorPainting } from '@contracts/ext/interiors.ts';
import type { WorldSpot } from '@contracts/ext/spots.ts';
import { classMaterial, createModel } from '@kit/render/index.ts';
import { catchUp, readHome, type HomeState } from '../cooking/home-state.ts';
import { attachDevice, type Device } from '../devices/index.ts';
import { Kitchen } from '../devices/kitchen.ts';
import { parseFixture, type FixtureName } from '../shapes/index.ts';
import { roomGlass } from '../view/room-glass.ts';
import { waterLight } from '../view/water-light.ts';
import { WindowView } from '../view/window-view.ts';
import type { Frame } from './frame.ts';
import { RoomLights } from './room-lights.ts';
import { Site } from './site.ts';

export interface RoomParts {
  def: InteriorDef;
  data: ModelData;
  painting: InteriorPainting | null;
  frame: Frame;
  state: Record<string, unknown>;
  /** Seconds on the clock that runs through all sessions. */
  now(): number;
  leave(): Promise<void>;
  /** The player has put on something else. */
  dressed(look: CharacterLook): void;
}

/** One room while the player is inside: scene objects, colliders, lamps, devices, people. `dispose` leaves nothing behind. */
export class Room implements InteriorRoom {
  readonly id: string;
  readonly def: InteriorDef;
  readonly ctx: GameContext;
  readonly state: Record<string, unknown>;
  readonly home: HomeState;
  readonly model: ModelInstance;
  readonly root = new Group();
  readonly frame: Frame;
  readonly lights: RoomLights;
  readonly now: () => number;
  readonly kitchen: Kitchen;
  /** Room metres; `y` = height of the seat. */
  readonly seats: ReadonlyArray<{ at: Vec3; yaw: number }>;
  readonly #parts: RoomParts;
  readonly #view: WindowView | null = null;
  readonly #off: Unsubscribe[] = [];
  readonly #devices: Device[] = [];

  constructor(ctx: GameContext, parts: RoomParts) {
    const { def, data, frame } = parts, { services } = ctx;
    this.#parts = parts;
    this.ctx = ctx;
    this.def = def;
    this.id = def.id;
    this.frame = frame;
    this.state = parts.state;
    this.now = parts.now;
    this.home = readHome(parts.state, def.stock);

    this.seats = data.anchors.flatMap((a) => (parseFixture(a.name)?.kind === 'seat' ? [{ at: a.position, yaw: a.yaw }] : []));
    this.kitchen = new Kitchen(this);
    catchUp(this.home, this.kitchen.dishes, parts.now());

    this.root.name = `interior ${def.id}`;
    this.root.position.set(...frame.position);
    this.root.rotation.y = frame.yaw;
    this.model = createModel(data);
    const cityGlass = classMaterial('glass'), glass = roomGlass();
    this.model.root.traverse((o) => {
      if ((o as Mesh).isMesh && (o as Mesh).material === cityGlass) (o as Mesh).material = glass;
    });
    this.root.add(this.model.root);
    this.lights = new RoomLights(services.tryGet('lights'), this.root, frame);
    if (def.waterLight) {
      const mesh = waterLight(def.waterLight);
      this.root.add(mesh);
      this.own(() => {
        mesh.geometry.dispose();
        (mesh.material as { dispose(): void }).dispose();
      });
    }
    const scene = services.get('render').scene;
    scene.add(this.root);
    if (def.view && parts.painting) {
      this.#view = new WindowView(def.view, parts.painting, services.tryGet('environment'), new Vector3(...frame.toWorld([0, 1.6, 0])));
      scene.add(this.#view.mesh);
    }

    try {
      const physics = services.tryGet('physics');
      if (physics) this.own(physics.addStatic(data.colliders, { position: frame.position, yaw: frame.yaw }));
      for (const l of data.lights) this.lights.add(l.position, l).set(1);
      this.#furnish(data);
      this.#invite();
    } catch (error) {
      this.dispose();
      throw error;
    }
  }

  toWorld(local: Vec3): Vec3 {
    return this.frame.toWorld(local);
  }

  own(off: Unsubscribe): void {
    this.#off.push(off);
  }

  leave(): Promise<void> {
    return this.#parts.leave();
  }

  dressed(look: CharacterLook): void {
    this.#parts.dressed(look);
  }

  /** Registers something to use; its position is given in room metres. */
  offer(item: Omit<Interactable, 'position'> & { at: Vec3 }): void {
    const { at, ...rest } = item, [x, y, z] = this.toWorld(at);
    const off = this.ctx.services.tryGet('interaction')?.add({ ...rest, position: { x, y, z } });
    if (off) this.own(off);
  }

  toast(tr: string, en: string, icon?: string): void {
    this.ctx.events.emit('ui:toast', { text: { tr, en }, icon });
  }

  /** A sound at a place in the room. */
  play(id: string, at: Vec3, volume = 1, loop = false): SoundHandle | undefined {
    const [x, y, z] = this.toWorld(at);
    return this.ctx.services.tryGet('audio')?.play(id, { position: { x, y, z }, volume, loop, refDistance: 2.5 });
  }

  update(dt: number): void {
    this.lights.update();
    for (const d of this.#devices) d.update?.(dt);
    this.kitchen.update();
  }

  /** With the final camera of the frame. */
  lateUpdate(): void {
    const { services } = this.ctx;
    this.#view?.update(services.get('render').camera.position, services.tryGet('environment')?.visibility ?? 40000);
  }

  dispose(): void {
    this.home.leftAt = this.now();
    this.#quietly(() => this.kitchen.dispose());
    for (const d of this.#devices.splice(0)) this.#quietly(() => d.dispose?.());
    for (const off of this.#off.splice(0).reverse()) this.#quietly(off);
    this.#view?.dispose();
    this.lights.dispose();
    this.model.dispose();
    this.root.removeFromParent();
  }

  /** One thing that fails to close must not keep the others open. */
  #quietly(fn: () => void): void {
    try {
      fn();
    } catch (error) {
      this.ctx.log('interiors').error(`${this.id}: closing failed`, error);
    }
  }

  #furnish(data: ModelData): void {
    const spots: WorldSpot[] = [];
    for (const a of data.anchors) {
      const name = parseFixture(a.name);
      if (!name) continue;
      if (name.kind === 'daylight') this.lights.addWindow(a.position);
      const spot = this.#spot(name, a.position, a.yaw);
      if (spot) spots.push(spot);
      const device = attachDevice(new Site(this, name, a.position, a.yaw));
      if (device) this.#devices.push(device);
    }
    const service = this.ctx.services.tryGet('spots');
    if (service && spots.length) this.own(service.add(spots));
  }

  #spot(name: FixtureName, at: Vec3, yaw: number): WorldSpot | null {
    const world = { position: this.toWorld(at), yaw: yaw + this.frame.yaw, tags: ['interior', this.id] };
    if (name.kind === 'seat') return { ...world, kind: 'seat', pose: 'sit' };
    if (name.kind === 'lean') return { ...world, kind: 'lean', pose: 'lean' };
    return null;
  }

  #invite(): void {
    const { def, ctx } = this;
    for (const item of def.interactables(ctx, this)) {
      const p = item.position;
      this.offer({ ...item, id: `${this.id}/${item.id}`, at: [p.x, p.y, p.z], use: (c) => item.use(c) });
    }
    const live = def.live?.(ctx, this);
    if (live) this.#devices.push({ update: live.update?.bind(live), dispose: live.dispose?.bind(live) });
    const npcs = ctx.services.tryGet('npcs');
    if (npcs) for (const n of def.npcs ?? []) {
      const npc: Npc = npcs.spawn({ archetype: n.archetype, position: this.toWorld(n.position), yaw: n.yaw + this.frame.yaw, activity: n.activity, persistent: true, tags: ['interior'] });
      this.own(() => npcs.despawn(npc));
    }
    if (def.ambience) {
      const sound = this.play(def.ambience, [0, 1.5, 0], 0.6, true);
      if (sound) this.own(() => sound.stop(0.5));
    }
  }
}
