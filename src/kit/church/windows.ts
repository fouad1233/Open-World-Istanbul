import type { ModelBuilderApi } from '@contracts';
import { archFrame, face, type Head, openingPoints, type Surface, SURF, use } from './shapes.ts';

/** One arched window drawn on a wall face. */
export interface ArchWindow {
  w: number;
  h: number;
  head?: Head;
  /** `window` lights up at night for some panes, `stained-glass` glows in colours. */
  glass?: string;
  trim?: Surface;
  /** Width of the raised frame; 0 = none. */
  band?: number;
  /** Glazing bars: columns, rows. */
  bars?: readonly [number, number];
  sill?: boolean;
}

/** Arched window on a flat wall face: glass, voussoir frame, bars and sill. */
export function archWindow(b: ModelBuilderApi, s: ArchWindow, x = 0, y = 0, z = 0): void {
  if (b.lod === 2) return;
  const head = s.head ?? 'round', band = s.band ?? s.w * 0.14;
  b.mat(s.glass ?? 'window');
  face(b, openingPoints(s.w, s.h, head, b.lod ? 4 : 8), x, y, z - 0.03);
  if (b.lod) return;
  use(b, s.trim ?? SURF.stone);
  if (band > 0) archFrame(b, s.w, s.h, head, band, 0.14, x, y, z);
  if (s.sill !== false) b.box(s.w + band * 2 + 0.1, 0.12, 0.24, { x, y: y - 0.12, z: z - 0.1, skip: 'k' });
  if (!s.bars) return;
  use(b, SURF.iron);
  const [cols, rows] = s.bars;
  for (let i = 1; i < cols; i++) b.box(0.05, s.h - s.w * 0.25, 0.04, { x: x - s.w / 2 + (s.w * i) / cols, y, z: z - 0.05, skip: 'tbk' });
  for (let i = 1; i <= rows; i++) b.box(s.w, 0.05, 0.04, { x, y: y + ((s.h - s.w * 0.4) * i) / rows, z: z - 0.05, skip: 'lrk' });
}

/** The same window at many places of one frame: one draw call for all of them. */
export function windowSet(b: ModelBuilderApi, s: ArchWindow, places: ReadonlyArray<{ x: number; y: number; z?: number }>): void {
  if (b.lod === 2) return;
  if (places.length < 12) {
    for (const p of places) archWindow(b, s, p.x, p.y, p.z ?? 0);
    return;
  }
  b.instances(places.map((p) => ({ x: p.x, y: p.y, z: p.z ?? 0 })), (c) => archWindow(c, s));
}

/** Panelled double door in an arched opening with a stone frame; `tympanum` fills the head with glass. */
export function archDoor(b: ModelBuilderApi, w: number, h: number, opts: { head?: Head; leaf?: Surface; trim?: Surface; tympanum?: boolean } = {}, x = 0, y = 0, z = 0): void {
  if (b.lod === 2) return;
  const head = opts.head ?? 'round';
  const rise = head === 'round' ? w / 2 : head === 'pointed' ? w * 0.8 : head === 'segmental' ? w * 0.18 : 0;
  use(b, opts.leaf ?? SURF.wood);
  face(b, openingPoints(w, h, head, b.lod ? 4 : 8), x, y, z - 0.03);
  use(b, opts.trim ?? SURF.stone);
  archFrame(b, w, h, head, w * 0.16, 0.22, x, y, z);
  if (b.lod) return;
  if (opts.tympanum !== false && rise > 0.3) {
    b.box(w, 0.18, 0.12, { x, y: y + h - rise - 0.09, z: z - 0.08 });
    b.mat('stained-glass');
    face(b, openingPoints(w * 0.9, rise * 0.9, head, 8), x, y + h - rise + 0.09, z - 0.06);
  }
  use(b, opts.leaf ?? SURF.wood);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    b.box(w * 0.34, (h - rise) * 0.24, 0.05, { x: x + sx * w * 0.24, y: y + (h - rise) * (0.08 + i * 0.31), z: z - 0.06, bevel: 0.02, skip: 'k' });
  }
  use(b, SURF.gold);
  for (const sx of [-1, 1]) b.sphere(0.06, { x: x + sx * 0.12, y: y + 1.05, z: z - 0.12, segments: 6 });
}

/** Round window with tracery spokes and stained glass, centred at (x, y). */
export function roseWindow(b: ModelBuilderApi, r: number, opts: { spokes?: number; trim?: Surface } = {}, x = 0, y = 0, z = 0): void {
  if (b.lod === 2) return;
  const n = b.lod ? 8 : 24;
  const circle = (R: number) => Array.from({ length: n }, (_, i) => {
    const a = Math.PI + (i / n) * Math.PI * 2;
    return [R * Math.cos(a), -R * Math.sin(a)] as const;
  });
  b.mat('stained-glass');
  face(b, circle(r), x, y, z - 0.04);
  use(b, opts.trim ?? SURF.pale);
  b.at({ x, y, z, rx: -Math.PI / 2 }, (c) => c.torus(r + 0.08, Math.max(0.08, r * 0.09), { segments: n }));
  if (b.lod) return;
  b.at({ x, y, z, rx: -Math.PI / 2 }, (c) => c.torus(r * 0.32, r * 0.045, { segments: 12 }));
  const spokes = opts.spokes ?? 8;
  for (let i = 0; i < spokes; i++) b.at({ x, y, z: z - 0.08, rz: (i / spokes) * Math.PI * 2 }, (c) => c.box(r * 0.07, r * 0.66, 0.08, { y: r * 0.33, skip: 'tbk' }));
}
