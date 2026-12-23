import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { Side } from './shell.ts';

type B = ModelBuilderApi;

/** Standard gauge between the rail heads; metre gauge of the nostalgic lines is 1. */
export const GAUGE = 1.435;

export interface AxleOptions {
  r?: number;
  gauge?: number;
  /** Spokes instead of a full disc. */
  spokes?: number;
  /** Node that turns about x. Without it the wheels stand still and cost no draw call. */
  node?: string;
  paint?: string;
  /** Discs on the axle that the brakes grip. */
  brakes?: boolean;
}

/** Two wheels on an axle, standing on the rail at y = 0. */
export function wheelset(b: B, o: AxleOptions = {}): void {
  const { r = 0.42, gauge = GAUGE, spokes = 0, paint = '#3a3632' } = o;
  if (b.lod === 2) {
    b.mat('metal-painted', '#2b2a29').box(gauge + 0.1, r * 1.8, r * 1.6, { skip: 'tb' });
    return;
  }
  const draw = (m: B): void => {
    m.mat('metal-painted', '#2b2a29').at({ x: -gauge / 2, rz: -Math.PI / 2 }, (a) => a.cylinder(0.07, gauge, { segments: 10, caps: false }));
    m.mirrorX((s) => s.at({ x: gauge / 2 - 0.03, rz: -Math.PI / 2 }, (w) => railWheel(w, r, spokes, paint, o.node ? 28 : 14)));
    if (o.brakes && m.detail) m.mat('steel').mirrorX((s) => s.at({ x: gauge * 0.22, rz: -Math.PI / 2 }, (d) => d.cylinder(r * 0.7, 0.06, { segments: 10 })));
  };
  if (o.node && b.detail) b.node(o.node, [0, r, 0], draw);
  else b.at(0, r, 0, draw);
}

/** Wheel with flange, axle along +y, the flange at y = 0. */
export function railWheel(b: B, r: number, spokes = 0, paint = '#3a3632', sides = 28): void {
  const seg = b.lod === 0 ? sides : 12;
  if (!spokes) {
    b.mat('metal-painted', paint).lathe([[0, 0.02], [r * 0.82, 0.03], [r * 0.86, 0], [r + 0.028, 0], [r + 0.026, 0.025]], { segments: seg, caps: false });
    b.mat('steel').lathe([[r + 0.026, 0.025], [r + 0.004, 0.035], [r, 0.12], [r * 0.9, 0.13]], { segments: seg, caps: false });
    b.mat('metal-painted', paint).lathe([[r * 0.9, 0.13], [r * 0.84, 0.1], [r * 0.4, 0.07], [0.12, 0.13], [0.1, 0.16], [0, 0.16]], { segments: seg, caps: false });
    return;
  }
  b.mat('steel').lathe([[r * 0.87, 0], [r + 0.028, 0], [r + 0.026, 0.03], [r + 0.004, 0.04], [r, 0.12], [r * 0.93, 0.125]], { segments: seg, caps: false });
  b.mat('metal-painted', paint).lathe([[r * 0.93, 0.125], [r * 0.86, 0.11], [r * 0.86, 0.02], [r * 0.87, 0]], { segments: seg, caps: false });
  b.lathe([[0, 0.0], [r * 0.2, 0.0], [r * 0.18, 0.15], [0, 0.16]], { segments: 12 });
  if (b.lod === 0) for (let i = 0; i < spokes; i++) b.at({ ry: (i / spokes) * Math.PI * 2 }, (s) => s.box(r * 0.72, 0.045, r * 0.1, { x: r * 0.52, y: 0.05, taper: [1, 0.7] }));
  else b.cylinder(r * 0.87, 0.04, { y: 0.04, segments: seg });
}

export interface BogieOptions extends Omit<AxleOptions, 'node'> {
  /** Distance of the axles. */
  base?: number;
  /** `metro` box frame with air springs, `freight` cast side frame, `tram` low frame between small wheels. */
  kind?: 'metro' | 'freight' | 'tram';
  /** Prefix of the axle nodes: `<axles>.1`, `<axles>.2`. */
  axles?: string;
}

