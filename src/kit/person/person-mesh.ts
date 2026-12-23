/** One person as a three.js SkinnedMesh, for heroes, close-ups and previews. Crowds use `buildPerson` and their own instancing. */
import { Bone, Matrix4, Object3D, Skeleton, SkinnedMesh, type MeshStandardNodeMaterial } from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { CharacterLook } from '@contracts';
import { personMaterial } from './material.ts';
import { palettes } from './palette.ts';
import { BONES, BONE_COUNT } from './skeleton.ts';
import type { PersonShape } from './types.ts';

export interface PersonMesh {
  readonly mesh: SkinnedMesh;
  /** In the order of `BONES`; all rotations zero = canonical pose. */
  readonly bones: readonly Bone[];
  readonly shape: PersonShape;
  dispose(): void;
}

const rows = new WeakMap<Object3D, number>();
let shared: MeshStandardNodeMaterial | null = null;

/** All single persons share one material; the palette row is read from the object that is drawn. */
const material = (): MeshStandardNodeMaterial => (shared ??= personMaterial({ row: uniform(0).onObjectUpdate(({ object }) => rows.get(object!) ?? 0) }));

export function createPerson(look: CharacterLook, shape: PersonShape): PersonMesh {
  const { joints } = shape, row = palettes.add(look);
  const bones = BONES.map(([name, parent], i) => {
    const bone = new Bone(), from = (k: number): number => (parent < 0 ? 0 : joints[parent * 3 + k]!);
    bone.name = name;
    bone.position.set(joints[i * 3]! - from(0), joints[i * 3 + 1]! - from(1), joints[i * 3 + 2]! - from(2));
    return bone;
  });
  BONES.forEach(([, parent], i) => parent >= 0 && bones[parent]!.add(bones[i]!));
  const inverses = Array.from({ length: BONE_COUNT }, (_, i) => new Matrix4().fromArray(shape.inverseBind, i * 16));
  const mesh = new SkinnedMesh(shape.geometry, material());
  mesh.add(bones[0]!);
  mesh.bind(new Skeleton(bones, inverses), new Matrix4());
  mesh.scale.setScalar(look.height / shape.height);
  mesh.castShadow = mesh.receiveShadow = true;
  // Poses reach beyond the box of the standing body; the geometry's sphere has room for them.
  mesh.boundingSphere = shape.geometry.boundingSphere;
  rows.set(mesh, row);
  return { mesh, bones, shape, dispose: () => { palettes.remove(row); mesh.skeleton.dispose(); } };
}
