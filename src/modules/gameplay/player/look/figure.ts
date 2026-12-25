import type { AnimationId, CharacterHandle, CharacterLook, ModelBuilderApi, ModelInstance, ModelService, Point3 } from '@contracts';
import type { Scene } from 'three/webgpu';
import { damp } from '@core';
import { buildModel } from '@kit';
import { WATERLINE } from '@kit/person/motion/index.ts';

function person(b: ModelBuilderApi): void {
  b.mat('fabric', '#2f5d8a').box(0.4, 0.56, 0.22, { y: 0.92, round: 0.09 });
  b.mat('plaster', '#d9a47c').sphere(0.115, { y: 1.52 });
  b.mat('fabric', '#2a1f1a').sphere(0.12, { y: 1.55, z: 0.02 });
  for (const [side, x] of [['l', -1], ['r', 1]] as const) {
    b.node(`arm.${side}`, [x * 0.24, 1.42, 0], (n) => {
      n.mat('fabric', '#2f5d8a').box(0.1, 0.32, 0.11, { y: -0.32, round: 0.045 });
      n.mat('plaster', '#d9a47c').box(0.08, 0.32, 0.085, { y: -0.62, round: 0.035 });
    });
    b.node(`leg.${side}`, [x * 0.1, 0.94, 0], (n) => {
      n.mat('fabric', '#33363d').box(0.15, 0.9, 0.16, { y: -0.88, round: 0.06 });
      n.mat('leather', '#e8e4da').box(0.11, 0.09, 0.27, { y: -0.94, z: -0.05, round: 0.035 });
    });
  }
}

/** Radians per second of the stride for each way of moving. */
const STRIDE: Partial<Record<AnimationId, number>> = { walk: 5.9, run: 8.7, sprint: 11, crouch: 6, swim: 5, tread: 4 };
const SITS = new Set<AnimationId>(['sit', 'sit-drive', 'sit-ride', 'sit-eat', 'sit-tea', 'sit-ground', 'enter-car']);
const LIES = new Set<AnimationId>(['die', 'knockdown', 'swim']);

/** Jointed doll that stands in while the `characters` module is missing, so everything else can be tried. */
export class Figure implements CharacterHandle {
  look: CharacterLook;
  animation: AnimationId = 'idle';
  visible = true;
  yaw = 0;
  readonly position: Point3 = { x: 0, y: 0, z: 0 };
  readonly #model: ModelInstance;
  #rate = 1;
  #phase = 0;
  #lean = 0;
  #swims = 0;

  constructor(models: ModelService, scene: Scene, look: CharacterLook) {
    this.look = look;
    this.#model = models.instantiate('player/figure', () => buildModel(person));
    this.#model.root.rotation.order = 'YXZ';
    scene.add(this.#model.root);
  }

  play(anim: AnimationId, opts?: { speed?: number }): void {
    this.animation = anim;
    this.#rate = opts?.speed ?? 1;
  }

  update(dt: number): void {
    const { root } = this.#model, id = this.animation, stride = STRIDE[id] ?? 0, sits = SITS.has(id);
    root.visible = this.visible;
    this.#lean = damp(this.#lean, LIES.has(id) ? -Math.PI / 2 : id === 'sprint' ? -0.16 : 0, 9, dt);
    this.#swims = damp(this.#swims, id === 'swim' ? 1 : 0, 9, dt);
    // A car seat is lower than a chair, or the head comes out of the roof.
    // A swimmer lies in the water line with the hips above the origin, everybody else lies on the ground.
    const lift = Math.abs(this.#lean) * 0.12 - (id === 'sit-drive' || id === 'enter-car' ? 0.65 : sits ? 0.45 : 0) + this.#swims * (WATERLINE - 0.22), back = this.#swims * 0.9;
    root.position.set(this.position.x + Math.sin(this.yaw) * back, this.position.y + lift, this.position.z + Math.cos(this.yaw) * back);
    root.rotation.set(this.#lean, this.yaw, 0);
    this.#phase += stride * this.#rate * dt;
    const swing = stride ? Math.sin(this.#phase) * (id === 'walk' ? 0.5 : 0.85) : 0;
    const air = id === 'fall' || id === 'jump' || id === 'climb';
    for (const [name, sign] of [['leg.l', 1], ['leg.r', -1]] as const) this.#model.node(name)!.rotation.x = sits ? 1.45 : air ? 0.3 * sign : swing * sign;
    for (const [name, sign] of [['arm.l', -1], ['arm.r', 1]] as const) this.#model.node(name)!.rotation.x = id === 'jump' ? 0.9 * sign : air ? 2.6 : sits || id === 'aim' ? 1.2 : swing * sign;
  }

  lookAt(): void {}
  hold(): void {}

  bone(name: Parameters<CharacterHandle['bone']>[0], out: Point3): Point3 {
    const height = { head: 1.62, chest: 1.3, hips: 0.95, 'hand.l': 0.8, 'hand.r': 0.8, 'foot.l': 0.05, 'foot.r': 0.05 }[name];
    const side = name.endsWith('.l') ? -0.24 : name.endsWith('.r') ? 0.24 : 0;
    out.x = this.position.x + Math.cos(this.yaw) * side;
    out.y = this.position.y + height;
    out.z = this.position.z - Math.sin(this.yaw) * side;
    return out;
  }

  setLook(look: CharacterLook): void {
    this.look = look;
  }

  dispose(): void {
    this.#model.root.removeFromParent();
    this.#model.dispose();
  }
}

/** No picture at all: tests and tools without a renderer. */
export class Ghost implements CharacterHandle {
  animation: AnimationId = 'idle';
  visible = true;
  yaw = 0;
  readonly position: Point3 = { x: 0, y: 0, z: 0 };
  look: CharacterLook;

  constructor(look: CharacterLook) {
    this.look = look;
  }

  play(anim: AnimationId): void {
    this.animation = anim;
  }

  lookAt(): void {}
  hold(): void {}

  bone(_name: string, out: Point3): Point3 {
    return Object.assign(out, this.position);
  }

  setLook(look: CharacterLook): void {
    this.look = look;
  }

  dispose(): void {}
}

/** Who you are on the first day: somebody from the neighbourhood. */
export const FIRST_LOOK: CharacterLook = {
  sex: 'male', age: 'young', height: 1.78, build: 0.35, skin: '#c99a76',
  hair: { style: 'short', color: '#231a15' }, beard: 'stubble',
  top: { style: 'jacket', color: '#2e4a3f', accent: '#e9e4d8' }, bottom: { style: 'jeans', color: '#2f3b4f' }, shoes: { color: '#ece8df' },
};
