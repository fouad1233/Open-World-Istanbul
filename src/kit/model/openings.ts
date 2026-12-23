/** Ready-made windows and doors: detailed near, one quad far away. */
import type { DoorOptions, OpeningShape, PrimitiveOptions, Vec2, WindowOptions } from '@contracts';
import { polygon, quadOf } from './flat.ts';
import { inset, openingOutline } from './geometry2d.ts';
import { compose } from './matrix.ts';
import { lattice, slat, within } from './panels.ts';
import { CREASE_COS, HALF_PI, type Pen } from './pen.ts';
import { box, cylinder, sphere, torus } from './solids.ts';

/** How far behind the wall face the glass or the leaf stands. 0 = mounted on a flat wall without a hole. */
interface Depth {
  depth?: number;
}

const IDENTITY = [1, 1, 1] as const;

/** Ground of carved wood: in the shade of its ribs and dark from old polish. */
function ground(p: Pen, fn: () => void): void {
  p.withState(() => {
    const { material, rgb } = p.look();
    p.setLook({ material, rgb: [Math.round(rgb[0] * 0.62), Math.round(rgb[1] * 0.62), Math.round(rgb[2] * 0.62)] });
    p.setAo(0.6);
    fn();
  });
}
const at = (p: Pen, x: number, y: number, z: number, fn: () => void): void => p.inside(compose([x, y, z], [0, 0, 0], IDENTITY), fn);

/** Flat ring between two outlines with its inner and, when asked, outer edge. */
function border(p: Pen, outer: readonly Vec2[], inner: readonly Vec2[], front: number, back: number, outerEdge: boolean): void {
  const s = p.soup.start();
  const ring = (pts: readonly Vec2[], z: number): number[] => pts.map(([x, y]) => s.point(x, y, z));
  const [of, nf, nb, ob] = [ring(outer, front), ring(inner, front), ring(inner, back), ring(outer, back)];
  outer.forEach((_, i) => {
    const j = (i + 1) % outer.length;
    s.quad(of[j]!, of[i]!, nf[i]!, nf[j]!);
    s.quad(nf[j]!, nf[i]!, nb[i]!, nb[j]!);
    if (outerEdge) s.quad(of[i]!, of[j]!, ob[j]!, ob[i]!);
  });
  p.facets(CREASE_COS);
}

/** Raised surround, sill and hood on the wall face. */
function dress(p: Pen, w: number, h: number, outline: readonly Vec2[], o: { surround: number; trim: string; sill?: boolean; hood?: WindowOptions['hood']; standing?: boolean }): void {
  p.setMaterial(o.trim);
  const s = o.surround;
  // The surround of a door stands on the floor, that of a window goes all round.
  if (s > 0) border(p, inset(outline, -s).map(([x, y]): Vec2 => [x, o.standing ? Math.max(0, y) : y]), outline, -0.05, 0, true);
  const wide = w + s * 2;
  if (o.sill) box(p, wide + 0.1, 0.07, 0.15, { y: -0.07, z: -0.055, bevel: 0.012 });
  if (o.hood === 'flat' || o.hood === 'pediment') {
    box(p, wide + 0.06, 0.06, 0.09, { y: h + s, z: -0.045 });
    box(p, wide + 0.18, 0.06, 0.15, { y: h + s + 0.06, z: -0.075, bevel: 0.012 });
  }
  if (o.hood === 'pediment') {
    const [x, y, rise, z] = [wide / 2 + 0.07, h + s + 0.12, wide * 0.2, 0.12];
    polygon(p, [[x, y, -z], [-x, y, -z], [0, y + rise, -z]]);
    quadOf(p, x, y, 0, x, y, -z, 0, y + rise, -z, 0, y + rise, 0);
    quadOf(p, -x, y, -z, -x, y, 0, 0, y + rise, 0, 0, y + rise, -z);
  }
}

