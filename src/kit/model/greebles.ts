/** Equipment that makes roofs and back walls look used. */
import type { Greeble, PrimitiveOptions, Vec2, Vec3 } from '@contracts';
import { ModelError } from './errors.ts';
import { quadOf } from './flat.ts';
import { compose } from './matrix.ts';
import { lattice } from './panels.ts';
import { HALF_PI, type Pen } from './pen.ts';
import { box, cylinder, lathe, torus } from './solids.ts';
import { tube } from './sweeps.ts';

const ONE = [1, 1, 1] as const;
const at = (p: Pen, x: number, y: number, z: number, fn: () => void): void => p.inside(compose([x, y, z], [0, 0, 0], ONE), fn);
const turned = (p: Pen, r: Vec3, fn: () => void): void => p.inside(compose([0, 0, 0], r, ONE), fn);

/** Floor space each piece needs, for scattering. */
const FOOT: Record<Greeble, Vec2> = { ac: [1, 0.6], tank: [1.2, 1.2], solar: [2.2, 2.2], dish: [0.9, 0.9], vent: [0.5, 0.5], chimney: [1.2, 0.9], antenna: [0.5, 1.4], hatch: [1.1, 1.1] };

/** `variant` 0..1 tells apart pieces of one kind. */
const DRAW: Record<Greeble, (p: Pen, variant: number) => void> = {
  /** Split-unit condenser: fan in front, feet below. */
  ac: (p) => {
    p.setMaterial('plastic', '#dcdcd4');
    box(p, 0.82, 0.56, 0.3, { y: 0.06, bevel: 0.015 });
    if (p.lod > 0) return;
    for (const x of [-0.28, 0.28]) box(p, 0.06, 0.06, 0.34, { x });
    at(p, 0.13, 0.34, -0.152, () => turned(p, [-HALF_PI, 0, 0], () => {
      p.setMaterial('black');
      cylinder(p, 0.215, 0.004, { segments: 24 });
      p.setMaterial('plastic', '#c4c4bc');
      for (const r of [0.215, 0.15, 0.085]) torus(p, r, 0.006, { segments: 20 });
      cylinder(p, 0.04, 0.014, { segments: 12 });
      for (let k = 0; k < 4; k++) turned(p, [0, (k * Math.PI) / 4, 0], () => box(p, 0.42, 0.008, 0.008, { y: 0.006, skip: 'b' }));
    }));
    p.setMaterial('plastic', '#b4b4ac');
    for (let k = 0; k < 6; k++) box(p, 0.16, 0.012, 0.012, { x: -0.28, y: 0.18 + k * 0.055, z: -0.155, skip: 'k' });
    p.setMaterial('rubber');
    tube(p, [[-0.41, 0.2, 0.05], [-0.5, 0.18, 0.05], [-0.52, 0.04, 0.08], [-0.52, 0.02, 0.3]], 0.018, { segments: 5 });
  },
  /** Standing plastic water tank on a frame. */
  tank: (p, variant) => {
    p.setMaterial('plastic', variant < 0.6 ? '#3d6f9e' : '#e4e2da');
    const r = 0.52;
    lathe(p, [[0, 0.3], [r, 0.3], [r, 0.62], [r + 0.03, 0.66], [r + 0.03, 0.74], [r, 0.78], [r, 1.05], [r + 0.03, 1.09], [r + 0.03, 1.17], [r, 1.21], [r, 1.45], [0.3, 1.62], [0.22, 1.64], [0.22, 1.72], [0, 1.74]], { segments: 24 });
    if (p.lod > 0) return;
    p.setMaterial('rust');
    for (const x of [-0.4, 0.4]) for (const z of [-0.4, 0.4]) box(p, 0.05, 0.26, 0.05, { x, z });
    for (const x of [-0.4, 0.4]) box(p, 0.05, 0.05, 0.95, { x, y: 0.25 });
    for (const z of [-0.4, 0.4]) box(p, 0.95, 0.05, 0.05, { z, y: 0.25 });
    p.setMaterial('plastic', '#8d9195');
    tube(p, [[0.5, 0.45, 0], [0.62, 0.45, 0], [0.62, 0.03, 0], [1, 0.03, 0.2]], 0.02, { segments: 6 });
  },
  /** Sloping collector with a lying hot-water tank, on half of the roofs of the south. */
  solar: (p) => {
    p.setMaterial('steel');
    at(p, 0, 1.25, 0.72, () => turned(p, [0, 0, HALF_PI], () => cylinder(p, 0.26, 1.7, { y: -0.85, segments: 20 })));
    const length = Math.hypot(0.9, 1.3);
    at(p, 0, 0.22, -0.78, () => turned(p, [Math.atan2(1.3, 0.9), 0, 0], () => {
      box(p, 1.9, length, 0.05, { z: 0.025, skip: 'f' });
      p.setMaterial('window');
      quadOf(p, 0.95, 0, 0, -0.95, 0, 0, -0.95, length, 0, 0.95, length, 0);
      p.setMaterial('steel');
      if (p.lod === 0) lattice(p, 1.94, length, { pattern: 'vertical', step: 0.97, bar: 0.05, depth: 0.05, border: 0.05 });
    }));
    if (p.lod > 0) return;
    p.setMaterial('metal-painted');
    for (const x of [-0.75, 0.75]) {
      tube(p, [[x, 0, 0.85], [x, 1.05, 0.72]], 0.02, { segments: 4 });
      tube(p, [[x, 0, -0.7], [x, 0.16, -0.7], [x, 1.02, 0.52], [x, 1.02, 0.72]], 0.02, { segments: 4 });
      tube(p, [[x, 0.02, -0.7], [x, 0.02, 0.85]], 0.02, { segments: 4 });
    }
  },
  dish: (p) => {
    p.setMaterial('metal-painted', '#b9bdc0');
    if (p.lod === 0) {
      tube(p, [[0, 0, 0.12], [0, 0.66, 0.12], [0, 0.72, 0.02]], 0.022, { segments: 6 });
      box(p, 0.3, 0.02, 0.3, { z: 0.12 });
    }
    at(p, 0, 0.72, 0, () => turned(p, [-HALF_PI + 0.7, 0, 0], () => {
      const bowl: Vec2[] = [[0, 0], [0.16, 0.012], [0.3, 0.045], [0.4, 0.085]];
      p.setMaterial('plastic', '#d4d3cc');
      lathe(p, bowl.map(([r, y]): Vec2 => [r, y - 0.012]), { segments: 24, caps: false });
      lathe(p, [...bowl].reverse(), { segments: 24, caps: false });
      if (p.lod > 0) return;
      p.setMaterial('metal-painted');
      tube(p, [[0, 0.06, 0.36], [0, 0.42, 0.06]], 0.01, { segments: 4 });
      p.setMaterial('plastic');
      at(p, 0, 0.38, 0.05, () => cylinder(p, 0.028, 0.1, { segments: 8 }));
    }));
  },
  vent: (p) => {
    p.setMaterial('steel');
    cylinder(p, 0.09, 0.5, { segments: 12, caps: false });
    lathe(p, [[0.06, 0.52], [0.2, 0.52], [0.2, 0.55], [0, 0.66]], { segments: 12, caps: false });
    if (p.lod === 0) for (let k = 0; k < 3; k++) turned(p, [0, (k * Math.PI * 2) / 3, 0], () => box(p, 0.012, 0.06, 0.012, { x: 0.085, y: 0.48 }));
  },
  /** Plastered stack with clay pots. */
  chimney: (p) => {
    p.setMaterial('plaster-worn');
    box(p, 0.9, 1.3, 0.5, { bevel: 0.01 });
    p.setMaterial('concrete');
    box(p, 1.04, 0.09, 0.64, { y: 1.3, bevel: 0.015 });
    if (p.lod > 0) return;
    p.setMaterial('brick');
    for (const x of [-0.26, 0.26]) lathe(p, [[0.13, 1.39], [0.11, 1.44], [0.1, 1.75], [0.125, 1.78], [0.125, 1.82], [0.08, 1.82], [0.08, 1.6]], { x, segments: 14, caps: false });
  },
  /** Television aerial. */
  antenna: (p) => {
    if (p.lod > 0) return;
    p.setMaterial('metal-painted', '#9a9fa3');
    tube(p, [[0, 0, 0], [0, 2.4, 0]], 0.018, { segments: 5 });
    at(p, 0, 2.25, 0, () => {
      tube(p, [[0, 0, -0.7], [0, 0, 0.45]], 0.01, { segments: 4 });
      for (let k = 0; k < 9; k++) box(p, 0.24 + k * 0.035, 0.006, 0.006, { z: -0.66 + k * 0.13, y: 0.008 });
      box(p, 0.02, 0.25, 0.006, { y: -0.12, z: 0.44 });
      for (const y of [-0.12, 0.12]) box(p, 0.5, 0.006, 0.12, { y, z: 0.44 });
    });
  },
  hatch: (p) => {
    p.setMaterial('concrete');
    box(p, 1, 0.3, 1, { bevel: 0.01 });
    p.setMaterial('steel');
    box(p, 1.08, 0.05, 1.08, { y: 0.3, bevel: 0.01 });
    if (p.detail) box(p, 0.2, 0.04, 0.03, { y: 0.35, z: -0.4 });
  },
};

