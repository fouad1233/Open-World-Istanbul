import type { ModelBuilderApi, Vec2 } from '@contracts';
import { dip, type Paint } from './paint.ts';
import { bogie, buffers, coupler } from './running-gear.ts';
import type { CarKind } from './set.ts';

type B = ModelBuilderApi;

export type FreightKind = 'box' | 'open' | 'flat' | 'tank' | 'hopper' | 'container';

export interface FreightOptions {
  body?: Paint;
  /** Freight on `open`: heap colour; on `container`: colours of the boxes. */
  load?: Paint | null;
  containers?: readonly Paint[];
  number?: string;
}

const LENGTH: Record<FreightKind, number> = { box: 14, open: 13.4, flat: 14, tank: 12.6, hopper: 12.4, container: 13.8 };
const FLOOR = 1.18;

/** Freight car on two bogies: covered, open with load, flat, tank, hopper, or carrying containers. */
export function freightCar(kind: FreightKind, o: FreightOptions = {}): CarKind {
  const L = LENGTH[kind];
  return { kind: `freight ${kind}`, length: L + 1.2, pivots: [-L / 2 + 2.2, L / 2 - 2.2], draw: (b) => draw(b, kind, L, o) };
}

function draw(b: B, kind: FreightKind, L: number, o: FreightOptions): void {
  const { body = kind === 'tank' ? '#2d3236' : kind === 'hopper' ? '#6d7276' : 'corrugated#7c3f2c', number = '31 75 540 2 118-4' } = o;
  for (const z of [-L / 2 + 2.2, L / 2 - 2.2]) b.at(0, 0, z, (g) => bogie(g, { kind: 'freight', base: 1.8, r: 0.46 }));
  b.mat('metal-painted', '#2e2c2a').box(2.6, 0.22, L, { y: FLOOR - 0.24 });
  if (b.lod < 2) b.box(0.6, 0.3, L - 1, { y: FLOOR - 0.5 });
  b.collideBox(2.7, 0.3, L, { y: FLOOR - 0.3 });
  if (b.detail) {
    // Air tank and brake gear.
    b.mat('metal-painted', '#4a4642').at({ x: 0.7, y: 0.72, z: -0.6, rx: Math.PI / 2 }, (t) => t.cylinder(0.18, 1.2, { segments: 12 }));
    b.mirrorX((s) => s.mat('steel').at({ x: 1.32, y: 0.85, z: 0.9, rz: Math.PI / 2 }, (w) => w.torus(0.2, 0.016, { segments: 14 }).box(0.38, 0.02, 0.02).box(0.02, 0.02, 0.38)));
  }
  for (const e of [1, -1]) b.at({ ry: e > 0 ? 0 : Math.PI }, (q) => q.at({ z: -L / 2 }, (f) => {
    buffers(f, { y: 1.05 });
    coupler(f, 'hook', { y: 1.0 });
    if (f.detail) f.mat('metal-painted', '#4a4642').mirrorX((s) => s.box(0.34, 0.03, 0.26, { x: 1.18, y: 0.5, z: 0.2 }).box(0.03, 0.5, 0.03, { x: 1.33, y: 0.5, z: 0.2 }));
  }));
  BODIES[kind](b, L, body, o);
  if (b.lod < 2) for (const s of [1, -1]) if (kind !== 'flat' && kind !== 'container') b.sign(number, 1.9, 0.18, { x: s * (kind === 'tank' ? 1.33 : 1.44), y: kind === 'tank' ? 1.24 : FLOOR + 0.28, z: -s * (L / 2 - 1.7), ry: (-s * Math.PI) / 2, background: kind === 'tank' ? '#2d3236' : '#4e2a20', color: '#e9e4d8', glow: 0 });
}

