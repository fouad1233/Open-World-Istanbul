import type { ModelBuilderApi, OpeningSpec, Vec2 } from '@contracts';
import { bar, outlineOf, pane, rim, slab } from '../houses/shapes.ts';
import { archRing } from '../ottoman/domes.ts';
import { classicColumn, type Order } from './columns.ts';
import { entablature, pediment, scrollConsole } from './entablature.ts';
import { festoon, reliefPanel } from './relief.ts';
import { lay, MASONRY, type Masonry } from './stone.ts';

/** One window or glazed door of a palace front. */
export interface PalaceWindow {
  w: number;
  h: number;
  /**
   * `plain` moulded frame, `hood` straight cornice, `pediment`, `segment` gables on consoles, `garland` cornice with a festoon,
   * `arched` archivolt with keystone, `triple` three narrow arches on colonnettes, `moorish` arch in a tall framed field (Çırağan),
   * `pointed` two-coloured pointed arch, `tiled` straight window under a pointed field of tiles, `round` oculus, `grille` barred basement window.
   */
  kind?: 'plain' | 'hood' | 'pediment' | 'segment' | 'garland' | 'arched' | 'triple' | 'moorish' | 'pointed' | 'tiled' | 'round' | 'grille';
  /** Small balcony in front. */
  balcony?: boolean;
  /** Carved panel under the sill, this high. */
  apron?: number;
  /** Order of the colonnettes. */
  order?: Order;
  stone?: Masonry;
}

const SHAPES: Partial<Record<NonNullable<PalaceWindow['kind']>, OpeningSpec['shape']>> = { arched: 'round', triple: 'round', moorish: 'round', pointed: 'pointed', round: 'circle' };
const REVEAL = 0.3;
/** Width of one light of a `triple` window. */
const light = (w: number): number => w * 0.27;

/** Holes for `b.wall`, from left to right; `x` = middle of the window from the middle of the wall, `y` = sill. */
export function palaceHoles(o: PalaceWindow, x: number, y: number, wall: number): OpeningSpec[] {
  const shape = SHAPES[o.kind ?? 'plain'];
  const at = (dx: number, w: number, h: number): OpeningSpec => ({ x: wall / 2 - (x + dx), y, w, h, shape });
  return o.kind === 'triple' ? [1, 0, -1].map((i) => at((i * o.w) / 3, light(o.w), o.h)) : [at(0, o.w, o.h)];
}

/** Key of a window for `Parts`. */
export const windowKey = (o: PalaceWindow): string => `window${o.kind}${o.w.toFixed(2)}x${o.h.toFixed(2)}${o.balcony ?? ''}${o.apron ?? ''}${o.order ?? ''}${o.stone?.trim.tint ?? ''}${o.stone?.joinery ?? ''}`;

/** Glass of a window alone; panes light up one by one at night, so they are not instanced. */
export function palacePane(b: ModelBuilderApi, o: PalaceWindow): void {
  const shape = SHAPES[o.kind ?? 'plain'], z = b.detail ? REVEAL - 0.02 : -0.03;
  b.mat('window', '#35424a');
  if (o.kind === 'triple' && b.detail) for (const i of [-1, 0, 1]) b.at((i * o.w) / 3, 0, 0, () => pane(b, outlineOf(light(o.w), o.h, shape, 8), z));
  else pane(b, outlineOf(o.w, o.h, shape === 'circle' && !b.detail ? 'rect' : shape, b.detail ? 8 : 4), z);
}