export function windowUnit(p: Pen, w: number, h: number, opts: WindowOptions & PrimitiveOptions & Depth = {}): void {
  p.need('w', w, 'h', h);
  if (p.lod === 2) return;
  const { depth = 0, frame = 'wood-painted', glass = 'window', surround = 0, shape = 'rect' } = opts;
  p.placed(opts, () => p.withState(() => {
    if (p.lod === 1) {
      p.setMaterial(glass === 'none' ? frame : glass);
      quadOf(p, w / 2, 0, -0.03, -w / 2, 0, -0.03, -w / 2, h, -0.03, w / 2, h, -0.03);
      return;
    }
    const outline = openingOutline(w, h, shape, 12);
    const z = depth > 0 ? depth : -0.012;
    if (glass !== 'none') {
      p.setMaterial(glass);
      polygon(p, outline.map(([x, y]) => [x, y, z] as const).reverse());
    }
    dress(p, w, h, outline, { surround, trim: opts.trim ?? 'limestone-pale', sill: opts.sill ?? true, hood: opts.hood });
    p.setMaterial(frame);
    const f = Math.min(0.065, w * 0.1);
    border(p, outline, inset(outline, f), z - 0.05, z, depth <= 0);
    if (shape !== 'circle' || opts.panes) glazing(p, w, h, outline, opts.panes ?? [w > 0.7 ? 2 : 1, 1], z - 0.022);
    if (opts.grille) {
      p.setMaterial('iron-black');
      const o = typeof opts.grille === 'string' ? { pattern: opts.grille } : opts.grille;
      at(p, 0, 0, depth > 0.05 ? depth * 0.35 : -0.075, () => lattice(p, w, h, { step: 0.13, bar: 0.016, depth: 0.016, shape, ...o }));
    }
    if (opts.shutters !== undefined) {
      p.setMaterial(opts.shutter ?? 'wood-painted', opts.shutter ? undefined : '#4d6b52');
      const hinge = surround > 0 ? -0.075 : depth > 0 ? -0.025 : -0.085;
      for (const side of [1, -1]) {
        p.inside(compose([(side * w) / 2, 0, hinge], [0, 0, 0], [side, 1, 1]), () => p.inside(compose([0, 0, 0], [0, Math.PI - opts.shutters!, 0], IDENTITY), () => louvres(p, w / 2 - 0.004, h)));
      }
    }
  }));
}

/** Sash bars; the middle one of an even number of columns is a real mullion. */
function glazing(p: Pen, w: number, h: number, outline: readonly Vec2[], [columns, rows]: Vec2, z: number): void {
  at(p, 0, 0, z, () => {
    for (let i = 1; i < columns; i++) {
      const x = (w * i) / columns - w / 2;
      for (const [a, b] of within(outline, [x, -1], [x, h + 1])) slat(p, a, b, i * 2 === columns ? 0.075 : 0.028, 0.044, false);
    }
    for (let i = 1; i < rows; i++) {
      const y = (h * i) / rows;
      for (const [a, b] of within(outline, [-w, y], [w, y])) slat(p, a, b, 0.032, 0.04, false);
    }
  });
}

/** Louvred leaf that runs from the hinge at x = 0 towards +x. */
function louvres(p: Pen, w: number, h: number): void {
  const t = 0.034, stile = Math.min(0.07, w * 0.18);
  for (const x of [stile / 2, w - stile / 2]) box(p, stile, h, t, { x });
  const rails = h > 1.2 ? [0, h * 0.45, h - 0.09] : [0, h - 0.09];
  for (const y of rails) box(p, w - stile * 2, 0.09, t, { x: w / 2, y, skip: 'lr' });
  for (let k = 0; k < rails.length - 1; k++) {
    const y0 = rails[k]! + 0.09, clear = rails[k + 1]! - y0, n = Math.max(1, Math.round(clear / 0.07)), step = clear / n;
    for (let i = 0; i < n; i++) {
      const y = y0 + step * i, a = stile, b = w - stile, z = t * 0.42;
      quadOf(p, b, y, -z, a, y, -z, a, y + step * 0.95, z, b, y + step * 0.95, z);
      quadOf(p, a, y, -z, b, y, -z, b, y + step * 0.95, z, a, y + step * 0.95, z);
    }
  }
}

const LEAF: Record<NonNullable<DoorOptions['style']>, string> = { panel: 'wood-dark', carved: 'wood-dark', glass: 'metal-painted', iron: 'iron-black', roller: 'corrugated' };