/** Bogie with two axles, centred, standing on the rails. */
export function bogie(b: B, o: BogieOptions = {}): void {
  const { base = 2.2, kind = 'metro', r = kind === 'tram' ? 0.3 : 0.43, gauge = GAUGE } = o;
  if (b.lod === 2) {
    b.mat('metal-painted', '#2b2a29').box(gauge + 0.4, r * 1.9, base + r * 1.6, { skip: 'tb' });
    return;
  }
  for (const [i, z] of [-base / 2, base / 2].entries()) b.at(0, 0, z, (a) => wheelset(a, { ...o, r, brakes: o.brakes ?? kind === 'metro', node: o.axles && `${o.axles}.${i + 1}` }));
  const x = gauge / 2 + 0.24;
  if (b.lod === 1) {
    b.mat('metal-painted', '#2e2f31').mirrorX((s) => s.box(0.12, 0.2, base + 0.5, { x, y: r * 0.8 }));
    return;
  }
  b.mirrorX((s) => {
    s.mat('metal-painted', kind === 'freight' ? '#4a3f37' : '#3b3d40');
    if (kind === 'freight') {
      s.at({ x: x - 0.05, rz: Math.PI / 2 }, (f) => f.extrude([[r - 0.1, -base / 2 - 0.2], [r + 0.12, -base / 2 - 0.2], [r + 0.3, -base * 0.22], [r + 0.3, base * 0.22], [r + 0.12, base / 2 + 0.2], [r - 0.1, base / 2 + 0.2], [r - 0.1, base / 2 - 0.2], [r - 0.26, base * 0.2], [r - 0.26, -base * 0.2], [r - 0.1, -base / 2 + 0.2]], 0.1));
      springs(s, x - 0.02, r - 0.2, 0, 0.055, 3);
    } else {
      s.box(0.13, 0.17, base * 0.56, { x, y: r - 0.08 });
      for (const k of [-1, 1]) s.at({ x, y: r + 0.02, z: k * base * 0.36, rx: k * 0.2 }, (f) => f.box(0.13, 0.17, base * 0.24));
      s.box(0.15, 0.12, 0.42, { x, y: r + 0.12, z: -base / 2 }).box(0.15, 0.12, 0.42, { x, y: r + 0.12, z: base / 2 });
      if (kind === 'metro') s.mat('rubber').lathe([[0.24, 0], [0.29, 0.05], [0.29, 0.12], [0.22, 0.17], [0, 0.17]], { x: x - 0.05, y: r + 0.08, segments: 14 });
    }
    for (const z of [-base / 2, base / 2]) {
      s.mat('metal-painted', '#54565a').at({ x: x + (kind === 'freight' ? 0.02 : 0.06), y: r, z, rz: -Math.PI / 2 }, (c) => c.cylinder(0.13, 0.1, { segments: 12 }).cylinder(0.08, 0.13, { segments: 6 }));
      if (kind === 'metro') springs(s, x, r + 0.14, z, 0.07, 1);
    }
    if (kind === 'metro') s.mat('metal-painted', '#c9a227').at({ x: x + 0.09, y: r + 0.05, z: base * 0.12, rx: 0.5 }, (d) => d.cylinder(0.035, 0.34, { segments: 8 }));
  });
  b.mat('metal-painted', '#303234').box(gauge + 0.3, 0.2, 0.5, { y: r });
  if (kind !== 'freight') for (const k of [-1, 1]) b.at({ x: k * 0.28, y: r - 0.02, z: k * base * 0.27, rz: Math.PI / 2 }, (m) => m.cylinder(0.2, 0.62, { y: -0.31, segments: 12 }));
}

function springs(b: B, x: number, y: number, z: number, r: number, n: number): void {
  b.mat('metal-painted', '#6b5a3c');
  // Wavy sleeves instead of real coils: nobody looks that close under a train.
  const coil = Array.from({ length: 6 }, (_, k): [number, number] => [k % 2 ? r + 0.012 : r - 0.014, k * 0.035]);
  for (let i = 0; i < n; i++) b.lathe(coil, { x, y, z: z + (i - (n - 1) / 2) * r * 2.3, segments: 7 });
}

/** Coupler at the car end, looking to -Z: `auto` with electric head, `bar` between cars of a set, `hook` screw coupling, `folded` behind a flap. */
export function coupler(b: B, kind: 'auto' | 'bar' | 'hook' = 'auto', o: { y?: number; reach?: number } = {}): void {
  const { y = 0.85, reach = 0.45 } = o;
  if (b.lod > 0) {
    if (kind === 'auto' && reach > 0) b.mat('metal-painted', '#4b4f54').box(0.34, 0.3, reach + 0.08, { y: y - 0.15, z: -(reach + 0.08) / 2 });
    return;
  }
  b.at(0, y, 0, (c) => {
    if (kind === 'hook') {
      c.mat('iron-black').box(0.3, 0.3, 0.06, { y: -0.15, z: -0.03 }).tube([[0, 0, 0], [0, 0, -0.2], [0, 0.07, -0.28], [0, 0.1, -0.22]], 0.03, { elbow: 0.05 });
      c.chain([[0, 0, -0.18], [0, -0.42, -0.12]], 0.018, { link: 0.13 });
      return;
    }
    if (reach > 0) c.mat('iron-black').at({ rx: -Math.PI / 2 }, (m) => m.cylinder(0.07, reach, { segments: 10 }));
    if (kind === 'bar') return;
    c.mat('metal-painted', '#4b4f54').box(0.36, 0.3, 0.16, { y: -0.15, z: -reach, bevel: 0.03 }).cone(0.09, 0.01, { x: 0.08, z: -reach });
    c.mat('steel').at({ x: 0.08, z: -reach - 0.08, rx: -Math.PI / 2 }, (m) => m.cone(0.07, 0.12, { segments: 10 })).at({ x: -0.08, z: -reach - 0.081, rx: -Math.PI / 2 }, (m) => m.cylinder(0.08, 0.01, { segments: 12 }));
    c.mat('plastic', '#2f3338').box(0.3, 0.12, 0.2, { y: -0.29, z: -reach + 0.03 });
  });
}

