import { Frustum, Matrix4, Sphere, type Camera, type DataArrayTexture, type Scene } from 'three/webgpu';
import type { GameContext } from '@contracts';
import '@contracts/ext/animals.ts';
import { LiveBeast, LIVE_FLOATS } from '@kit/animal/live/live-beast.ts';
import { AnimalHerd, animalFrame, COATS, coatTexture, LiveHerd, motionRow, type FamilyBake, type RigFamily } from '@kit/animal/index.ts';
import type { Creature } from './creature.ts';

/** Metres up to which the near model is drawn, times the size of the animal. */
const NEAR = { beast: 24, bird: 15 } as const;
/** Metres after which an animal is smaller than a pixel or two. */
const FAR = { cat: 130, dog: 190, pigeon: 210, crow: 260, gull: 420, horse: 300, dolphin: 420 } as const;

/** Animals with a hand on them at the same time. */
const LIVE = 2;
/** m from the camera within which a cat or a dog may soon be stroked. */
const WARM = 14;

/** Turns creatures into instances: what the camera can see, near or far, in four draw calls, and one more for those that are being stroked. */
export class Picture {
  readonly #herds: Record<RigFamily, AnimalHerd>;
  readonly #scene: Scene;
  readonly #frame = animalFrame();
  readonly #frustum = new Frustum();
  readonly #matrix = new Matrix4();
  readonly #sphere = new Sphere();
  readonly #live: LiveHerd | null;
  readonly #motion: Uint16Array | null;
  /**
   * Pictures left in which an animal of size 0 gets the shader of `#live` compiled: the first cat must not vanish under the hand.
   * Other lights ask for another shader, so it goes on whenever a cat or a dog is near.
   */
  #warm = 120;
  drawn = 0;

  constructor(scene: Scene, herds: Record<RigFamily, AnimalHerd>, live?: { bake: FamilyBake; coats: DataArrayTexture }) {
    this.#scene = scene;
    this.#herds = herds;
    for (const h of Object.values(herds)) scene.add(h.group);
    this.#live = live ? new LiveHerd(live.bake, live.coats, LIVE) : null;
    this.#motion = live?.bake.motion ?? null;
    if (this.#live) scene.add(this.#live.herd.group);
  }

  static async load(ctx: GameContext, capacity: number): Promise<Picture> {
    const jobs = ctx.services.get('jobs'), layers = COATS.map((_, i) => i), part = Math.ceil(layers.length / 4);
    const pictures = [0, 1, 2, 3].map((i) => jobs.run('animals/coats', { layers: layers.slice(i * part, (i + 1) * part) }, { priority: 40 }));
    const [beast, bird, ...coats] = await Promise.all([jobs.run('animals/bake', { family: 'beast' }, { priority: 45 }), jobs.run('animals/bake', { family: 'bird' }, { priority: 45 }), ...pictures]);
    const all = new Uint8Array(coats.reduce((n, c) => n + c.length, 0));
    let at = 0;
    for (const c of coats) {
      all.set(c, at);
      at += c.length;
    }
    const texture = coatTexture(all);
    return new Picture(ctx.services.get('render').scene, { beast: new AnimalHerd('beast', beast as FamilyBake, texture, capacity), bird: new AnimalHerd('bird', bird as FamilyBake, texture, capacity) }, { bake: beast as FamilyBake, coats: texture });
  }

  /** Bones for an animal that is about to be stroked. */
  body(species: 'cat' | 'dog'): LiveBeast | null {
    return this.#motion ? new LiveBeast(species, this.#motion) : null;
  }

  /** True when somebody could notice this animal appear. */
  sees(camera: Camera, x: number, y: number, z: number, size: number, distance: number): boolean {
    if (Math.hypot(x - camera.position.x, z - camera.position.z) > distance) return false;
    this.#aim(camera);
    this.#sphere.center.set(x, y, z);
    this.#sphere.radius = size + 1.5;
    return this.#frustum.intersectsSphere(this.#sphere);
  }

  #aim(camera: Camera): void {
    this.#frustum.setFromProjectionMatrix(this.#matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
  }

  draw(creatures: readonly Creature[], camera: Camera): void {
    const eye = camera.position, f = this.#frame, s = this.#sphere;
    this.#aim(camera);
    this.#herds.beast.begin(eye.x, eye.y, eye.z);
    this.#herds.bird.begin(eye.x, eye.y, eye.z);
    this.drawn = 0;
    this.#live?.herd.begin(eye.x, eye.y, eye.z);
    let lives = 0, near = false;
    for (let i = 0; i < creatures.length; i++) {
      const c = creatures[i]!, p = c.position, d = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z), family = c.def.family;
      if (d > FAR[c.species]) continue;
      s.center.set(p.x, p.y + 0.2, p.z);
      // Wings reach beyond the body; near animals throw their shadow into the picture from outside.
      s.radius = (family === 'bird' ? 0.9 : c.radius * 1.6) + (d < 12 ? 1.5 : 0);
      if (!this.#frustum.intersectsSphere(s)) continue;
      f.x = p.x;
      f.y = p.y;
      f.z = p.z;
      f.yaw = c.yaw;
      f.pitch = c.pitch;
      f.roll = c.roll;
      f.scale = c.scale;
      f.eyes = c.eyes;
      f.row = motionRow(c.species, c.clip, c.phase);
      f.blend = c.fade * c.fade * (3 - 2 * c.fade);
      f.oldRow = f.blend > 0 ? motionRow(c.species, c.oldClip, c.oldPhase) : f.row;
      f.species = c.def.row;
      f.lookYaw = c.lookYaw;
      f.lookPitch = c.lookPitch;
      f.coat = c.layer;
      f.tint = c.trust * 0.5;
      if (d < WARM && (c.species === 'cat' || c.species === 'dog')) near = true;
      if (c.live && this.#live && lives < LIVE) {
        c.live.write(this.#live.rows, lives * LIVE_FLOATS);
        f.row = f.oldRow = lives++;
        f.blend = 0;
        this.#live.herd.add(f, true);
        this.drawn++;
        continue;
      }
      this.#herds[family].add(f, d < NEAR[family] * Math.max(1, c.radius * 2));
      this.drawn++;
    }
    this.#herds.beast.end();
    this.#herds.bird.end();
    if (!this.#live) return;
    if (lives) this.#live.herd.moved();
    else if (near || this.#warm > 0) {
      if (this.#warm > 0) this.#warm--;
      f.x = eye.x;
      f.y = eye.y;
      f.z = eye.z;
      f.species = f.scale = f.row = f.oldRow = f.blend = f.coat = 0;
      this.#live.herd.add(f, true);
    }
    this.#live.herd.end();
  }

  /** Near and far, beasts and birds. */
  get counts(): string {
    return `${this.#herds.beast.counts.join('+')} beasts, ${this.#herds.bird.counts.join('+')} birds`;
  }

  dispose(): void {
    for (const h of [...Object.values(this.#herds), ...(this.#live ? [this.#live.herd] : [])]) {
      this.#scene.remove(h.group);
      h.dispose();
    }
  }
}
