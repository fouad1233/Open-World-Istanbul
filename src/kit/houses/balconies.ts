import type { ModelBuilderApi, Rng, Vec2, Vec3 } from '@contracts';
import { foliage } from './foliage.ts';
import { arc } from './windows.ts';
import { bar, edges, plate, rod } from './shapes.ts';
import { dice, shade } from './palette.ts';
import { onSite, type Site } from './site.ts';

export type RailingStyle = 'bars' | 'scroll' | 'belly' | 'fretwork' | 'balusters' | 'parapet' | 'modern';

export interface RailingOptions {
  /** Corners in x, z, from left to right as seen from outside. */
  path: readonly Vec2[];
  style?: RailingStyle;
  h?: number;
  color?: string;
  closed?: boolean;
}

function railPanel(b: ModelBuilderApi, l: number, h: number, style: RailingStyle, color?: string): void {
  const r = l / 2;
  switch (style) {
    case 'bars':
    case 'belly':
    case 'scroll': {
      b.mat('iron-black', color ?? '#22252a');
      bar(b, 0, h - 0.05, 0, l, 0.05, 0.05, '');
      bar(b, 0, 0.06, 0, l, 0.03, 0.03, '');
      const n = Math.max(2, Math.round(l / (style === 'scroll' ? 0.16 : 0.12)));
      for (let i = 0; i <= n; i++) {
        const x = -r + (l * i) / n;
        if (style === 'belly') rod(b, [[x, 0.07, 0], [x, 0.2, -0.13], [x, 0.36, -0.15], [x, 0.6, -0.03], [x, h - 0.04, 0]], 0.009, 3);
        else bar(b, x, 0.08, 0, 0.018, (style === 'scroll' ? h * 0.72 : h) - 0.12, 0.018, 'tb');
      }
      if (style === 'scroll') {
        bar(b, 0, h * 0.72 - 0.05, 0, l, 0.025, 0.025, '');
        const m = Math.max(1, Math.round(l / 0.26));
        for (let i = 0; i < m; i++) b.at({ x: -r + ((i + 0.5) * l) / m, y: h * 0.72 - 0.025, rx: -Math.PI / 2 }, () => b.at(0, -0.01, h * 0.115, () => b.torus(h * 0.1, 0.01, { segments: 8 })));
        const c = Math.max(1, Math.round(l / 1.1));
        for (let i = 0; i < c; i++) for (const s of [1, -1]) {
          const x = -r + ((i + 0.5) * l) / c;
          rod(b, arc(x + s * 0.13, h * 0.36, 0.13, s > 0 ? 0 : Math.PI, s > 0 ? Math.PI * 1.6 : -Math.PI * 0.6, 8).map(([px, y]): Vec3 => [px, y, -0.02]), 0.012, 3);
        }
      }
      break;
    }
    case 'fretwork': {
      // Sawn boards with gaps shaped like leaves.
      b.mat('white', color ?? '#f3efe6');
      bar(b, 0, h - 0.08, 0, l, 0.08, 0.1, '');
      bar(b, 0, 0.05, 0, l, 0.07, 0.06, '');
      const n = Math.max(2, Math.round(l / 0.17));
      const k = h - 0.2;
      for (let i = 0; i < n; i++) b.at(-r + ((i + 0.5) * l) / n, 0.12, 0, () => {
        const half: Vec2[] = [[0.03, 0], [0.075, k * 0.12], [0.03, k * 0.3], [0.075, k * 0.5], [0.075, k * 0.62], [0.025, k * 0.82], [0.06, k]];
        b.loft([-0.012, 0.012].map((z) => ({ z, outline: [...half, ...half.map(([x, y]): Vec2 => [-x, y]).reverse()] })), { smooth: false });
      });
      break;
    }
    case 'balusters': {
      b.mat('limestone-pale', color);
      bar(b, 0, h - 0.13, 0, l, 0.13, 0.26, '');
      bar(b, 0, 0, 0, l, 0.12, 0.24, '');
      const n = Math.max(1, Math.round(l / 0.24));
      const k = h - 0.25;
      for (let i = 0; i < n; i++) b.lathe([[0.05, 0], [0.05, 0.05], [0.085, k * 0.28], [0.045, k * 0.62], [0.06, k * 0.9], [0.06, k]], { x: -r + ((i + 0.5) * l) / n, y: 0.12, segments: 7, caps: false });
      break;
    }
    case 'parapet':
      b.mat('plaster', color);
      bar(b, 0, 0, 0.05, l, h - 0.05, 0.1, 'b');
      b.mat('concrete', color ? shade(color, 0.85) : undefined);
      bar(b, 0, h - 0.05, 0.05, l + 0.02, 0.05, 0.16, '');
      break;
    case 'modern':
      b.mat('metal-painted', color ?? '#d8d5cb');
      for (const y of [0.12, 0.36, 0.6, h - 0.05]) bar(b, 0, y, 0, l, 0.04, 0.04, '');
      for (let i = 0, n = Math.max(1, Math.round(l / 1.1)); i <= n; i++) bar(b, -r + (l * i) / n, 0, 0, 0.045, h, 0.045, 'b');
      break;
  }
}

