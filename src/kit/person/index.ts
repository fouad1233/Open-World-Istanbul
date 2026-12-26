/** People: bodies, clothes, colours. Movement lives in `motion/`. */
import type { CharacterLook } from '@contracts';
import { inflate, parsePeople } from './asset.ts';
import { BodyBuilder } from './body.ts';
import { loadFabrics } from './detail.ts';
import { readLayer } from './layer-file.ts';
import { loadLayers } from './layers.ts';
import type { PersonLod, PersonShape } from './types.ts';

let builder: BodyBuilder | null = null;
let loading: Promise<void> | null = null;
let layers: Promise<void> | null = null;

const folder = (): URL => new URL(`${import.meta.env.BASE_URL}characters/`, document.baseURI);

/** Where the bodies are, for workers: they do not know the address of the page. */
export const peopleUrl = (): string => new URL('people.bin.gz', folder()).href;

/** The fine level of the player: `hero.ts`. */
export const heroUrl = (): string => new URL('hero.bin.gz', folder()).href;
export const heroSkinUrl = (): string => new URL('hero-skin.webp', folder()).href;
export const heroPictureUrl = (part: string): string => new URL(`hero-${part}.webp`, folder()).href;

/** Only the pictures, for those who build bodies in a worker (`mixer.ts`). `read`: how to get one layer, a job for example. */
export const loadPersonLayers = (read: (url: string) => Promise<Uint8Array> = readLayer): Promise<void> => (layers ??= Promise.all([loadLayers(folder(), read), loadFabrics(new URL('fabric.webp', folder()))]).then(() => undefined));

/** Downloads bodies and textures once; every later call returns the same promise. */
export function loadPersonAssets(): Promise<void> {
  loading ??= (async () => {
    const base = folder();
    const reply = await fetch(new URL('people.bin.gz', base));
    if (!reply.ok) throw new Error(`people.bin.gz: ${reply.status}`);
    const asset = parsePeople(await inflate(new Uint8Array(await reply.arrayBuffer())));
    await loadPersonLayers();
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
export { creases, heroPictures, type HeroLook } from './hero-look.ts';
export { heroSkinTextures, type HeroSkinTextures } from './hero-skin.ts';
export { palettes, paletteOf } from './palette.ts';
export { createPerson, type PersonMesh } from './person-mesh.ts';
export { SLOTS, SLOT_COUNT, OWN_COLOR, type Slot } from './slots.ts';
export type { PersonArrays, PersonLod, PersonShape } from './types.ts';
export { personKey } from './body.ts';
export { bodyOf, luckOf, type Luck } from './traits.ts';
export * from './wardrobe.ts';
export { BONES, BONE_COUNT, boneIndex, type BoneName } from './skeleton.ts';
