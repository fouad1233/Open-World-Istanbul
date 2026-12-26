/** The fine level of one person, the player: four times the triangles, hair of cards, pictures of their own for the clothes. No three.js: it runs in workers. */
import type { CharacterLook } from '@contracts';
import type { PeopleAsset } from './asset.ts';
import { joinTiles, readTiles, SIZE } from './layer-file.ts';
import { heroFace } from './hero-face.ts';
import { BodyMixer } from './mixer.ts';
import { outfitOf } from './outfit.ts';
import type { PersonArrays } from './types.ts';

/** Numbers of `layer` in `hero.bin.gz`. All pictures share two layers: the top fills the first, the second holds the bottom (half as high) above the shoes. */
export const HERO_LAYER = { top: 100, bottom: 101, small: 102, skin: 103 } as const;
export const HERO_LAYERS = 2;
/** `hero-skin.webp`, texels: the fine picture on top, below it eight tiles that are `low` times smaller. `eye` = place of the iris. */
export const SKIN_SHEET = { width: 2048, height: 1408, low: 4, eye: { x: 1408, y: 1104, size: 300 } } as const;
/** Haircuts made of cards: the scalp shows between them. */
const CARDS = ['short', 'crop'];

/** Parts of the fine file replace the ordinary ones; what it lacks is worn as it is. */
export class HeroMixer {
  readonly #mixer: BodyMixer;
  readonly #fine: ReadonlySet<string>;
  readonly #axes: readonly string[];

  constructor(people: PeopleAsset, fine: PeopleAsset) {
    this.#mixer = new BodyMixer({ ...people, parts: new Map([...people.parts, ...fine.parts]) });
    this.#fine = new Set(fine.parts.keys());
    this.#axes = people.morphs;
  }

  mix(look: CharacterLook): PersonArrays {
    const body = this.#mixer.wear(look, heroOutfit(look), 0, heroFace(this.#axes, look));
    for (const p of body.parts) if (CARDS.includes(p.name)) round(body, p.from, p.to);
    return body;
  }

  /** Names of the pictures that this look needs: top, bottom, small things. */
  pictures(look: CharacterLook): [top: string | null, bottom: string | null] {
    const worn = outfitOf(look).map((w) => w.part).filter((p) => this.#fine.has(p));
    const bottom = worn.find((p) => p === 'jeans' || p === 'trousers') ?? null;
    return [worn.find((p) => TOPS.includes(p)) ?? null, bottom];
  }
}

/** Cards of hair take the light like the round head below them, not each like a little board. */
function round({ position, normal, index }: PersonArrays, from: number, to: number): void {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (let i = from; i < to; i++) for (let k = 0; k < 3; k++) {
    const v = position[index[i]! * 3 + k]!;
    low[k] = Math.min(low[k]!, v);
    high[k] = Math.max(high[k]!, v);
  }
  const x = (low[0]! + high[0]!) / 2, y = low[1]! * 0.6 + high[1]! * 0.4, z = (low[2]! + high[2]!) / 2;
  for (let i = from; i < to; i++) {
    const v = index[i]!, a = position[v * 3]! - x, b = position[v * 3 + 1]! - y, c = position[v * 3 + 2]! - z, size = 90 / Math.hypot(a, b, c);
    // A little of the card stays: otherwise the hair is a ball.
    const n = [normal[v * 4]!, normal[v * 4 + 1]!, normal[v * 4 + 2]!], side = n[0]! * a + n[1]! * b + n[2]! * c < 0 ? -0.29 : 0.29;
    [a, b, c].forEach((w, k) => (normal[v * 4 + k] = Math.round(w * size + n[k]! * side)));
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

/** Fine picture (one byte per texel), then two layers of RGBA; `scale` = 1 or 0.5. */
export async function readHeroSkin(url: string, scale: number): Promise<Uint8Array<ArrayBuffer>> {
  const { width, height, low } = SKIN_SHEET, w = width * scale, h = height * scale, lw = w / low, lh = h / low;
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${url}: ${reply.status}`);
  const picture = await createImageBitmap(await reply.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const context = new OffscreenCanvas(w, h + lh * 2).getContext('2d', { willReadFrequently: true })!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(picture, 0, 0, w, h + lh * 2);
  picture.close();
  const grey = context.getImageData(0, 0, w, h + lh * 2).data, out = new Uint8Array(w * h + lw * lh * 8);
  let o = 0;
  while (o < w * h) out[o] = grey[o++ * 4]!;
  for (let layer = 0; layer < 2; layer++) for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) for (let c = 0; c < 4; c++) out[o++] = grey[((h + layer * lh + y) * w + c * lw + x) * 4]!;
  return out;
}

export { SIZE as HERO_SIZE };