/** Railing along a path. Iron, sawn timber, stone balusters, masonry parapet. */
export function railing(b: ModelBuilderApi, o: RailingOptions): void {
  const h = o.h ?? 0.95, style = o.style ?? 'bars';
  if (b.lod === 2) return;
  for (const e of edges(o.path, o.closed ?? false)) {
    if (e.length < 0.05) continue;
    b.at({ x: e.x, z: e.z, ry: e.ry }, () => {
      if (b.detail) return railPanel(b, e.length, h, style, o.color);
      const solid = style === 'parapet' || style === 'balusters';
      b.mat(solid ? 'plaster' : 'metal-painted', o.color ?? (solid ? undefined : style === 'fretwork' ? '#e8e3d8' : '#3a3d42'));
      if (solid || style === 'fretwork') bar(b, 0, 0, 0, e.length, h, 0.08, 'b');
      else for (const y of [h - 0.06, h * 0.45]) bar(b, 0, y, 0, e.length, 0.07, 0.04, 'b');
    });
  }
}

export interface BalconyOptions {
  w: number;
  depth?: number;
  railing?: RailingStyle;
  railColor?: string;
  /** Slab: stone with moulded edge, bare concrete, or boards. */
  slab?: 'stone' | 'concrete' | 'timber';
  slabColor?: string;
  consoles?: 'scroll' | 'iron' | 'none';
}

/** Balcony on consoles; its floor is at y = 0 and the wall face on z = 0. */
export function balcony(b: ModelBuilderApi, o: BalconyOptions): void {
  const d = o.depth ?? 0.9, r = o.w / 2;
  const kind = o.slab ?? 'stone';
  b.mat(kind === 'stone' ? 'limestone-pale' : kind === 'concrete' ? 'concrete' : 'white', o.slabColor);
  if (b.lod > 0) {
    if (b.lod === 1 || o.railing === 'parapet') b.box(o.w, 0.16, d, { y: -0.16, z: -d / 2, skip: 'k' });
  } else {
    b.box(o.w, 0.09, d, { y: -0.09, z: -d / 2, skip: 'k' });
    b.box(o.w - 0.12, 0.09, d - 0.06, { y: -0.18, z: -(d - 0.06) / 2, skip: 'kt' });
  }
  if (b.detail && (o.consoles ?? 'scroll') !== 'none') {
    const n = Math.max(2, Math.round(o.w / 1.1) + 1);
    if (o.consoles === 'iron') b.mat('iron-black', o.railColor);
    for (let i = 0; i < n; i++) {
      const x = r - 0.18 - ((o.w - 0.36) * i) / (n - 1);
      if (o.consoles === 'iron') {
        rod(b, [[x, -0.18, -d * 0.9], [x, -0.4, -d * 0.45], [x, -0.75, -0.02]], 0.02);
        rod(b, arc(-d * 0.28, -0.36, 0.1, 0, Math.PI * 1.8, 8).map(([z, y]): Vec3 => [x, y, z]), 0.012, 3);
      } else plate(b, [[0, -0.8], [0.08, -0.82], [0.16, -0.7], [0.14, -0.52], [d * 0.45, -0.42], [d * 0.8, -0.36], [d * 0.86, -0.18], [0, -0.18]], 0.2, x);
    }
  }
  const [x, z] = [r - 0.05, -d + 0.05];
  railing(b, { path: [[x, 0], [x, z], [-x, z], [-x, 0]], style: o.railing ?? 'scroll', color: o.railColor });
}

