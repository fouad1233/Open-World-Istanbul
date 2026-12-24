import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, UnsignedByteType } from 'three/webgpu';
import type { PaintedTexts, SignText } from '@contracts/ext/shopfronts.ts';
import { ShelfPacker, type AtlasSlot } from '@kit/render/shelf-packer.ts';

const PAGE = 2048;
/** Every growth uploads all pages again, so it takes two at a time. */
const STEP = 2;

interface Entry {
  slot: AtlasSlot;
  /** Painted part of the slot in pixels, border included. */
  width: number;
  height: number;
  users: number;
}

const keyOf = ({ text, font }: SignText): string => `${font}|${text}`;

/**
 * The texts of all shops as distance fields in one array of pages. Unlike `signAtlas()` of `@kit/render` it never paints:
 * the job `shopfronts/texts` does that, and the main thread only copies the finished rows.
 */
export class TextAtlas {
  readonly texture: DataArrayTexture;
  readonly #packer = new ShelfPacker(PAGE);
  readonly #texts = new Map<string, Entry>();
  #data = new Uint8Array(PAGE * PAGE * STEP);
  /** The next upload carries every page, not only the changed ones. */
  #whole = true;

  constructor() {
    const t = (this.texture = new DataArrayTexture(this.#data, PAGE, PAGE, STEP));
    t.name = 'shopfronts-texts';
    t.format = RedFormat;
    t.type = UnsignedByteType;
    t.colorSpace = NoColorSpace;
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.onUpdate = () => {
      this.#whole = false;
    };
    t.needsUpdate = true;
  }

  get stats(): { texts: number; pages: number } {
    return { texts: this.#texts.size, pages: this.texture.image.depth };
  }

  /** Keeps a text until `release`. False: nobody has painted it yet. */
  hold(text: SignText): boolean {
    const e = this.#texts.get(keyOf(text));
    if (e) e.users++;
    return !!e;
  }

  release(text: SignText): void {
    const key = keyOf(text), e = this.#texts.get(key);
    if (!e || --e.users > 0) return;
    this.#texts.delete(key);
    this.#packer.release(e.slot);
  }

  /** Takes over painted texts and holds each of them once. Another square may have brought the same text meanwhile. */
  put(texts: readonly SignText[], { sizes, field }: PaintedTexts): void {
    let at = 0;
    texts.forEach((text, i) => {
      const width = sizes[i * 2]!, height = sizes[i * 2 + 1]!;
      if (!this.hold(text)) this.#texts.set(keyOf(text), { slot: this.#copy(field, at, width, height), width, height, users: 1 });
      at += width * height;
    });
  }

  /** Place of a held text: x, y, width and height as shares of the page, and the page. */
  place(text: SignText): [x: number, y: number, w: number, h: number, page: number] {
    const { slot, width, height } = this.#texts.get(keyOf(text))!;
    return [slot.x / PAGE, slot.y / PAGE, width / PAGE, height / PAGE, slot.page];
  }

  #copy(field: Uint8Array, at: number, width: number, height: number): AtlasSlot {
    const slot = this.#packer.allocate(width, height);
    if (slot.page >= this.texture.image.depth) this.#grow();
    for (let y = 0; y < slot.h; y++) {
      const row = (slot.page * PAGE + slot.y + y) * PAGE + slot.x;
      this.#data.fill(0, row, row + slot.w);
      if (y < height) this.#data.set(field.subarray(at + y * width, at + (y + 1) * width), row);
    }
    if (!this.#whole) this.texture.addLayerUpdate(slot.page);
    this.texture.needsUpdate = true;
    return slot;
  }

  #grow(): void {
    const depth = this.texture.image.depth + STEP, data = new Uint8Array(PAGE * PAGE * depth);
    data.set(this.#data);
    this.#data = data;
    // A GPU texture cannot grow; the next draw creates a larger one.
    this.#whole = true;
    this.texture.dispose();
    this.texture.clearLayerUpdates();
    this.texture.image = { data, width: PAGE, height: PAGE, depth };
  }
}