export function doorUnit(p: Pen, w: number, h: number, opts: DoorOptions & PrimitiveOptions & Depth = {}): void {
  p.need('w', w, 'h', h);
  if (p.lod === 2) return;
  const { depth = 0, style = 'panel', surround = 0, shape = 'rect' } = opts;
  const leaf = opts.leaf ?? LEAF[style];
  p.placed(opts, () => p.withState(() => {
    if (p.lod === 1) {
      p.setMaterial(style === 'glass' ? 'window' : leaf);
      quadOf(p, w / 2, 0, -0.03, -w / 2, 0, -0.03, -w / 2, h, -0.03, w / 2, h, -0.03);
      return;
    }
    const outline = openingOutline(w, h, shape as OpeningShape, 12);
    // Plane of the leaves' outer face.
    const z = depth > 0 ? depth - 0.05 : -0.035;
    dress(p, w, h, outline, { surround, trim: opts.trim ?? 'limestone-pale', standing: true });
    if (style === 'roller') {
      roller(p, w, h, z + 0.02, leaf);
      return;
    }
    p.setMaterial(opts.frame ?? leaf);
    const f = Math.min(0.07, w * 0.08);
    // The frame stops at the floor.
    const inner = inset(outline, f).map(([x, y]): Vec2 => [x, y < f * 1.01 && y > 0 ? 0 : y]);
    border(p, outline, inner, z - 0.025, z + 0.06, depth <= 0);
    // Leaves are straight; whatever is above them, arch or fanlight, is fixed.
    const spring = Math.max(...outline.filter(([x]) => Math.abs(x) > w / 2 - 1e-4).map(([, y]) => y));
    const top = Math.min(shape === 'rect' ? h - f : spring, h - f - (opts.fanlight ?? 0));
    if (top < h - f - 0.02) {
      const upper = inner.filter(([, y]) => y > top);
      const half = w / 2 - f;
      const field: Vec2[] = [[-half, top], [half, top], ...upper.filter(([x, y]) => !(Math.abs(y - top) < 1e-6 && Math.abs(Math.abs(x) - half) < 1e-6))];
      const solid = style === 'carved';
      p.withState(() => {
        p.setMaterial(solid ? leaf : 'window');
        const panel = (): void => polygon(p, field.map(([x, y]) => [x, y, z + 0.02] as const).reverse());
        if (!solid) {
          panel();
          return;
        }
        ground(p, panel);
        for (const d of [0.04, 0.14]) if (half > d + 0.3) border(p, inset(field, d), inset(field, d + 0.035), z - 0.012, z + 0.02, true);
      });
      box(p, w - f * 2, 0.06, 0.08, { y: top, z: z + 0.015, skip: 'lr' });
      const middle: Vec2 = [0, top + 0.03];
      if (!solid) at(p, 0, 0, z + 0.005, () => {
        const rays = shape === 'rect' ? [] : [30, 60, 90, 120, 150];
        for (const deg of rays) {
          const a = (deg * Math.PI) / 180;
          for (const [q, r] of within(field, middle, [Math.cos(a) * w, top + Math.sin(a) * w])) slat(p, q, r, 0.022, 0.02, false);
        }
      });
    }
    const leaves = opts.leaves ?? (w > 1.3 ? 2 : 1), clear = w - f * 2, wide = clear / leaves - 0.004, open = opts.open ?? 0;
    for (let i = 0; i < leaves; i++) {
      // The hinge is at the outer edge; a leaf runs from it towards +x of its own frame and swings inwards.
      const side = i === 0 ? 1 : -1;
      p.inside(compose([(side * clear) / 2, 0.01, z], [0, 0, 0], [side, 1, 1]), () => p.inside(compose([0, 0, 0], [0, Math.PI + open, 0], [1, 1, -1]), () => {
        p.setMaterial(leaf);
        doorLeaf(p, wide, top - 0.014, style);
      }));
    }
  }));
}