/** Frame, surround and ornaments of a palace window; sill at y = 0, wall face on z = 0, meant for a hole of `palaceHoles`. */
export function palaceWindow(b: ModelBuilderApi, o: PalaceWindow): void {
  if (!b.detail) return;
  const s = o.stone ?? MASONRY.dolmabahce, kind = o.kind ?? 'plain', { w, h } = o, shape = SHAPES[kind], sw = Math.min(0.24, w * 0.16);
  if (kind === 'triple') return triple(b, o, s);
  const outline = outlineOf(w, h, shape, 8);
  joinery(b, o, outline, s);
  lay(b, s.trim);
  if (kind === 'round') {
    rim(b, outline, sw, -0.1, 0);
    return rim(b, outlineOf(w + sw * 2, h + sw * 2, 'circle', 8).map(([x, y]): Vec2 => [x, y - sw]), 0.06, -0.05, 0);
  }
  bar(b, 0, -0.16, -0.11, w + sw * 2 + 0.24, 0.16, 0.22);
  if (o.balcony) balconet(b, w + 0.9, s);
  if (o.apron) b.at(0, -0.16 - o.apron, 0, () => reliefPanel(b, { w: w + sw, h: o.apron! - 0.06, stone: s.trim }));
  switch (kind) {
    case 'grille': {
      rim(b, outline, sw * 0.8, -0.06, 0, true);
      b.mat('iron-black');
      for (let i = 0; i < 5; i++) b.box(0.03, h, 0.03, { x: ((i + 0.5) / 5 - 0.5) * w, z: 0.06, skip: 'tbk' });
      for (const y of [0.3, 0.7]) b.box(w, 0.03, 0.03, { y: h * y, z: 0.05, skip: 'lrk' });
      return;
    }
    case 'plain': return rim(b, outline, sw, -0.09, 0, true);
    case 'arched': {
      rim(b, outline, sw, -0.12, 0, true);
      const spring = h - w / 2;
      for (const x of [1, -1]) bar(b, x * (w / 2 + sw * 0.6), spring - 0.1, -0.1, sw * 1.5, 0.2, 0.2);
      slab(b, [[-0.12, h - 0.06], [0.12, h - 0.06], [0.2, h + sw * 1.7], [-0.2, h + sw * 1.7]], -0.22, 0.22);
      return;
    }
    case 'moorish': {
      // Archivolt on two colonnettes inside a tall framed field with a cornice.
      const spring = h - w / 2, r = 0.075, field = w + sw * 4.4;
      rim(b, outlineOf(w, w / 2 + 0.12, 'round', 8).map(([x, y]): Vec2 => [x, y + spring - 0.12]), sw, -0.16, 0, true);
      for (const x of [1, -1]) {
        bar(b, x * (w / 2 + sw * 0.5), spring - 0.26, -0.13, sw * 1.5, 0.16, 0.26);
        b.at(x * (w / 2 + sw * 0.5), 0, -0.13, () => classicColumn(b, { h: spring - 0.26, r, order: 'moorish', shaft: s.shaft, trim: s.trim, slight: true, engaged: true }));
        lay(b, s.trim);
        bar(b, x * (field / 2 - 0.06), 0, -0.04, 0.12, h + 0.5, 0.08, 'kbt');
        slab(b, [[x * w * 0.36 - 0.12, h - w * 0.02], [x * w * 0.36 + 0.12, h - w * 0.02], [x * w * 0.36, h + 0.25]], -0.07, 0.07);
      }
      bar(b, 0, h + 0.38, -0.04, field - 0.24, 0.12, 0.08);
      return void b.at(0, h + 0.5, 0, () => entablature(b, { w: field, h: 0.26, out: 0.24, kind: 'course', stone: s.trim }));
    }
    case 'pointed': return archRing(b, w, w * 0.62, h - w * 0.62, sw * 1.6, -0.1, 11, [s.trim.tint, '#a8705c']);
    case 'tiled': {
      rim(b, outline, sw * 0.7, -0.08, 0, true);
      const W = w + sw * 1.6, rise = W * 0.62;
      b.mat('iznik');
      b.at(0, h + 0.18, 0, () => pane(b, outlineOf(W, rise, 'pointed', 8), -0.03));
      lay(b, s.trim);
      bar(b, 0, h + sw * 0.4, -0.07, W + sw, 0.2, 0.14);
      b.at(0, h + 0.18, 0, () => archRing(b, W, rise, 0, sw * 1.3, -0.12, 11, [s.trim.tint, '#a8705c']));
      return;
    }
    default: {
      rim(b, outline, sw, -0.1, 0, true);
      const W = w + sw * 2 + 0.5, y = h + sw + (kind === 'garland' ? Math.min(0.75, w * 0.42) : 0.34);
      if (kind === 'garland') b.at(0, y - 0.14, -0.02, () => festoon(b, { w: w * 0.92, drop: Math.min(0.42, w * 0.26), stone: s.trim }));
      for (const x of [1, -1]) b.at(x * (w / 2 + sw + 0.09), y - 0.45, 0, () => scrollConsole(b, { h: 0.45, out: 0.26, w: 0.17, stone: s.trim }));
      b.at(0, y, 0, () => {
        entablature(b, { w: W, h: 0.24, out: 0.32, kind: 'course', stone: s.trim });
        if (kind === 'pediment' || kind === 'segment') b.at(0, 0.24, -0.06, () => pediment(b, { w: W + 0.2, h: W * (kind === 'segment' ? 0.2 : 0.25), kind: kind === 'segment' ? 'segment' : 'triangle', depth: 0.06, out: 0.24, stone: s.trim }));
      });
    }
  }
}

