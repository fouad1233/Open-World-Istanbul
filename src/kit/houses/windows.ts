import type { ModelBuilderApi, OpeningSpec, Rng, Vec2 } from '@contracts';
import { bar, face, outlineOf, pane, plate, rim, rod, slab } from './shapes.ts';
import { shade } from './palette.ts';

export interface WindowOptions {
  /** Clear opening in metres. */
  w: number;
  h: number;
  shape?: OpeningSpec['shape'];
  /** Division of the glass: `sash` slides up and down, `cross` has a fixed upper light, `casement` two leaves, `grid` small panes, `modern` one mullion. */
  bars?: 'sash' | 'cross' | 'casement' | 'grid' | 'modern' | 'none';
  frame?: string;
  /** Surround on the wall. `hood` adds a small cornice, `pediment` a triangle, `keystone` a stone frame with a wedge. */
  trim?: 'none' | 'board' | 'hood' | 'pediment' | 'keystone' | 'sill';
  trimColor?: string;
  /** Material of the surround; default smooth painted wood or stucco. */
  trimMat?: string;
  shutters?: 'none' | 'louver' | 'iron' | 'iron-closed' | 'roller';
  shutterColor?: string;
  /** Lattice (kafes) over the lower half. */
  lattice?: boolean;
  /** Iron bars: straight or bulging. */
  grille?: 'none' | 'bars' | 'belly';
  flowers?: boolean;
  /** Depth of the glass behind the wall face. */
  reveal?: number;
}

const REVEAL = 0.14;
/** Day: glass and curtains. Night: the same colours glow, so pale panes are lit rooms. */
const DARK = ['#28333a', '#2f3b42', '#242c31'];
const CURTAINED = ['#a79a80', '#b8a482', '#9c9a90', '#c0a274'];

/** Glass with curtains behind it. `rng` decides which rooms are lit at night. */
export function windowPane(b: ModelBuilderApi, o: WindowOptions, rng: Rng): void {
  if (o.shutters === 'iron-closed') return;
  const { w, h } = o;
  const dark = rng.pick(DARK), pale = rng.pick(CURTAINED), kind = rng.next(), cut = rng.range(0.3, 0.75);
  const z = b.lod === 0 ? (o.reveal ?? REVEAL) : -0.09 * b.lod;
  b.mat('window', b.lod > 0 && kind > 0.55 ? pale : dark);
  if (b.lod > 0) return face(b, 0, 0, z, w, h);
  pane(b, outlineOf(w, h, o.shape), z);
  if (kind < 0.35 || (o.shape && o.shape !== 'rect' && kind < 0.6)) return;
  b.mat('window', pale);
  if (kind < 0.7) for (const s of [1, -1]) face(b, s * w * 0.37, 0, z - 0.006, w * 0.26, h);
  else if (kind < 0.85) face(b, 0, h * (1 - cut), z - 0.006, w, h * cut);
  else pane(b, outlineOf(w, h, o.shape), z - 0.006);
}

function glazingBars(b: ModelBuilderApi, o: WindowOptions, z: number): void {
  const { w, h } = o;
  const t = 0.045;
  const upright = (x: number, y: number, hh: number, tt = t): void => bar(b, x, y, z, tt, hh, 0.04, 'ktb');
  const cross = (y: number, tt = t, x = 0, ww = w): void => bar(b, x, y - tt / 2, z, ww, tt, 0.04, 'klr');
  const top = o.shape && o.shape !== 'rect' && o.shape !== 'segmental' ? h - w / 2 : h;
  switch (o.bars ?? 'sash') {
    case 'sash':
      cross(h * 0.5, 0.075);
      upright(0, h * 0.5, h * 0.5);
      if (w > 1.15) upright(0, 0, h * 0.5);
      break;
    case 'cross': {
      const y = Math.min(top, h * 0.72);
      cross(y, 0.07);
      upright(0, 0, h, 0.07);
      break;
    }
    case 'casement':
      upright(0, 0, h, 0.08);
      cross(h * 0.36, 0.03);
      cross(h * 0.68, 0.03);
      break;
    case 'grid': {
      const [nx, ny] = [Math.max(2, Math.round(w / 0.3)), Math.max(3, Math.round(h / 0.38))];
      for (let i = 1; i < nx; i++) upright(-w / 2 + (w * i) / nx, 0, h, 0.028);
      for (let i = 1; i < ny; i++) cross((h * i) / ny, 0.028);
      break;
    }
    case 'modern':
      upright(w > 1.3 ? w * 0.17 : 0, 0, h, 0.08);
      break;
    default:
  }
}