/** One leaf from the hinge at x = 0 to +x, outer face at z = 0 and looking to -z. */
function doorLeaf(p: Pen, w: number, h: number, style: NonNullable<DoorOptions['style']>): void {
  const t = 0.045, stile = Math.min(0.11, w * 0.16), c = w / 2;
  const handle = (x: number): void => {
    p.setMaterial(style === 'carved' ? 'brass' : style === 'panel' ? 'brass' : 'steel');
    if (style === 'glass') {
      cylinder(p, 0.014, Math.min(0.9, h * 0.4), { x, y: h * 0.32, z: -0.06, segments: 8 });
      for (const y of [h * 0.32 + 0.08, h * 0.32 + Math.min(0.9, h * 0.4) - 0.08]) box(p, 0.02, 0.02, 0.06, { x, y, z: -0.03, skip: 'k' });
    } else if (style === 'carved') {
      at(p, x, h * 0.46, -0.03, () => p.inside(compose([0, 0, 0], [HALF_PI, 0, 0], IDENTITY), () => torus(p, 0.055, 0.009, { segments: 16 })));
      sphere(p, 0.024, { x, y: h * 0.46 + 0.04, z: -0.025, segments: 10 });
    } else {
      box(p, 0.045, 0.2, 0.012, { x, y: 0.92, z: -0.006, skip: 'k', bevel: 0.004 });
      box(p, 0.12, 0.022, 0.018, { x: x - 0.045, y: 1.03, z: -0.05, bevel: 0.006 });
    }
  };
  if (style === 'panel' || style === 'carved') {
    const slab = (): void => box(p, w, h, t, { x: c, z: t / 2 });
    if (style === 'carved') {
      ground(p, slab);
      for (const [y, rh] of [[0, 0.06], [0.22, 0.05], [0.72, 0.05], [0.94, 0.06]] as const) box(p, w, h * rh, 0.022, { x: c, y: h * y, z: -0.011, skip: 'k' });
      // Three fields of interlaced ribs between plain rails, as on the wooden leaves of old portals.
      const rows = [[0.06, 0.22], [0.27, 0.72], [0.77, 0.94]] as const;
      for (const [a, b] of rows) {
        const fh = h * (b - a), fw = w - stile * 1.4, step = Math.min(fw / Math.max(2, Math.round(fw / 0.17)), fh / 2);
        at(p, c, h * a, -0.008, () => {
          lattice(p, fw, fh, { pattern: 'diamond', step, bar: 0.02, depth: 0.03, border: 0.03 });
          lattice(p, fw, fh, { pattern: 'grid', step, bar: 0.012, depth: 0.018, border: 0 });
        });
      }
    } else {
      slab();
      const fields = h > 1.6 ? [[0.05, 0.28], [0.33, 0.62], [0.67, 0.95]] : [[0.07, 0.93]];
      for (const [a, b] of fields as Array<[number, number]>) {
        const [y, fh, fw] = [h * a, h * (b - a), w - stile * 1.7];
        at(p, c, y, 0, () => {
          border(p, [[-fw / 2, 0], [fw / 2, 0], [fw / 2, fh], [-fw / 2, fh]], inset([[-fw / 2, 0], [fw / 2, 0], [fw / 2, fh], [-fw / 2, fh]], 0.022), -0.016, 0, true);
          box(p, fw - 0.13, fh - 0.13, 0.018, { y: 0.065, z: -0.009, skip: 'k', bevel: 0.009 });
        });
      }
    }
  } else {
    for (const x of [stile / 2, w - stile / 2]) box(p, stile, h, t, { x, z: t / 2 });
    const rails = style === 'iron' ? [[0, 0.28], [h - stile, stile]] : [[0, 0.16], [h - stile, stile]];
    for (const [y, rh] of rails as Array<[number, number]>) box(p, w - stile * 2, rh, t, { x: c, y, z: t / 2, skip: 'lr' });
    const [y0, y1] = [rails[0]![1]!, h - stile], cw = w - stile * 2;
    p.withState(() => {
      p.setMaterial('window');
      quadOf(p, c + cw / 2, y0, t * 0.6, c - cw / 2, y0, t * 0.6, c - cw / 2, y1, t * 0.6, c + cw / 2, y1, t * 0.6);
    });
    if (style === 'iron') {
      const r = Math.min(0.075, cw / 4), n = Math.max(1, Math.floor(cw / (r * 2.2)));
      at(p, c, y0, 0.012, () => {
        lattice(p, cw, y1 - y0, { pattern: 'vertical', step: cw / (n + 1), bar: 0.014, depth: 0.014, border: 0 });
        for (const y of [r * 1.3, (y1 - y0) / 2, y1 - y0 - r * 1.3]) for (let i = 0; i < n; i++) {
          at(p, (i - (n - 1) / 2) * (cw / n), y, 0, () => p.inside(compose([0, -0, 0], [HALF_PI, 0, 0], IDENTITY), () => torus(p, r, 0.007, { segments: 16 })));
        }
      });
    }
  }
  handle(w - stile * 0.55);
}

/** Closed shop shutter in its guides, with the box of the roll above. */
function roller(p: Pen, w: number, h: number, z: number, material: string): void {
  p.setMaterial(material);
  const boxH = Math.min(0.28, h * 0.12), top = h - boxH, n = Math.max(4, Math.round(top / 0.09)), step = top / n;
  const s = p.soup.start();
  // Each slat is a shallow bow.
  for (let i = 0; i <= n * 3; i++) {
    const y = (step * i) / 3, out = i % 3 === 0 ? 0 : 0.014;
    const a = s.pointUv(w / 2 - 0.03, y, z - out, 0, y), b = s.pointUv(-w / 2 + 0.03, y, z - out, w, y);
    if (i > 0) s.quad(a - 2, b - 2, b, a);
  }
  p.facets(Math.cos(1.1));
  p.setMaterial('metal-painted');
  for (const x of [w / 2 - 0.03, -w / 2 + 0.03]) box(p, 0.06, top, 0.05, { x, z: z - 0.01 });
  box(p, w, boxH, 0.2, { y: top, z: Math.min(z, 0) - 0.02, bevel: 0.01 });
  box(p, w - 0.06, 0.05, 0.04, { z: z - 0.01, skip: 'lr' });
}