export const GREEBLES = Object.keys(DRAW) as Greeble[];

export function greeble(p: Pen, kind: Greeble, opts: PrimitiveOptions = {}, variant = p.rng.next()): void {
  const draw = DRAW[kind];
  if (!draw) throw new ModelError(`there is no "${String(kind)}"; choose from ${GREEBLES.join(', ')}`);
  if (p.lod === 2) return;
  p.placed(opts, () => p.withState(() => draw(p, variant)));
}

/** Scatters equipment over a w x d roof without overlaps, always the same for the same seed. Returns nothing at LOD 2. */
export function clutter(p: Pen, w: number, d: number, opts: { kinds?: readonly Greeble[]; count?: number } = {}): void {
  p.need('w', w, 'd', d);
  const kinds = opts.kinds ?? ['tank', 'solar', 'dish', 'vent', 'chimney', 'antenna', 'dish', 'ac'];
  const count = opts.count ?? Math.min(24, Math.round((w * d) / 12));
  const taken: Array<[x: number, z: number, r: number]> = [];
  // Everything on one roof was put up by people who looked for the same sun.
  const facing = p.rng.range(-0.3, 0.3);
  for (let i = 0; i < count; i++) {
    // The dice are thrown at every level of detail alike, so the same pieces stand in the same places.
    const kind = kinds[Math.floor(p.rng.next() * kinds.length)]!, seat = [p.rng.next(), p.rng.next(), p.rng.next()] as const;
    const [fw, fd] = FOOT[kind], r = Math.hypot(fw, fd) / 2;
    if (w < r * 2 || d < r * 2) continue;
    const x = (seat[0] - 0.5) * (w - r * 2), z = (seat[1] - 0.5) * (d - r * 2);
    if (taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r)) continue;
    taken.push([x, z, r]);
    greeble(p, kind, { x, z, ry: facing + (kind === 'ac' || kind === 'chimney' ? Math.round(seat[2] * 3) * HALF_PI : (seat[2] - 0.5) * 0.3) }, seat[2]);
  }
}
