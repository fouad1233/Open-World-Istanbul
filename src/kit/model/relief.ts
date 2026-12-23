/** Text that stands out from a wall or a roof edge. */
import type { PrimitiveOptions, Vec2 } from '@contracts';
import { edges, glyph } from './letters.ts';
import { CREASE_COS, type Pen } from './pen.ts';

export interface TextOptions extends PrimitiveOptions {
  /** How far the letters stand out. */
  depth?: number;
  /** Stroke width as a share of the letter height. */
  weight?: number;
  /** Gap between letters as a share of the height. */
  spacing?: number;
  /** Which end of the line, as read, stands at x. */
  align?: 'left' | 'center' | 'right';
}

/** Width of a line in metres, for boards and frames around it. */
export function textWidth(text: string, size: number, opts: Pick<TextOptions, 'weight' | 'spacing'> = {}): number {
  const { weight = 0.14, spacing = 0.12 } = opts;
  let x = 0;
  for (const ch of text) x += (ch === ' ' ? 0.32 : (glyph(ch, 1)?.width ?? 0.5) * (1 - weight) + weight) + spacing;
  return Math.max(0, x - spacing) * size;
}

/** Letters `size` metres high, foot at y = 0, back at z = 0, read from the front. */
export function relief(p: Pen, text: string, size: number, opts: TextOptions = {}): void {
  p.need('size', size);
  // From 150 m letters below half a metre are dust; `sign` paints them instead.
  if (p.lod === 2 || (p.lod === 1 && size < 0.5)) return;
  const { weight = 0.14, spacing = 0.12, depth = size * 0.12, align = 'center' } = opts;
  const total = textWidth(text, size, opts);
  // The reader stands in front, so a line runs from +x to -x.
  const start = align === 'left' ? 0 : align === 'right' ? total : total / 2;
  const missing: string[] = [];
  p.placed(opts, () => {
    let pen = 0;
    for (const ch of text) {
      if (ch === ' ') {
        pen += 0.32 + spacing;
        continue;
      }
      const g = glyph(ch, p.lod === 0 ? 4 : 2);
      if (!g) missing.push(ch);
      for (const stroke of g?.strokes ?? []) {
        const { left, right } = edges(stroke, weight / (1 - weight));
        const place = ([x, y]: Vec2): Vec2 => [start - (pen + weight / 2 + x * (1 - weight)) * size, (weight / 2 + y * (1 - weight)) * size];
        ribbon(p, left.map(place), right.map(place), depth, stroke.closed);
      }
      pen += (g?.width ?? 0.5) * (1 - weight) + weight + spacing;
    }
  });
  if (missing.length) p.doubt(`no letter for ${[...new Set(missing)].map((c) => `"${c}"`).join(', ')}`);
}

/** Front face and flanks of one stroke. `left` and `right` are already in model x, y, seen from the front. */
function ribbon(p: Pen, left: readonly Vec2[], right: readonly Vec2[], depth: number, closed: boolean): void {
  const s = p.soup.start(), n = left.length, segments = closed ? n : n - 1;
  const row = (pts: readonly Vec2[], z: number): number => {
    const first = s.vertexCount;
    for (const [x, y] of pts) s.point(x, y, z);
    return first;
  };
  const [L, R] = [row(left, -depth), row(right, -depth)];
  for (let i = 0; i < segments; i++) s.quad(L + i, R + i, R + ((i + 1) % n), L + ((i + 1) % n));
  if (p.lod === 0) {
    const [l, r] = [row(left, 0), row(right, 0)];
    for (let i = 0; i < segments; i++) {
      const j = (i + 1) % n;
      s.quad(l + i, L + i, L + j, l + j);
      s.quad(R + i, r + i, r + j, R + j);
    }
    if (!closed) {
      s.quad(l, r, R, L);
      s.quad(L + n - 1, R + n - 1, r + n - 1, l + n - 1);
    }
  }
  p.facets(CREASE_COS);
}