/** One louvered shutter leaf, hinged at its -x side, standing in front of the wall. */
function louverLeaf(b: ModelBuilderApi, x: number, w: number, h: number, z: number, color: string): void {
  b.mat('white', shade(color, 0.72));
  face(b, x, 0, z, w, h);
  b.mat('white', color);
  for (const s of [1, -1]) bar(b, x + s * (w / 2 - 0.03), 0, z - 0.02, 0.06, h, 0.04, 'ktb');
  for (const y of [0, h * 0.5 - 0.035, h - 0.07]) bar(b, x, y, z - 0.02, w - 0.1, 0.07, 0.04, 'klr');
  const n = Math.round(h / 0.11);
  const r = w / 2 - 0.05;
  for (let i = 0; i < n; i++) {
    const y = 0.06 + ((h - 0.12) * i) / n;
    b.quad([x + r, y, z - 0.032], [x - r, y, z - 0.032], [x - r, y + 0.075, z - 0.006], [x + r, y + 0.075, z - 0.006]);
  }
}

function ironLeaf(b: ModelBuilderApi, x: number, w: number, h: number, z: number): void {
  bar(b, x, 0, z, w, h, 0.02, 'tb');
  for (const y of [h * 0.16, h * 0.5, h * 0.84]) bar(b, x, y, z - 0.018, w, 0.06, 0.02, 'klr');
  for (const s of [1, -1]) bar(b, x + s * (w / 2 - 0.025), 0, z - 0.014, 0.05, h, 0.014, 'ktb');
}

function shutters(b: ModelBuilderApi, o: WindowOptions, edge: number): void {
  const { w, h } = o;
  const color = o.shutterColor ?? '#2f4a3c';
  switch (o.shutters) {
    case 'louver':
      for (const s of [1, -1]) {
        const x = s * (w / 2 + edge + w / 4 + 0.02);
        if (b.detail) louverLeaf(b, x, w / 2, h, -0.035, color);
        else {
          b.mat('white', shade(color, 0.85));
          face(b, x, 0, -0.06, w / 2, h);
        }
      }
      break;
    case 'iron':
    case 'iron-closed': {
      b.mat('rust', color);
      if (!b.detail) {
        if (o.shutters === 'iron-closed') face(b, 0, 0, -0.08, w, h);
        else for (const s of [1, -1]) face(b, s * (w * 0.75 + 0.03), 0, -0.08, w / 2, h);
        break;
      }
      if (o.shutters === 'iron-closed') for (const s of [1, -1]) ironLeaf(b, (s * w) / 4, w / 2 - 0.01, h, 0.02);
      // Open leaves never lie quite flat.
      else for (const s of [1, -1]) b.at({ x: (s * w) / 2, z: -0.03, ry: s * 0.22 }, () => ironLeaf(b, (s * w) / 4 + s * 0.02, w / 2, h, -0.02));
      break;
    }
    case 'roller':
      if (!b.detail) break;
      b.mat('white', color);
      bar(b, 0, h - 0.17, 0.02, w, 0.17, 0.1, 'kt');
      break;
    default:
  }
}

function lattice(b: ModelBuilderApi, w: number, h: number, color: string): void {
  b.mat('wood-dark', color);
  const [z, t] = [-0.045, 0.011];
  rim(b, outlineOf(w + 0.04, h, 'rect'), -0.05, z - 0.02, 0);
  const step = 0.105;
  for (const dir of [1, -1]) {
    const n = Math.floor((w + h) / step);
    for (let i = 1; i <= n; i++) {
      // A diagonal strip cut to the frame.
      const c = i * step;
      const [x0, y0] = c <= h ? [0, c] : [c - h, h];
      const [x1, y1] = c <= w ? [c, 0] : [w, c - w];
      if (x1 - x0 < 0.05) continue;
      const p = (x: number, y: number): [number, number, number] => [dir * (x - w / 2), y, z - (dir > 0 ? 0 : 0.008)];
      const q = [p(x0, y0 - t), p(x1 - t, y1), p(x1, y1 + t), p(x0 + t, y0)] as const;
      if (dir > 0) b.quad(q[3], q[2], q[1], q[0]);
      else b.quad(q[0], q[1], q[2], q[3]);
    }
  }
}

function grille(b: ModelBuilderApi, o: WindowOptions, edge: number): void {
  const { w, h } = o;
  b.mat('iron-black');
  const belly = o.grille === 'belly';
  const n = Math.max(3, Math.round(w / 0.14));
  const W = w + Math.min(edge, 0.05) * 2;
  const z = -0.07;
  for (let i = 0; i <= n; i++) {
    const x = -W / 2 + (W * i) / n;
    if (belly) rod(b, [[x, 0, z], [x, h * 0.1, z - 0.13], [x, h * 0.24, z - 0.2], [x, h * 0.42, z - 0.12], [x, h * 0.58, z], [x, h, z]], 0.009, 3);
    else bar(b, x, 0, z, 0.018, h, 0.018, 'tbk');
  }
  for (const y of belly ? [0, h * 0.58, h * 0.8, h] : [0.04, h * 0.5, h - 0.06]) bar(b, 0, y - 0.012, z, W, 0.024, 0.024, 'klr');
  if (belly) bar(b, 0, h * 0.24, z - 0.2, W, 0.024, 0.02, 'klr');
}

