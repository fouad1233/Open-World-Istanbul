/** The fine level of the player on the preview page. */
import type { DataArrayTexture } from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { CharacterLook } from '@contracts';
import { inflate, parsePeople } from '../asset.ts';
import { shapeOf } from '../body.ts';
import { heroPictures } from '../hero-look.ts';
import { HeroMixer, HERO_SIZE, readHeroPicture, readHeroSkin, scalpOf } from '../hero.ts';
import { createPerson, heroPictureUrl, heroSkinTextures, heroSkinUrl, type HeroSkinTextures, heroUrl, palettes, peopleUrl, personMaterial, type PersonMesh } from '../index.ts';

let mixer: HeroMixer, skin: HeroSkinTextures;
const pictures = new Map<string, DataArrayTexture>();
const read = async (url: string): ReturnType<typeof parse> => parse(await fetch(url));
const parse = async (reply: Response): Promise<ReturnType<typeof parsePeople>> => parsePeople(await inflate(new Uint8Array(await reply.arrayBuffer())));

/** Loads the body and, for every pair of top and bottom there is, the pictures. */
export async function loadHero(): Promise<void> {
  mixer = new HeroMixer(await read(peopleUrl()), await read(heroUrl()));
  skin = heroSkinTextures(await readHeroSkin(heroSkinUrl(), 1), 1);
}

export async function dressHero(look: CharacterLook): Promise<void> {
  const names = mixer.pictures(look), key = names.join();
  if (!pictures.has(key)) pictures.set(key, heroPictures(await readHeroPicture([...names, 'small'].map((n) => n && heroPictureUrl(n)), HERO_SIZE), HERO_SIZE));
}

export function heroPerson(look: CharacterLook): PersonMesh {
  const person = createPerson(look, shapeOf(mixer.mix(look), 'hero', 0));
  person.mesh.material = personMaterial({ row: uniform(palettes.add(look)), hero: { skin, pictures: pictures.get(mixer.pictures(look).join())!, scalp: uniform(scalpOf(look)) } });
  return person;
}
