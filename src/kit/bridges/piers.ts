import type { ModelBuilderApi } from '@contracts';
import { type Deck, type Ground, groundAt } from './deck.ts';
import { bar, stack } from './shapes.ts';

/**
 * `wall` full-width blade, `hammerhead` one shaft with a T head, `twin` two columns with a cross beam, `portal` two leaning legs,
 * `round` row of round columns, `slender` tall twin steel legs, `steel` braced steel tower, `stone` masonry with cutwaters.
 */
export type PierKind = 'wall' | 'hammerhead' | 'twin' | 'portal' | 'round' | 'slender' | 'steel' | 'stone';

export interface PierOptions {
  kind?: PierKind;
  /** Width across under the girder. */
  width: number;
  /** Thickness along the bridge. */
  thickness?: number;
  /** Size of the footing beyond the pier; 0 = none. */
  footing?: number;
  /** Rubber fenders and a warning light for piers in the sea. */
  fender?: boolean;
  color?: string;
}

/** One bridge pier: stands on y = 0 of the frame, `h` high, the bridge runs along -Z. */
export function pier(b: ModelBuilderApi, h: number, opts: PierOptions): void {
  const { kind = 'hammerhead', width: w, footing = 0.8, fender = false } = opts;
  const t = opts.thickness ?? { wall: 1.4, hammerhead: 2, twin: 1.6, portal: 1.8, round: 1.5, slender: 2, steel: 4, stone: 4 }[kind];
  const metal = kind === 'steel' || kind === 'slender';
  b.mat(metal ? 'metal-painted' : kind === 'stone' ? 'ashlar-rough' : 'concrete', opts.color ?? (metal ? '#9aa3a7' : undefined));
  const far = b.lod === 2, head = Math.min(h * 0.3, 1.6);
  let foot = w;
  const legs = (x: number, tw: number, td: number, lean = 0): void => {
    for (const k of [-1, 1]) {
      if (far) {
        b.box(tw, h, td, { x: k * x, skip: 'tb' });
        continue;
      }
      stack(b, [{ y: 0, x: k * (x + lean), w: tw * 1.15, d: td * 1.15 }, { y: h - head * 0.6, x: k * x, w: tw, d: td }], { chamfer: Math.min(tw, td) * 0.16, caps: false });
      b.collideBox(tw * 1.1 + lean, h, td * 1.1, { x: k * (x + lean / 2) });
    }
  };
  if (kind === 'wall') {
    foot = w * 0.72;
    stack(b, [{ y: 0, w: foot, d: t }, { y: h * 0.7, w: foot, d: t }, { y: h, w, d: t * 1.05 }], { chamfer: t * 0.3 });
    b.collideBox(foot, h, t);
  } else if (kind === 'hammerhead') {
    foot = Math.max(t, w * 0.28);
    const drop = Math.min(h * 0.35, w * 0.16 + 0.8);
    stack(b, [{ y: 0, w: foot, d: t }, { y: h - drop, w: foot, d: t }], { chamfer: t * 0.25, caps: false });
    stack(b, [{ y: h - drop - 0.01, w: foot, d: t }, { y: h - drop * 0.42, w: w * 0.96, d: t * 1.1 }, { y: h, w, d: t * 1.1 }]);
    b.collideBox(foot, h, t);
  } else if (kind === 'round') {
    const n = Math.max(2, Math.round(w / 6)), step = (w - t * 1.4) / (n - 1);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + t * 0.7 + i * step;
      if (far) b.box(t, h, t, { x, skip: 'tb' });
      else b.cylinder(t / 2, h - head * 0.7, { x, segments: 16, caps: false });
      b.collideCylinder(t / 2, h, { x });
    }
    b.box(w, head * 0.75, t * 1.25, { y: h - head * 0.75, bevel: 0.08 });
  } else if (kind === 'steel') {
    foot = w * 0.8;
    const n = Math.max(1, Math.round(h / (w * 0.55))), corner = (i: number, k: number, d: number): [number, number, number] => {
      const s = 1 - (0.25 * i) / n;
      return [k * foot * 0.5 * s, (h * i) / n, d * t * 0.5 * s];
    };
    for (const k of [-1, 1]) for (const d of [-1, 1]) bar(b, corner(0, k, d), corner(n, k, d), 0.45);
    for (let i = 0; i < n; i++) for (const d of [-1, 1]) {
      bar(b, corner(i, -1, d), corner(i + 1, 1, d), 0.2);
      bar(b, corner(i, 1, d), corner(i + 1, -1, d), 0.2);
      bar(b, corner(i + 1, -1, d), corner(i + 1, 1, d), 0.25);
      if (!far) bar(b, corner(i, d, -1), corner(i + 1, d, 1), 0.2);
    }
    b.box(w * 0.9, 0.5, t * 0.9, { y: h - 0.5 }).collideBox(foot, h, t);
  } else if (kind === 'stone') {
    // Pointed cutwaters against the stream, stepped cap stones.
    const r = t / 2, nose = r * 1.2;
    b.extrude([[-w / 2, -r], [w / 2, -r], [w / 2 + nose, 0], [w / 2, r], [-w / 2, r], [-w / 2 - nose, 0]], h * 0.7, { caps: 'top' });
    b.box(w, h * 0.31, t, { y: h * 0.69, skip: 'b' }).collideBox(w + nose, h, t);
    foot = w + nose;
  } else {
    // twin, portal, slender
    const tw = kind === 'slender' ? t * 0.8 : t, lean = kind === 'portal' ? Math.min(h * 0.12, w * 0.2) : 0;
    legs(w * (kind === 'portal' ? 0.3 : 0.36), tw, t, lean);
    if (!far) b.box(w * (kind === 'slender' ? 0.8 : 1), head, t * 1.15, { y: h - head, bevel: 0.1 });
    if (!far && kind === 'slender' && h > 14) for (let y = h * 0.45; y < h - 5; y += h * 0.45) b.box(w * 0.7, 1.2, t * 0.8, { y });
    foot = w * 0.8 + lean * 2;
  }
  if (b.detail && kind !== 'stone') for (const k of [-0.3, 0.3]) b.mat('rubber').box(0.8, 0.14, 0.7, { x: k * w, y: h });
  if (footing > 0 && !far) {
    b.mat('concrete', '#a5a198').box(foot + footing * 2, footing, t + footing * 2.4, { y: -footing * 0.6, bevel: 0.1 });
    b.collideBox(foot + footing * 2, footing * 0.4, t + footing * 2.4);
  }
  if (fender && b.lod < 2) {
    b.mat('concrete-dark').box(foot + 3.4, 1.6, t + 3.4, { y: -0.6, bevel: 0.2 });
    b.collideBox(foot + 3.4, 1, t + 3.4);
    if (b.detail) {
      b.mat('rubber');
      for (let x = -(foot + 2) / 2; x <= (foot + 2) / 2 + 0.01; x += 2.2) for (const k of [-1, 1]) b.box(0.35, 1.3, 0.3, { x, y: -0.5, z: k * (t / 2 + 1.8) });
      b.mat('led-red').box(0.25, 0.25, 0.25, { x: foot / 2 + 1.2, y: 1.05 });
    }
  }
}