function surround(b: ModelBuilderApi, o: WindowOptions): number {
  const kind = o.trim ?? 'board';
  const { w, h } = o;
  if (kind === 'none') return 0;
  const color = o.trimColor ?? '#f3efe6';
  b.mat(o.trimMat ?? 'white', color);
  if (kind === 'sill') {
    bar(b, 0, -0.07, -0.04, w + 0.16, 0.07, 0.12);
    return 0;
  }
  const g = kind === 'keystone' ? 0.17 : 0.11;
  if (!b.detail) {
    if (b.lod === 1) face(b, 0, -g, -0.045, w + g * 2, h + g * 2);
    return g;
  }
  const depth = kind === 'board' || kind === 'hood' ? 0.035 : 0.06;
  rim(b, outlineOf(w, h, o.shape), g, -depth, 0, true);
  bar(b, 0, -0.09, -0.06, w + g * 2 + 0.1, 0.09, 0.15);
  if (kind === 'hood' || kind === 'pediment') {
    const W = w + g * 2 + 0.08;
    bar(b, 0, h + g, -0.03, W, 0.12, 0.06);
    bar(b, 0, h + g + 0.12, -0.075, W + 0.16, 0.055, 0.15);
    if (kind === 'pediment') {
      const y = h + g + 0.175, r = W / 2 + 0.08, rise = W * 0.2;
      slab(b, [[-r, y], [r, y], [0, y + rise]], -0.06, 0.07);
      slab(b, [[-r, y], [0, y + rise], [r, y], [r, y + 0.07], [0, y + rise + 0.075], [-r, y + 0.07]], -0.15, 0.1);
    }
  }
  if (kind === 'keystone') {
    slab(b, [[-0.09, h - 0.02], [0.09, h - 0.02], [0.14, h + 0.3], [-0.14, h + 0.3]], -0.1, 0.1);
    for (const s of [1, -1]) plate(b, [[0, -0.32], [0.05, -0.28], [0.1, -0.09], [0, -0.09]], 0.12, s * (w / 2 + 0.06));
  }
  return g;
}

function flowerBox(b: ModelBuilderApi, w: number): void {
  b.mat('roof-tile', '#a8583c').box(w, 0.17, 0.18, { y: -0.02, z: -0.2 });
  b.mat('leaves');
  const n = Math.ceil(w / 0.2);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / n;
    b.mat('leaves', i % 2 ? '#5d7d3a' : '#6f9147').sphere(0.13, { x, y: 0.1 + (i % 3) * 0.02, z: -0.2, segments: 6 });
    b.mat('white', i % 3 ? '#c8322e' : '#e889a4').sphere(0.05, { x: x + 0.05, y: 0.3 - (i % 2) * 0.05, z: -0.27, segments: 4 });
    b.sphere(0.045, { x: x - 0.06, y: 0.24, z: -0.3, segments: 4 });
  }
}

/** Everything of a window except its glass: sash, surround, shutters, lattice, grille. Origin in the middle of the sill, on the wall face. */
export function windowFrame(b: ModelBuilderApi, o: WindowOptions): void {
  if (b.lod === 2) return;
  const edge = surround(b, o);
  if (b.detail) {
    const z = (o.reveal ?? REVEAL) - 0.05;
    b.mat('white', o.frame ?? '#f3efe6');
    if (o.shutters !== 'iron-closed') {
      rim(b, outlineOf(o.w, o.h, o.shape), -0.06, z - 0.02, z + 0.05);
      glazingBars(b, o, z + 0.02);
    }
    if (o.lattice) lattice(b, o.w, o.h * 0.52, o.shutterColor ?? '#6b4a32');
    if (o.grille && o.grille !== 'none') grille(b, o, edge);
    if (o.flowers) flowerBox(b, o.w * 0.9);
  }
  if (o.shutters && o.shutters !== 'none') shutters(b, o, edge);
}

/** Outlines the wall needs for a window. */
export function windowOpening(o: WindowOptions, x: number, y: number, length: number): OpeningSpec {
  return { x: length / 2 - x, y, w: o.w, h: o.h, shape: o.shape };
}

/** Points of a circular arc, for scrolls and fanlights. */
export function arc(cx: number, cy: number, r: number, from: number, to: number, n: number): Vec2[] {
  return Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const a = from + ((to - from) * i) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
}