/** Registers a balcony so that equal ones are drawn together. */
export function balconyOn(s: Site, at: { x: number; y: number; z?: number }, o: BalconyOptions): void {
  s.part('balcony', o, at, (b) => balcony(b, o));
}

/** Things people keep on a balcony: pots, a chair, a mop, drying clothes. Floor at y = 0, wall on z = 0. */
export function balconyClutter(b: ModelBuilderApi, o: { w: number; depth?: number; seed?: number }): void {
  if (!b.detail) return;
  clutterOn(b, o.w, o.depth ?? 0.9, dice(b, o.seed));
}

/** `balconyClutter` with a running random source. */
export function clutterOn(b: ModelBuilderApi, w: number, d: number, rng: Rng): void {
  const pots = rng.int(1, 4);
  for (let i = 0; i < pots; i++) flowerPot(b, { x: rng.range(-w / 2 + 0.2, w / 2 - 0.2), z: -d + 0.22, s: rng.range(0.7, 1.2), flower: rng.chance(0.6) ? rng.pick(['#c8322e', '#e889a4', '#f0e2c0', '#c86ab0']) : undefined });
  if (rng.chance(0.4)) {
    b.mat('plastic', rng.pick(['#e8e6df', '#3f6a8f', '#a8432f']));
    b.at({ x: rng.range(-w / 4, w / 4), z: -d * 0.45, ry: rng.range(-1, 1) }, () => {
      b.box(0.42, 0.04, 0.42, { y: 0.42 }).box(0.42, 0.42, 0.04, { y: 0.46, z: 0.2 });
      for (const x of [-0.18, 0.18]) for (const z of [-0.18, 0.18]) bar(b, x, 0, z, 0.035, 0.42, 0.035, 'tb');
    });
  }
}

/** Potted plant. */
export function flowerPot(b: ModelBuilderApi, o: { x?: number; y?: number; z?: number; s?: number; flower?: string } = {}): void {
  if (!b.detail) return;
  b.at({ x: o.x, y: o.y, z: o.z, s: o.s ?? 1 }, () => {
    b.mat('roof-tile', '#b0613f').cylinder(0.1, 0.22, { top: 0.15, segments: 8, caps: false });
    b.mat('leaves', '#4c6e35').sphere(0.14, { y: 0.2, segments: 6, squash: 1.1 });
    b.at(0, 0.36, 0, () => foliage(b, { size: [0.5, 0.42, 0.5], count: 26, leaf: 0.13, seed: 5 }));
    if (o.flower) {
      b.mat('white', o.flower);
      for (let i = 0; i < 5; i++) b.sphere(0.045, { x: Math.cos(i * 2.4) * 0.17, y: 0.4 + (i % 3) * 0.06, z: Math.sin(i * 2.4) * 0.17, segments: 4 });
    }
  });
}

export interface VerandahOptions {
  w: number;
  depth?: number;
  /** Clear height below the beam. */
  h?: number;
  color?: string;
  bays?: number;
  railing?: RailingStyle | 'none';
  /** Bay without railing, counted from the left, where the steps arrive. */
  entrance?: number;
  /** Close the left and right side with railings. */
  sides?: boolean;
  roof?: boolean;
  /** Height of the floor above the ground. */
  floor?: number;
}

