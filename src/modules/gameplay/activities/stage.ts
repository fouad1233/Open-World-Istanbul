import type { AnimationId, GameContext, ModelBuilderApi, Npc, PlayerService, Unsubscribe, Vec3 } from '@contracts';
import type { ActivityModel } from '@contracts/ext/activities.ts';
import '@contracts/ext/player.ts';
import { headingToYaw } from '@core';
import { buildModel } from '@kit/model/index.ts';
import { PerspectiveCamera, Vector3 } from 'three/webgpu';

export interface Spot { x: number; y: number; z: number; yaw: number }
interface View { from: Vec3; to: Vec3; fov: number }

/** Local metres of a place to world metres: the player stands at the origin and looks to -Z. */
export function toWorld(p: Spot, [x, y, z]: Vec3): [number, number, number] {
  const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
  return [p.x + x * c + z * s, p.y + y, p.z - x * s + z * c];
}

export function spotOf(ground: { x: number; y: number; z: number }, headingDeg = 0): Spot {
  return { ...ground, yaw: headingToYaw(headingDeg) };
}

/** Draws a model once per key and puts a copy into the scene. */
export function place(ctx: GameContext, key: string, draw: (b: ModelBuilderApi) => void, spot: Spot, at: Vec3 = [0, 0, 0], yaw = 0): ActivityModel {
  const render = ctx.services.tryGet('render'), instance = render && ctx.services.tryGet('models')?.instantiate(`activities/${key}`, () => buildModel(draw, { seed: key }));
  const root = instance?.root;
  const move = (x: number, y: number, z: number, turn = yaw): void => {
    yaw = turn;
    if (!root) return;
    root.position.set(...toWorld(spot, [x, y, z]));
    root.rotation.set(0, spot.yaw + turn, 0, 'YXZ');
  };
  move(...at);
  if (root) render?.scene.add(root);
  return {
    move,
    turn: (rx, ry, rz) => void root?.rotation.set(rx, spot.yaw + ry, rz, 'YXZ'),
    scale: (k) => void root?.scale.setScalar(k),
    show: (on) => {
      if (root) root.visible = on;
    },
    remove: () => {
      root?.removeFromParent();
      instance?.dispose();
    },
  };
}

/** Body, camera, people and things of one session. Everything is given back in `end`. */
export class Stage {
  readonly spot: Spot;
  readonly #ctx: GameContext;
  readonly #id: string;
  readonly #player: PlayerService;
  #body: { end(): void } | null = null;
  #pose = '';
  #view: View | null = null;
  #now: View | null = null;
  #held: string | null = null;
  readonly #probe = new Vector3();
  readonly #offs: Unsubscribe[] = [];

  constructor(ctx: GameContext, id: string, spot: Spot) {
    this.#ctx = ctx;
    this.#id = id;
    this.spot = spot;
    this.#player = ctx.services.get('player');
  }

  get posed(): boolean {
    return !!this.#body;
  }

  own(off: Unsubscribe): void {
    this.#offs.push(off);
  }

  pose(animation: AnimationId, opts: { at?: Vec3; yaw?: number; hold?: string | null } = {}): void {
    const { at = [0, 0, 0], yaw = 0, hold } = opts, key = `${at.join()} ${yaw}`;
    if (!this.#body || key !== this.#pose) {
      this.#pose = key;
      this.#body = null;
      // The next body takes over from the last one: the player must not be set free in between.
      this.#body = this.#player.beginActivity(`activity-${this.#id}`, { position: toWorld(this.spot, at), yaw: this.spot.yaw + yaw, animation });
    } else this.#player.character.play(animation, { fade: 0.2 });
    if (hold !== undefined && hold !== this.#held) this.#player.character.hold((this.#held = hold));
  }

  look(view: { from: Vec3; to: Vec3; fov?: number; cut?: boolean } | null): void {
    const camera = this.#ctx.services.tryGet('camera');
    if (!view) {
      if (this.#view && camera) camera.mode = 'follow';
      this.#view = this.#now = null;
      return;
    }
    this.#view = { from: view.from, to: view.to, fov: view.fov ?? 50 };
    if (view.cut || !this.#now) this.#now = { ...this.#view };
    if (camera && camera.mode !== 'scripted') camera.mode = 'scripted';
  }

  project(at: Vec3): { x: number; y: number } | null {
    const camera = this.#ctx.services.tryGet('render')?.camera;
    if (!camera || typeof window === 'undefined') return null;
    const p = this.#probe.set(...toWorld(this.spot, at)).project(camera);
    return p.z > 1 ? null : { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight };
  }

  person(archetype: string, at: Vec3, yaw: number, animation: AnimationId = 'idle'): Npc | null {
    const npcs = this.#ctx.services.tryGet('npcs');
    if (!npcs) return null;
    const npc = npcs.spawn({ archetype, position: toWorld(this.spot, at), yaw: this.spot.yaw + yaw, persistent: true, tags: ['activity'] });
    npc.command({ type: 'animate', animation });
    this.own(() => npcs.despawn(npc));
    return npc;
  }

  model(key: string, draw: (b: ModelBuilderApi) => void, at?: Vec3, yaw?: number): ActivityModel {
    const m = place(this.#ctx, `${this.#id}/${key}`, draw, this.spot, at, yaw);
    this.own(m.remove);
    return m;
  }

  /** After the camera module. */
  lateUpdate(dt: number): void {
    const view = this.#view, now = this.#now, render = this.#ctx.services.tryGet('render');
    if (!view || !now || !render || !(render.camera instanceof PerspectiveCamera)) return;
    const k = 1 - Math.exp(-4 * dt), mix = (a: Vec3, b: Vec3): Vec3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    now.from = mix(now.from, view.from);
    now.to = mix(now.to, view.to);
    now.fov += (view.fov - now.fov) * k;
    // An upright phone needs a wider lens to show the same width.
    const { camera } = render, tall = Math.max(1, 1.25 / camera.aspect), fov = (Math.atan(Math.tan((now.fov * Math.PI) / 360) * Math.min(1.9, tall)) * 360) / Math.PI;
    camera.position.set(...toWorld(this.spot, now.from));
    camera.lookAt(...toWorld(this.spot, now.to));
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  end(): void {
    this.look(null);
    if (this.#held) this.#player.character.hold(null);
    this.#body?.end();
    this.#body = null;
    for (const off of this.#offs.splice(0).reverse()) off();
  }
}
