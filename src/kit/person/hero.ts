/** The fine level of one person, the player: four times the triangles, hair of cards, pictures of their own for the clothes. No three.js: it runs in workers. */
import type { CharacterLook } from '@contracts';
import type { PeopleAsset } from './asset.ts';
import { joinTiles, readTiles, SIZE } from './layer-file.ts';
import { BodyMixer } from './mixer.ts';
import { outfitOf } from './outfit.ts';
import type { PersonArrays } from './types.ts';

/** Numbers of `layer` in `hero.bin.gz`. All pictures share two layers: the top fills the first, the second holds the bottom (half as high) above the shoes. */
export const HERO_LAYER = { top: 100, bottom: 101, small: 102 } as const;
export const HERO_LAYERS = 2;
/** Haircuts made of cards: the scalp shows between them. */
const CARDS = ['short', 'crop'];

/** Parts of the fine file replace the ordinary ones; what it lacks is worn as it is. */
export class HeroMixer {
  readonly #mixer: BodyMixer;
  readonly #fine: ReadonlySet<string>;

  constructor(people: PeopleAsset, fine: PeopleAsset) {
    this.#mixer = new BodyMixer({ ...people, parts: new Map([...people.parts, ...fine.parts]) });
    this.#fine = new Set(fine.parts.keys());
  }

  mix(look: CharacterLook): PersonArrays {
    return this.#mixer.wear(look, heroOutfit(look), 0);
  }

  /** Names of the pictures that this look needs: top, bottom, small things. */
  pictures(look: CharacterLook): [top: string | null, bottom: string | null] {
    const worn = outfitOf(look).map((w) => w.part).filter((p) => this.#fine.has(p));
    const bottom = worn.find((p) => p === 'jeans' || p === 'trousers') ?? null;
    return [worn.find((p) => TOPS.includes(p)) ?? null, bottom];
  }
}

const TOPS = ['jacket', 'tshirt', 'shirt', 'hoodie', 'sweater', 'coat', 'suit'];

function heroOutfit(look: CharacterLook): ReturnType<typeof outfitOf> {
  const worn = outfitOf(look), cards = worn.some((w) => CARDS.includes(w.part));
  // Between the hairs one sees the scalp.
  if (cards) worn[0] = { part: 'head', without: (worn[0]!.without ?? []).filter((z) => z !== 1) };
  return [...worn, { part: 'lashes' }];
}

/** How dark the scalp is below the hair of this look. */
export const scalpOf = (look: CharacterLook): number => (heroOutfit(look).some((w) => CARDS.includes(w.part)) ? 1 : 0);

/** Both layers of the hero as texels, `size` = 1024 or 512. */
export async function readHeroPicture([top, bottom, small]: readonly (string | null)[], size: number): Promise<Uint8Array<ArrayBuffer>> {
  const out = new Uint8Array(size * size * 4 * HERO_LAYERS), half = size / 2;
  for (let i = 0; i < out.length; i += 4) {
    out[i] = out[i + 1] = 128;
    out[i + 2] = 204;
  }
  const read = async (url: string, width: number, height: number): Promise<Uint8Array> => joinTiles(await readTiles(url, width, height), width, height);
  const [a, b, c] = await Promise.all([top && read(top, size, size), bottom && read(bottom, size, half), small && read(small, size, size)]);
  if (a) out.set(a);
  if (b) out.set(b, size * size * 4);
  // Shoes fill the upper half of their sheet.
  if (c) out.set(c.subarray(0, size * half * 4), size * size * 4 + size * half * 4);
  return out;
}

export { SIZE as HERO_SIZE };