/** Piers under a deck at the given stations, each from the ground up to `drop` metres below the road. */
export function piers(b: ModelBuilderApi, deck: Deck, stations: readonly number[], opts: Omit<PierOptions, 'width'> & { width?: number; ground?: Ground; drop: number }): void {
  const { ground = 0, drop, width = deck.width * 0.8, ...rest } = opts;
  for (const s of stations) {
    const p = deck.at(s), y = groundAt(ground, p[0], p[2]), h = p[1] - drop - y;
    if (h > 0.5) b.at({ x: p[0], y, z: p[2], ry: deck.yaw(s) }, () => pier(b, h, { ...rest, width }));
  }
}

/** Abutment where a bridge meets the hillside: front wall, wing walls, cap. Its face looks along -Z towards the bridge. */
export function abutment(b: ModelBuilderApi, opts: { width: number; h: number; depth?: number; mat?: string; wings?: number }): void {
  const { width: w, h, depth = 5, mat = 'concrete', wings = Math.min(7, h) } = opts;
  if (h < 0.4) return;
  b.mat(mat).box(w, h, depth, { z: depth / 2, skip: 'b' }).collideBox(w, h, depth, { z: depth / 2 });
  if (b.lod === 2) return;
  // Wing walls run back into the bank and get lower with it.
  for (const k of [-1, 1]) b.at({ x: k * (w / 2 + 0.2), rz: Math.PI / 2 }, () => b.extrude([[0, 0], [h * 0.98, 0], [h * 0.98, depth], [h * 0.3, depth + wings], [0, depth + wings]], 0.4, { y: -0.2 }));
  if (b.detail) b.mat('concrete', '#9d998f').box(w + 0.3, 0.35, depth + 0.3, { y: h - 0.35, z: depth / 2 });
}