const BODIES: Record<FreightKind, (b: B, L: number, body: Paint, o: FreightOptions) => void> = {
  box(b, L, body) {
    const h = 2.35, w = 2.76;
    dip(b, body).box(w, h, L - 0.1, { y: FLOOR });
    b.collideBox(w, h, L - 0.1, { y: FLOOR });
    b.mat('metal-painted', '#8f9290').at({ y: FLOOR + h, z: L / 2 }, (r) => r.at({ rx: -Math.PI / 2 }, (q) => q.extrude(dome(w / 2 + 0.05, 0.38, b.lod === 0 ? 10 : 3), L)));
    if (!b.detail) return;
    b.mirrorX((s) => {
      s.mat('metal-painted', '#5e2f22');
      for (let i = 0; i <= 10; i++) if (i < 4 || i > 6) s.box(0.05, h, 0.08, { x: w / 2 + 0.01, y: FLOOR, z: -L / 2 + 0.1 + (i * (L - 0.2)) / 10 });
      // Sliding door on its rail.
      dip(s, body).box(0.06, h - 0.16, 2.5, { x: w / 2 + 0.05, y: FLOOR + 0.04 });
      s.mat('metal-painted', '#43302a').box(0.05, 0.08, 5.2, { x: w / 2 + 0.06, y: FLOOR + h - 0.1, z: 1.2 }).box(0.05, 0.06, 5.2, { x: w / 2 + 0.05, y: FLOOR - 0.04, z: 1.2 });
      for (const z of [-1.1, 0, 1.1]) s.box(0.03, h - 0.3, 0.06, { x: w / 2 + 0.09, y: FLOOR + 0.1, z });
      for (const z of [-L / 2 + 2, L / 2 - 2]) s.mat('metal-painted', '#8f9290').box(0.03, 0.4, 0.9, { x: w / 2 + 0.02, y: FLOOR + h - 0.62, z });
    });
  },
  open(b, L, body, o) {
    const h = 1.75, w = 2.8, load = o.load === undefined ? 'gravel#4a4745' : o.load;
    b.collideBox(w, load ? h : 0.1, L - 0.1, { y: FLOOR });
    dip(b, body);
    if (b.lod === 2) return void b.box(w, h, L - 0.1, { y: FLOOR });
    b.mirrorX((s) => s.box(0.06, h, L - 0.1, { x: w / 2 - 0.03, y: FLOOR })).box(w, h, 0.06, { y: FLOOR, z: -L / 2 + 0.08 }).box(w, h, 0.06, { y: FLOOR, z: L / 2 - 0.08 }).box(w - 0.1, 0.05, L - 0.2, { y: FLOOR });
    b.mirrorX((s) => {
      s.mat('metal-painted', '#5e2f22').box(0.12, 0.12, L, { x: w / 2, y: FLOOR + h - 0.06 });
      if (s.detail) for (let i = 0; i <= 9; i++) s.box(0.09, h, 0.1, { x: w / 2 + 0.03, y: FLOOR, z: -L / 2 + 0.2 + (i * (L - 0.4)) / 9, taper: [0.6, 1] });
    });
    if (!load) return;
    // Heaps where the grab let go, falling off to the walls.
    b.at({ y: FLOOR + h - 0.32 }, (q) => dip(q, load).warp((x, y, z) => [x, y + 0.4 * (0.6 + 0.4 * Math.cos((z / L) * Math.PI * 6)) * Math.max(0, Math.cos((x / w) * Math.PI)), z], (m) => m.quad([-w / 2 + 0.06, 0, L / 2 - 0.12], [w / 2 - 0.06, 0, L / 2 - 0.12], [w / 2 - 0.06, 0, -L / 2 + 0.12], [-w / 2 + 0.06, 0, -L / 2 + 0.12]), { step: b.detail ? 0.45 : 1.4 }));
  },
  flat(b, L) {
    b.mat('wood-deck', '#7a664e').box(2.7, 0.08, L - 0.1, { y: FLOOR - 0.03 });
    if (b.detail) b.mat('metal-painted', '#5a5f63').mirrorX((s) => {
      for (let i = 0; i < 8; i++) s.box(0.08, 1.1, 0.1, { x: 1.38, y: FLOOR - 0.15, z: -L / 2 + 0.9 + (i * (L - 1.8)) / 7 });
    });
  },
  tank(b, L, body) {
    const r = 1.3, y = 2.5, l = L - 1.2;
    dip(b, body).at({ y, z: -l / 2, rx: Math.PI / 2 }, (t) => t.lathe([[0, 0], [r * 0.6, 0.06], [r * 0.9, 0.2], [r, 0.42], [r, l - 0.42], [r * 0.9, l - 0.2], [r * 0.6, l - 0.06], [0, l]], { segments: b.lod === 0 ? 32 : b.lod === 1 ? 14 : 8 }));
    b.collide({ shape: 'cylinder', center: [0, y, 0], radius: r, halfHeight: l / 2, rotation: [Math.PI / 2, 0, 0] });
    if (b.lod === 2) return;
    b.mat('line-yellow', '#d9862a').at({ y, z: -0.16, rx: Math.PI / 2 }, (t) => t.cylinder(r + 0.008, 0.32, { segments: b.detail ? 32 : 14, caps: false }));
    b.mat('metal-painted', '#4d5256');
    for (const z of [-l / 2 + 1.6, l / 2 - 1.6]) b.box(2.4, 0.75, 0.3, { y: FLOOR - 0.05, z });
    b.cylinder(0.42, 0.22, { y: y + r - 0.08, segments: 16 }).box(0.8, 0.04, 3.4, { y: y + r + 0.04 });
    if (!b.detail) return;
    b.mat('steel').mirrorX((s) => {
      for (const z of [-0.5, 0.2]) s.tube([[1.36, FLOOR - 0.1, z - 0.1], [1.36, y + 0.4, z - 0.1], [0.44, y + r + 0.06, z - 0.1]], 0.018, { segments: 6, elbow: 0.4 });
      for (let i = 0; i < 6; i++) s.box(0.02, 0.02, 0.7, { x: 1.36, y: FLOOR + 0.15 + i * 0.28, z: -0.25 });
      s.tube([[0.42, y + r + 0.06, -1.7], [0.42, y + r + 0.72, -1.7], [0.42, y + r + 0.72, 1.7], [0.42, y + r + 0.06, 1.7]], 0.014, { segments: 5, elbow: 0.08 });
    });
    b.mat('white').mirrorX((s) => s.box(0.012, 0.42, 0.42, { x: r + 0.002, y: y - 0.05, z: -l / 2 + 2.6 }));
  },
  hopper(b, L, body) {
    const h = 2.15, w = 2.84, l = L - 0.8;
    b.collideBox(w, h, l, { y: FLOOR });
    // Side seen as a trapezium: the ends slope to the bogies.
    dip(b, body).at({ x: -w / 2, y: FLOOR }, (q) => q.at({ rz: -Math.PI / 2 }, (e) => e.extrude([[0, -l / 2 + 2.4], [-1.05, -l / 2], [-h, -l / 2], [-h, l / 2], [-1.05, l / 2], [0, l / 2 - 2.4]], w)));
    if (b.lod === 2) return;
    b.mat('metal-painted', '#54585b').mirrorX((s) => s.box(0.1, 0.14, l, { x: w / 2, y: FLOOR + h - 0.1 }));
    if (b.detail) b.mirrorX((s) => {
      for (let i = 0; i < 9; i++) s.box(0.08, i > 1 && i < 7 ? h : h - 1.0, 0.09, { x: w / 2 + 0.02, y: i > 1 && i < 7 ? FLOOR : FLOOR + 1.0, z: -l / 2 + 0.2 + (i * (l - 0.4)) / 8 });
    });
    b.mat('gravel', '#a59f92').box(w - 0.16, 0.05, l - 0.2, { y: FLOOR + h - 0.02 });
    b.mat('metal-painted', '#54585b');
    for (const z of [-1.8, 0, 1.8]) b.box(1.8, 0.5, 1.2, { y: FLOOR - 0.68, z, taper: [1.2, 1.3] });
  },
  container(b, L, _body, o) {
    b.mat('metal-painted', '#5a5f63').mirrorX((s) => s.box(0.3, 0.12, L, { x: 1.1, y: FLOOR - 0.02 }));
    const paints = o.containers ?? ['corrugated#1f5f8b', 'corrugated#b5482a'], l = 6.06, w = 2.44, h = 2.59, y = FLOOR + 0.1;
    paints.slice(0, 2).forEach((paint, i) => {
      const z = paints.length > 1 ? (i - 0.5) * (l + 0.2) : 0;
      dip(b, paint).box(w, h, l, { y, z });
      b.collideBox(w, h, l, { y, z });
      if (!b.detail) return;
      const rim = `#${(paint.split('#')[1] ?? '777777')}`;
      dip(b, `metal-painted${rim}`);
      for (const sx of [1, -1]) for (const sz of [1, -1]) b.box(0.14, h + 0.02, 0.14, { x: (sx * (w - 0.1)) / 2, y: y - 0.01, z: z + (sz * (l - 0.1)) / 2 });
      for (const sx of [1, -1]) for (const top of [0, h - 0.1]) b.box(0.12, 0.12, l, { x: (sx * (w - 0.08)) / 2, y: y + top, z });
      b.mat('steel');
      for (const x of [-0.85, -0.35, 0.35, 0.85]) b.cylinder(0.022, h - 0.2, { x, y: y + 0.1, z: z + (i ? 1 : -1) * (l / 2 + 0.03), segments: 6 });
    });
  },
};

const dome = (half: number, rise: number, n: number): Vec2[] => [[half, -0.02], ...Array.from({ length: n + 1 }, (_, i): Vec2 => [Math.cos((i / n) * Math.PI) * half, Math.sin((i / n) * Math.PI) * rise]), [-half, -0.02]];
