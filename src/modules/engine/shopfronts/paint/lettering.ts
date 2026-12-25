import type { ModelSign } from '@contracts';
import type { PaintedTexts, SignText } from '@contracts/ext/shopfronts.ts';
import { distanceField } from '@kit/render/distance-field.ts';

/** Pixels per line of text; the distance field keeps the edges sharp far beyond that. */
const LINE = 56, SIZE = LINE * 0.86;
/** Reach of the distance field, also the empty border around a text. */
const SPREAD = 8;
/** Longer texts are painted smaller instead of wider. */
const MAX_WIDTH = 1200;

/** The same faces as the sign atlas of `@kit/render`, so shops and street plates match. */
const FONTS: Record<ModelSign['font'], string> = {
  sans: '700 {}px "Arial Narrow", "Liberation Sans Narrow", Arial, "Liberation Sans", sans-serif',
  serif: '700 {}px Georgia, "Times New Roman", "Liberation Serif", serif',
  display: '900 {}px Impact, "Arial Black", "Liberation Sans", sans-serif',
  plate: '700 {}px "DIN Alternate", "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif',
  neon: 'italic 700 {}px "Brush Script MT", "Segoe Script", "Comic Sans MS", cursive',
};

/** Paints texts as distance fields, one behind the other, rows running upwards as in a texture. */
export function paintTexts(texts: readonly SignText[]): PaintedTexts {
  const c = new OffscreenCanvas(MAX_WIDTH + 80, LINE * 2).getContext('2d', { willReadFrequently: true })!;
  const sizes = new Uint16Array(texts.length * 2), fields = texts.map((t, i) => {
    const [width, height, field] = paint(c, t);
    sizes.set([width, height], i * 2);
    return field;
  });
  const field = new Uint8Array(fields.reduce((n, f) => n + f.length, 0));
  let at = 0;
  for (const f of fields) {
    field.set(f, at);
    at += f.length;
  }
  return { sizes, field };
}

function paint(c: OffscreenCanvasRenderingContext2D, { text, font }: SignText): [width: number, height: number, field: Uint8Array] {
  const lines = text.split('\n'), css = (px: number): string => FONTS[font].replace('{}', px.toFixed(1));
  const measure = (): number => Math.max(...lines.map((l) => c.measureText(l).width), 4);
  c.font = css(SIZE);
  const k = Math.min(1, MAX_WIDTH / measure()), size = SIZE * k, pitch = LINE * k;
  c.font = css(size);
  // Slanted letters lean out of their measured width.
  const width = Math.ceil(measure() + (font === 'neon' ? size * 0.5 : 0)) + SPREAD * 2, height = Math.ceil(pitch * lines.length) + SPREAD * 2;
  // A new size clears the canvas and forgets its font.
  c.canvas.width = width;
  c.canvas.height = height;
  c.font = css(size);
  c.fillStyle = '#fff';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  lines.forEach((l, i) => c.fillText(l, width / 2, SPREAD + (i + 0.54) * pitch));
  const rgba = c.getImageData(0, 0, width, height).data, coverage = new Uint8Array(width * height);
  for (let y = 0, i = 0; y < height; y++) for (let x = 0, from = (height - 1 - y) * width * 4 + 3; x < width; x++, from += 4) coverage[i++] = rgba[from]!;
  return [width, height, distanceField(coverage, width, height, SPREAD)];
}