/** Pair of side buffers at a car end that looks to -Z. */
export function buffers(b: B, o: { y?: number; spread?: number; reach?: number; paint?: string } = {}): void {
  const { y = 1.05, spread = 1.75, reach = 0.6 } = o;
  if (b.lod === 2) return;
  b.mirrorX((s) => s.at({ x: spread / 2, y, rx: -Math.PI / 2 }, (m) => {
    m.mat('metal-painted', o.paint ?? '#2a2b2d').box(0.34, 0.03, 0.34, { z: 0 }).cylinder(0.11, reach * 0.6, { top: 0.09, segments: 12 });
    m.mat('steel').cylinder(0.065, reach - 0.04, { segments: 10 }).lathe([[0, reach - 0.06], [0.2, reach - 0.05], [0.24, reach - 0.03], [0.22, reach - 0.012], [0, reach]], { segments: 18 });
  }));
}

/** Boxes, tanks and pipes under a floor between two bogies. `y` is the underside of the floor. */
export function underfloor(b: B, o: { from: number; to: number; y: number; w: number; low?: number; paint?: string }): void {
  const { from, to, y, w, low = 0.32 } = o, long = to - from;
  if (b.lod === 2 || long < 0.6) return;
  b.mat('metal-painted', o.paint ?? '#33363a');
  if (b.lod === 1) {
    b.box(w * 0.8, y - low - 0.1, long * 0.9, { y: low + 0.1, z: (from + to) / 2, skip: 't' });
    return;
  }
  let z = from + 0.1, i = 0;
  const kinds = [1.5, 0.9, 2, 1.1, 0.7, 1.7];
  while (z < to - 0.5) {
    const l = Math.min(kinds[i % kinds.length]!, to - z - 0.05), h = (y - low) * (0.72 + 0.28 * ((i * 7) % 4) / 3);
    if (i % 4 === 3) b.mirrorX((s) => s.mat('metal-painted', '#56595d').at({ x: w * 0.3, y: y - 0.24, z, rx: Math.PI / 2 }, (t) => t.cylinder(0.19, l, { segments: 12 })));
    else {
      b.mat('metal-painted', i % 2 ? '#3d4145' : '#2f3235').box(w * 0.86, h, l, { y: y - h, z: z + l / 2, skip: 't', bevel: 0.02 });
      b.mat('metal-painted', '#4c5156').mirrorX((s) => s.box(0.02, h * 0.7, l * 0.42, { x: w * 0.43, y: y - h * 0.85, z: z + l * 0.27, skip: 'tl' }).box(0.02, h * 0.7, l * 0.42, { x: w * 0.43, y: y - h * 0.85, z: z + l * 0.73, skip: 'tl' }));
    }
    z += l + 0.12;
    i++;
  }
}

/** Sand box, brake shoes and leaf spring of a rigid axle: for two-axle trams and wagons. Drawn at one axle, `side` 1 = right. */
export function axleGuard(b: B, side: Side, o: { x: number; r: number; top: number; paint?: string }): void {
  const { x, r, top } = o;
  if (b.lod > 0) return;
  b.mat('metal-painted', o.paint ?? '#2d2e30').at({ x: x * side - 0.04 }, (g) => {
    for (const k of [-1, 1]) g.box(0.08, top - r + 0.14, 0.07, { y: r - 0.14, z: k * 0.17 });
    g.box(0.16, 0.2, 0.24, { y: r - 0.1 });
    for (let i = 0; i < 4; i++) g.box(0.09, 0.022, 1.05 - i * 0.24, { y: r + 0.2 - i * 0.024 });
    for (const k of [-1, 1]) g.box(0.06, 0.16, 0.05, { y: r + 0.2, z: k * 0.5 });
  });
}

/** A step that hangs under a door. */
export function footboard(b: B, at: Vec3, w: number, o: { depth?: number; drop?: number } = {}): void {
  const { depth = 0.26, drop = 0.35 } = o;
  b.at(at[0], at[1], at[2], (s) => {
    s.mat('wood-dark').box(depth, 0.04, w);
    if (s.detail) for (const z of [-w / 2 + 0.05, w / 2 - 0.05]) s.mat('iron-black').box(0.04, drop, 0.03, { x: 0, y: 0, z });
  });
}