/** Timber verandah in front of a wall: turned posts, sawn arches, railing. Wall face on z = 0, ground at y = 0. */
export function verandah(b: ModelBuilderApi, o: VerandahOptions): void {
  const [d, h, y0] = [o.depth ?? 2.2, o.h ?? 2.9, o.floor ?? 0.5];
  const n = o.bays ?? Math.max(1, Math.round(o.w / 2.2));
  const color = o.color ?? '#f5f1e8';
  const pitch = o.w / n;
  if (y0 > 0.05) {
    b.mat('rubble-wall').box(o.w, y0 - 0.08, d, { z: -d / 2, skip: 'kt' });
    b.collideBox(o.w, y0, d, { z: -d / 2 });
    b.mat('wood-deck').box(o.w + 0.1, 0.08, d + 0.05, { y: y0 - 0.08, z: -d / 2, skip: 'k' });
  }
  if (b.lod === 2 && !o.roof) return;
  b.mat('white', color);
  b.box(o.w + 0.1, 0.26, 0.16, { y: y0 + h, z: -d + 0.1 });
  for (const s of [1, -1]) b.box(0.16, 0.26, d, { x: s * (o.w / 2 - 0.05), y: y0 + h, z: -d / 2 });
  if (o.roof) {
    b.mat('white', shade(color, 0.94)).box(o.w + 0.7, 0.07, d + 0.4, { y: y0 + h + 0.26, z: -d / 2 - 0.2 });
    b.mat('roof-tile');
    const [r, z, y] = [o.w / 2 + 0.35, -d - 0.4, y0 + h + 0.33];
    b.quad([r, y, z], [-r, y, z], [-r, y + 0.7, 0], [r, y + 0.7, 0]).tri([r, y, 0], [r, y, z], [r, y + 0.7, 0]).tri([-r, y, z], [-r, y, 0], [-r, y + 0.7, 0]);
  }
  if (b.lod === 2) return;
  onSite(b, (s) => {
    for (let i = 0; i <= n; i++) s.part('post', [h, color], { x: o.w / 2 - 0.08 - ((o.w - 0.16) * i) / n, y: y0, z: -d + 0.1 }, (t) => {
      t.mat('white', color);
      if (!t.detail) return void t.box(0.14, h, 0.14, { skip: 'tb' });
      t.box(0.17, 0.95, 0.17, { skip: 'b' }).lathe([[0.075, 0.95], [0.085, 1], [0.055, 1.1], [0.05, h - 0.75], [0.085, h - 0.62], [0.085, h - 0.55]], { segments: 8, caps: false }).box(0.16, 0.56, 0.16, { y: h - 0.56 });
    });
    if (!b.detail) return;
    // Arched fretwork valance in every bay.
    const span = pitch - 0.2;
    for (let i = 0; i < n; i++) s.part('valance', [span, color], { x: o.w / 2 - (i + 0.5) * pitch, y: y0 + h - 0.62, z: -d + 0.1 }, (t) => {
      t.mat('white', color);
      const curve = arc(0, 0, span / 2, 0, Math.PI, 10).map(([x, y]): Vec2 => [x, (y * 0.5) / (span / 2)]);
      t.loft([-0.02, 0.02].map((z) => ({ z, outline: [...curve, [-span / 2, 0.62], [span / 2, 0.62]] as Vec2[] })), { smooth: false });
      for (let k = 0; k < 9; k++) {
        const a = ((k + 0.5) / 9) * Math.PI;
        t.box(0.05, 0.07, 0.03, { x: (Math.cos(a) * span) / 2.08, y: Math.sin(a) * 0.48 - 0.045 });
      }
    });
  });
  if ((o.railing ?? 'fretwork') === 'none') return;
  const style = (o.railing ?? 'fretwork') as RailingStyle;
  for (let i = 0; i < n; i++) if (i !== o.entrance) {
    const x = o.w / 2 - (i + 0.5) * pitch, r = pitch / 2 - 0.1;
    b.at(0, y0, 0, () => railing(b, { path: [[x + r, -d + 0.1], [x - r, -d + 0.1]], style, color: style === 'fretwork' ? color : undefined, h: 0.85 }));
  }
  if (o.sides ?? true) for (const s of [1, -1]) {
    const x = s * (o.w / 2 - 0.08);
    b.at(0, y0, 0, () => railing(b, { path: s > 0 ? [[x, 0], [x, -d + 0.2]] : [[x, -d + 0.2], [x, 0]], style, color: style === 'fretwork' ? color : undefined, h: 0.85 }));
  }
}