function joinery(b: ModelBuilderApi, o: PalaceWindow, outline: readonly Vec2[], s: Masonry): void {
  const { w, h } = o, z = REVEAL - 0.06, arched = SHAPES[o.kind ?? 'plain'];
  b.mat('white', s.joinery);
  rim(b, outline, -0.075, z, z + 0.05);
  if (arched === 'circle') return void b.box(0.05, h, 0.04, { z, skip: 'ktb' }).box(w, 0.05, 0.04, { y: h / 2, z, skip: 'klr' });
  const split = arched ? h - w * (arched === 'pointed' ? 0.62 : 0.5) : h > 2 ? h * 0.72 : h * 0.98;
  b.box(0.09, split, 0.05, { z, skip: 'ktb' });
  if (split < h * 0.95) b.box(w, 0.1, 0.06, { y: split - 0.05, z, skip: 'klr' });
  if (arched) for (const a of [0.36, 0.64]) b.at({ y: split, z, rz: (0.5 - a) * Math.PI }, () => b.box(0.045, w * 0.48, 0.04, { skip: 'ktb' }));
  for (const x of [0.25, -0.25]) b.box(0.035, split, 0.03, { x: x * w, z: z + 0.01, skip: 'ktb' });
  for (const y of h > 1.6 ? [0.34, 0.67] : [0.5]) b.box(w, 0.035, 0.03, { y: split * y, z: z + 0.01, skip: 'klr' });
}

/** Three arched lights with colonnettes between them under one cornice. */
function triple(b: ModelBuilderApi, o: PalaceWindow, s: Masonry): void {
  const lw = light(o.w), step = o.w / 3, spring = o.h - lw / 2, sw = (step - lw) / 2;
  for (const i of [-1, 0, 1]) b.at(i * step, 0, 0, () => {
    const outline = outlineOf(lw, o.h, 'round', 8);
    b.mat('white', s.joinery);
    rim(b, outline, -0.06, REVEAL - 0.06, REVEAL);
    b.box(0.05, spring, 0.04, { z: REVEAL - 0.06, skip: 'ktb' }).box(lw, 0.07, 0.04, { y: spring, z: REVEAL - 0.06, skip: 'klr' });
    lay(b, s.trim);
    rim(b, outlineOf(lw, lw / 2 + 0.05, 'round', 6).map(([x, y]): Vec2 => [x, y + spring - 0.05]), sw * 0.9, -0.14, 0, true);
  });
  lay(b, s.trim);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * step;
    b.at(x, 0, -0.03, () => classicColumn(b, { h: spring - 0.05, r: Math.min(0.11, sw * 0.75), order: o.order ?? 'corinthian', shaft: s.shaft, trim: s.trim, engaged: true, slight: true }));
  }
  lay(b, s.trim);
  bar(b, 0, -0.18, -0.15, o.w + 0.4, 0.18, 0.3);
  b.at(0, o.h + sw + 0.1, 0, () => entablature(b, { w: o.w + 0.3, h: 0.28, out: 0.3, kind: 'course', stone: s.trim }));
  if (o.balcony) balconet(b, o.w + 0.6, s);
}

/** Shallow balcony on two consoles with turned balusters. */
function balconet(b: ModelBuilderApi, w: number, s: Masonry): void {
  const d = 0.7, h = 0.95;
  lay(b, s.trim).box(w, 0.2, d, { y: -0.22, z: -d / 2, skip: 'k' }).box(w, 0.1, 0.18, { y: h - 0.12, z: -d + 0.12 });
  for (const x of [1, -1]) {
    b.box(0.18, h, 0.18, { x: x * (w / 2 - 0.09), z: -d + 0.12, skip: 'b' }).box(0.1, 0.1, d - 0.2, { x: x * (w / 2 - 0.09), y: h - 0.12, z: -(d - 0.2) / 2, skip: 'k' });
    b.at(x * (w / 2 - 0.3), -0.82, 0, () => scrollConsole(b, { h: 0.6, out: 0.55, w: 0.22, stone: s.trim }));
  }
  lay(b, s.trim);
  const n = Math.round((w - 0.4) / 0.22);
  for (let i = 0; i < n; i++) b.lathe([[0.05, 0], [0.075, 0.3], [0.035, 0.68], [0.055, h - 0.12]], { x: ((i + 0.5) / n - 0.5) * (w - 0.36), z: -d + 0.12, segments: 4, caps: false });
}
