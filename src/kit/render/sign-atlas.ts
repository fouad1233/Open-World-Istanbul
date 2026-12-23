import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RedFormat, UnsignedByteType } from 'three/webgpu';
import type { ModelSign } from '@contracts';
import { distanceField } from './distance-field.ts';
import { ShelfPacker, type AtlasSlot } from './shelf-packer.ts';

const PAGE = 2048;
/** Pixels per line of text; the distance field keeps the edges sharp far beyond that. */
const LINE = 56;
/** Reach of the distance field, also the empty border around a text. */
export const SPREAD = 8;
/** Longest texts are painted smaller instead of wider. */
const MAX_WIDTH = 1200;

const FONTS: Record<ModelSign['font'], string> = {
  sans: '700 {}px "Arial Narrow", "Liberation Sans Narrow", Arial, "Liberation Sans", sans-serif',
  serif: '700 {}px Georgia, "Times New Roman", "Liberation Serif", serif',
  display: '900 {}px Impact, "Arial Black", "Liberation Sans", sans-serif',
  plate: '700 {}px "DIN Alternate", "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif',
  neon: 'italic 700 {}px "Brush Script MT", "Segoe Script", "Comic Sans MS", cursive',
};

/** A text in the atlas. Many signs may share it. */
export interface PaintedText {
  slot: AtlasSlot;
  /** Painted part of the slot in pixels, border included. */
  width: number;
  height: number;
  lines: number;
  users: number;
}

/**
 * All sign texts of the city as distance fields in one array of pages. A text is painted once, however many signs
 * carry it; colours belong to the sign, not to the picture.
 */
export class SignAtlas {
  readonly texture: DataArrayTexture;
  readonly #packer = new ShelfPacker(PAGE);
  readonly #texts = new Map<string, PaintedText>();
  #canvas: CanvasRenderingContext2D | null = null;
  #data = new Uint8Array(PAGE * PAGE);
  #pages = 1;
  /** The next upload must carry every page, not only the changed ones. */
  #whole = true;

  constructor() {
    const t = (this.texture = new DataArrayTexture(this.#data, PAGE, PAGE, 1));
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
    return { texts: this.#texts.size, pages: this.#pages };
  }

  acquire(text: string, font: ModelSign['font']): PaintedText {
    const key = `${font}|${text}`;
    let t = this.#texts.get(key);
    if (!t) this.#texts.set(key, (t = this.#paint(text, font)));
    t.users++;
    return t;
  }

  release(text: string, font: ModelSign['font']): void {
    const key = `${font}|${text}`, t = this.#texts.get(key);
    if (!t || --t.users > 0) return;
    this.#texts.delete(key);
    this.#packer.release(t.slot);
  }

  #paint(text: string, font: ModelSign['font']): PaintedText {
    const c = (this.#canvas ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!);
    const lines = text.split('\n');
    const css = (px: number): string => FONTS[font].replace('{}', px.toFixed(1));
    let size = LINE * 0.86;
    c.font = css(size);
    const measure = (): number => Math.max(...lines.map((l) => c.measureText(l).width), 4);
    const wide = measure();
    if (wide > MAX_WIDTH) size *= MAX_WIDTH / wide;
    c.font = css(size);
    const pitch = LINE * (size / (LINE * 0.86));
    // Slanted letters lean out of their measured width.
    const width = Math.ceil(measure() + (font === 'neon' ? size * 0.5 : 0)) + SPREAD * 2, height = Math.ceil(pitch * lines.length) + SPREAD * 2;
    c.canvas.width = width;
    c.canvas.height = height;
    c.font = css(size);
    c.fillStyle = '#fff';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    lines.forEach((l, i) => c.fillText(l, width / 2, SPREAD + (i + 0.54) * pitch));
    const rgba = c.getImageData(0, 0, width, height).data;
    const coverage = new Uint8Array(width * height);
    for (let i = 0; i < coverage.length; i++) coverage[i] = rgba[i * 4 + 3]!;

    const slot = this.#packer.allocate(width, height);
    if (slot.page >= this.#pages) this.#grow();
    const field = distanceField(coverage, width, height, SPREAD);
    const base = slot.page * PAGE * PAGE;
    for (let y = 0; y < slot.h; y++) {
      // Rows of the texture run upwards.
      const row = base + (slot.y + y) * PAGE + slot.x, source = height - 1 - y;
      this.#data.fill(0, row, row + slot.w);
      if (source >= 0) this.#data.set(field.subarray(source * width, (source + 1) * width), row);
    }
    if (!this.#whole) this.texture.addLayerUpdate(slot.page);
    this.texture.needsUpdate = true;
    return { slot, width, height, lines: lines.length, users: 0 };
  }

  #grow(): void {
    const data = new Uint8Array(PAGE * PAGE * ++this.#pages);
    data.set(this.#data);
    this.#data = data;
    // The GPU texture cannot grow; the next draw creates a larger one.
    this.#whole = true;
    this.texture.dispose();
    this.texture.clearLayerUpdates();
    this.texture.image = { data, width: PAGE, height: PAGE, depth: this.#pages };
  }
}

let shared: SignAtlas | null = null;
export const signAtlas = (): SignAtlas => (shared ??= new SignAtlas());
