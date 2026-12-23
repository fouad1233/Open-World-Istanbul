import { CylinderGeometry, Group, Mesh, MeshStandardNodeMaterial, Quaternion, SphereGeometry, Vector3, type Object3D } from 'three/webgpu';
import type { AnimationId, CharacterHandle, CharacterLook, GameModule, ModuleManifest } from '@contracts';
import { B, bakeClip, CLIPS, createPose, REFERENCE_RIG, sampleClip, solveSkeleton, type Clip, type ClipId } from '@kit/person/motion/index.ts';
import { BONES, type BoneName } from '@kit/person/skeleton.ts';

/** Thickness of the limbs, metres. The seat of the trousers is 9 cm under the hip joint. */
const THICK: Partial<Record<BoneName, number>> = { spine: 0.12, chest: 0.13, neck: 0.06, 'thigh.l': 0.08, 'thigh.r': 0.08, 'shin.l': 0.07, 'shin.r': 0.07, 'foot.l': 0.05, 'foot.r': 0.05, 'toes.l': 0.04, 'toes.r': 0.04 };
const UP = new Vector3(0, 1, 0), a = new Vector3(), b = new Vector3(), q = new Quaternion();

/** The real motion clips on a body of tubes: shows where seat, knees and soles are while there is no body to draw. */
class Doll implements CharacterHandle {
  readonly look = {} as CharacterLook;
  readonly position = { x: 0, y: 0, z: 0 };
  yaw = 0;
  visible = true;
  animation: AnimationId = 'idle';
  readonly root = new Group();
  readonly #limbs: Array<{ mesh: Mesh; from: number; to: number }> = [];
  readonly #head = new Mesh(new SphereGeometry(0.12, 20, 14), new MeshStandardNodeMaterial({ color: '#c99a76', roughness: 0.8 }));
  readonly #clips = new Map<string, Clip>();
  readonly #pose = createPose();
  readonly #positions = new Float32Array(BONES.length * 3);
  readonly #rotations = new Float32Array(BONES.length * 4);
  #time = 0;

  constructor(scene: Object3D) {
    const cloth = new MeshStandardNodeMaterial({ color: '#2f5d8a', roughness: 0.9 }), trousers = new MeshStandardNodeMaterial({ color: '#3a3f4a', roughness: 0.9 });
    BONES.forEach(([name, parent], i) => {
      if (parent < 0 || name === 'jaw' || name === 'head') return;
      const r = THICK[name] ?? 0.05, mesh = new Mesh(new CylinderGeometry(r, r, 1, 12), /thigh|shin|foot|toes/.test(name) ? trousers : cloth);
      mesh.add(new Mesh(new SphereGeometry(r, 12, 8), mesh.material));
      mesh.castShadow = true;
      this.#limbs.push({ mesh, from: parent, to: i });
      this.root.add(mesh);
    });
    this.#head.castShadow = true;
    this.root.add(this.#head);
    scene.add(this.root);
  }

  play(anim: AnimationId, opts: { upperBody?: boolean } = {}): void {
    if (opts.upperBody || anim === this.animation) return;
    this.animation = anim;
    this.#time = 0;
  }

  update(dt: number): void {
    const id = (this.animation in CLIPS ? this.animation : 'idle') as ClipId;
    let clip = this.#clips.get(id);
    if (!clip) this.#clips.set(id, (clip = bakeClip(id, CLIPS[id], REFERENCE_RIG)));
    this.#time += dt;
    sampleClip(this.#pose, clip, this.#time / clip.seconds);
    solveSkeleton(this.#pose, REFERENCE_RIG, this.#positions, this.#rotations);
    const p = this.#positions;
    for (const { mesh, from, to } of this.#limbs) {
      a.fromArray(p, from * 3);
      b.fromArray(p, to * 3);
      const l = Math.max(0.001, a.distanceTo(b));
      mesh.position.lerpVectors(a, b, 0.5);
      mesh.quaternion.copy(q.setFromUnitVectors(UP, b.sub(a).divideScalar(l)));
      mesh.scale.set(1, l, 1);
      // The joint ball keeps its shape on a stretched limb.
      mesh.children[0]!.position.y = 0.5;
      mesh.children[0]!.scale.y = 1 / l;
    }
    this.#head.position.fromArray(p, B.head * 3).y += 0.07;
    this.root.visible = this.visible;
    this.root.position.set(this.position.x, this.position.y, this.position.z);
    this.root.rotation.y = this.yaw;
  }

  bone(name: 'head' | 'chest' | 'hand.l' | 'hand.r' | 'hips' | 'foot.l' | 'foot.r', out: { x: number; y: number; z: number }): typeof out {
    a.fromArray(this.#positions, B[name] * 3).applyAxisAngle(UP, this.yaw).add(this.position as Vector3);
    return Object.assign(out, { x: a.x, y: a.y, z: a.z });
  }

  lookAt(): void {}
  hold(): void {}
  setLook(): void {}
  dispose(): void {
    this.root.removeFromParent();
  }
}

const dolls: Doll[] = [];

export const dollManifest: ModuleManifest = { id: 'characters', layer: 'engine', title: { tr: 'Kuklalar', en: 'Dolls' }, summary: 'Stand-in for the characters module.', provides: ['characters'], requires: ['render'] };
export const dollModule = {
  init(ctx) {
    const { scene } = ctx.services.get('render');
    ctx.services.provide('characters', {
      create: () => {
        const doll = new Doll(scene);
        dolls.push(doll);
        return doll;
      },
      randomLook: () => ({}) as CharacterLook,
      archetypes: new Map(),
    });
  },
  lateUpdate(dt) {
    for (const doll of dolls) doll.update(dt);
  },
} satisfies GameModule;
