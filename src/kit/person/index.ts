/** People: bodies, clothes, colours. Movement lives in `motion/`. */
import type { CharacterLook } from '@contracts';
import { inflate, parsePeople } from './asset.ts';
import { BodyBuilder } from './body.ts';
import { loadLayers } from './layers.ts';
import type { PersonLod, PersonShape } from './types.ts';

let builder: BodyBuilder | null = null;
let loading: Promise<void> | null = null;

/** Downloads bodies and textures once; every later call returns the same promise. */
export function loadPersonAssets(): Promise<void> {
  loading ??= (async () => {
    const base = new URL(`${import.meta.env.BASE_URL}characters/`, document.baseURI);
    const reply = await fetch(new URL('people.bin.gz', base));
    if (!reply.ok) throw new Error(`people.bin.gz: ${reply.status}`);
    const asset = parsePeople(await inflate(new Uint8Array(await reply.arrayBuffer())));
    await loadLayers(base, asset.layers);
    builder = new BodyBuilder(asset);
  })();
  return loading;
}

const ready = (): BodyBuilder => {
  if (!builder) throw new Error('Call and await loadPersonAssets() first');
  return builder;
};

/** Cached: people with the same body and outfit get the same object. */
export const buildPerson = (look: CharacterLook, lod: PersonLod): PersonShape => ready().build(look, lod);

/** Frees the buffers of a shape that nobody shows any more. */
export const forgetPerson = (shape: PersonShape): void => ready().forget(shape);

export { personMaterial, type PersonMaterialOptions } from './material.ts';
export { palettes, paletteOf } from './palette.ts';
export { createPerson, type PersonMesh } from './person-mesh.ts';
export { SLOTS, SLOT_COUNT, type PersonLod, type PersonShape, type Slot } from './types.ts';
export { BONES, BONE_COUNT, boneIndex, type BoneName } from './skeleton.ts';
