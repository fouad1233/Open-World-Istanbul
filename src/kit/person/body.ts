/** Bodies as three.js geometries, one per shape and outfit. */
import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three/webgpu';
import type { CharacterLook } from '@contracts';
import type { PeopleAsset } from './asset.ts';
import { BodyMixer } from './mixer.ts';
import { outfitOf } from './outfit.ts';
import { bodyOf } from './traits.ts';
import type { PersonArrays, PersonLod, PersonShape } from './types.ts';

/** People with the same key look the same except for their colours. */
export function personKey(look: CharacterLook, lod: PersonLod): string {
  const { key } = bodyOf(look);
  // From far away all faces are the same.
  return `${lod}|${lod === 2 ? key.slice(0, key.lastIndexOf('-')) : key}|${outfitOf(look).map((w) => `${w.part}${w.without?.join('') ?? ''}`).join(',')}`;
}

export class BodyBuilder {
  readonly #mixer: BodyMixer;
  readonly #cache = new Map<string, PersonShape>();

  constructor(asset: PeopleAsset) {
    this.#mixer = new BodyMixer(asset);
  }

  build(look: CharacterLook, lod: PersonLod): PersonShape {
    const key = personKey(look, lod);
    let shape = this.#cache.get(key);
    if (!shape) this.#cache.set(key, (shape = this.#make(look, lod, key)));
    return shape;
  }

  /** Frees a shape that nobody shows any more; the next `build` makes it again. */
  forget(shape: PersonShape): void {
    this.#cache.delete(shape.key);
    shape.geometry.dispose();
  }

  #make(look: CharacterLook, lod: PersonLod, key: string): PersonShape {
    return shapeOf(this.#mixer.mix(look, lod), key, lod);
  }
}

export function shapeOf({ position, normal, uv, color, joint, weight, index, joints, inverseBind, height }: PersonArrays, key: string, lod: PersonLod): PersonShape {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true));
  geometry.setAttribute('uv', new BufferAttribute(uv, 2));
  geometry.setAttribute('color', new BufferAttribute(color, 4, true));
  geometry.setAttribute('skinIndex', new BufferAttribute(joint, 4));
  geometry.setAttribute('skinWeight', new BufferAttribute(weight, 4, true));
  geometry.setIndex(new BufferAttribute(index, 1));
  // Room for every pose: arms up, lying down, jumping.
  geometry.boundingSphere = new Sphere(new Vector3(0, height * 0.5, 0), height * 0.85);
  return { key, lod, geometry, triangles: index.length / 3, joints, inverseBind, height };
}
