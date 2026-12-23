import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { dip, PALETTE, type Paint } from './paint.ts';
import { podSections } from './skin.ts';

/** Bronze ship's screw that looks aft (+Z); the node turns about its own z axis. `name: null` = fixed. */
export function propeller(b: ModelBuilderApi, name: string | null, at: Vec3, o: { r?: number; blades?: number; paint?: Paint } = {}): void {
  if (b.lod === 2) return;
  const r = o.r ?? 0.25, n = o.blades ?? 3;
  const draw = (m: ModelBuilderApi): void => {
    dip(m, o.paint ?? 'brass').at({ rx: Math.PI / 2 }, (h) => h.lathe([[r * 0.18, -r * 0.2], [r * 0.18, r * 0.15], [0, r * 0.45]], { segments: 8 }));
    for (let i = 0; i < n; i++) m.at({ rz: (Math.PI * 2 * i) / n }, (t) => {
      const a: Vec3 = [-r * 0.1, r * 0.12, r * 0.08], c: Vec3 = [r * 0.1, r * 0.12, -r * 0.08], d: Vec3 = [r * 0.38, r * 0.7, -r * 0.16], e: Vec3 = [r * 0.08, r, 0], f: Vec3 = [-r * 0.3, r * 0.72, r * 0.16];
      t.polygon([a, c, d, e, f]).polygon([f, e, d, c, a]);
    });
  };
  name === null ? b.at(at[0], at[1], at[2], draw) : b.node(name, at, draw);
}

/** Rudder blade with its stock; the node turns about +Y. `at` = top of the blade. */
export function rudder(b: ModelBuilderApi, name: string, at: Vec3, o: { h?: number; chord?: number; paint?: Paint; tiller?: number } = {}): void {
  const h = o.h ?? 1, c = o.chord ?? h * 0.6;
  const draw = (m: ModelBuilderApi): void => {
    dip(m, o.paint ?? PALETTE.antifouling).extrude([[0, -c * 0.2], [c * 0.07, 0.1 * c], [0, c * 0.8], [-c * 0.07, 0.1 * c]], h, { y: -h });
    if (o.tiller) dip(m, PALETTE.varnish).tube([[0, 0, 0], [0, 0.35, -0.1], [0, 0.4, -o.tiller]], 0.025, { segments: 5 });
  };
  if (b.lod === 2) return void b.at(at[0], at[1], at[2], draw);
  b.node(name, at, draw);
}

/** Outboard motor on a transom: clamps at the origin, leg down, screw aft. Steers as node `name`. */
export function outboard(b: ModelBuilderApi, name: string, at: Vec3, o: { size?: number; paint?: Paint; accent?: Paint } = {}): void {
  const s = o.size ?? 1;
  const draw = (m: ModelBuilderApi): void => void m.at({ s }, (k) => {
    dip(k, o.paint ?? '#22262b');
    // Cowling: sections run along z, tall and slightly raked.
    k.at({ y: 0.34, z: 0.26, rx: -0.08 }, (c) => c.loft(podSections([[-0.36, 0.1, 0.02, 0.36], [-0.32, 0.18, -0.06, 0.5], [-0.1, 0.225, -0.1, 0.62], [0.16, 0.22, -0.1, 0.6], [0.32, 0.17, -0.04, 0.47], [0.37, 0.1, 0.06, 0.34]], 3.2, k.detail ? 14 : 8)));
    if (k.lod === 2) return;
    dip(k, o.accent ?? '#c9ccd0').box(0.462, 0.05, 0.42, { y: 0.5, z: 0.29 });
    dip(k, o.paint ?? '#22262b').box(0.2, 0.32, 0.3, { y: 0.0, z: 0.26, taper: [1.4, 1.3] });
    k.box(0.12, 0.72, 0.24, { y: -0.72, z: 0.28, taper: [1.3, 1.2] }).box(0.32, 0.02, 0.46, { y: -0.45, z: 0.36 });
    k.loft(podSections([[0.02, 0.02, -0.75, -0.71], [0.14, 0.065, -0.8, -0.66], [0.42, 0.06, -0.79, -0.67], [0.5, 0.04, -0.77, -0.69]], 2, 8)).box(0.03, 0.26, 0.22, { y: -1.0, z: 0.26 });
    k.mat('steel').box(0.3, 0.3, 0.07, { y: -0.12, z: 0.06 });
    propeller(k, null, [0, -0.73, 0.52], { r: 0.18, paint: 'steel' });
  });
  if (b.lod === 2) return void b.at(at[0], at[1], at[2], draw);
  b.node(name, at, draw);
}

/** Oar with its blade, along +Z from the grip; lies on whatever is beneath. */
export function oar(b: ModelBuilderApi, o: { length?: number; paint?: Paint; blade?: Paint } = {}): void {
  if (b.lod === 2) return;
  const l = o.length ?? 2.6;
  dip(b, o.paint ?? 'wood-light').tube([[0, 0.03, 0], [0, 0.03, l * 0.75]], 0.024, { segments: 6 });
  dip(b, o.blade ?? o.paint ?? 'wood-light').extrude([[-0.03, l * 0.7], [0.03, l * 0.7], [0.075, l * 0.84], [0.07, l], [-0.07, l], [-0.075, l * 0.84]], 0.022, { y: 0.018 });
}

/** Hydraulic or hand winch with rope on its drum, axis along x. */
export function winch(b: ModelBuilderApi, o: { size?: number; paint?: Paint; rope?: Paint } = {}): void {
  if (b.lod === 2) return;
  b.at({ s: o.size ?? 1 }, (m) => {
    dip(m, o.paint ?? PALETTE.green);
    for (const x of [-0.5, 0.5]) m.box(0.08, 0.7, 0.6, { x, taper: [1, 0.5] });
    const drum: Vec2[] = [[0.3, 0], [0.3, 0.05], [0.12, 0.05], [0.12, 0.85], [0.3, 0.85], [0.3, 0.9]];
    m.at({ x: 0.45, y: 0.45, rz: Math.PI / 2 }, (d) => {
      d.lathe(drum, { segments: 12 });
      dip(d, o.rope ?? 'fabric#8f8467').lathe([[0.12, 0.05], [0.24, 0.06], [0.24, 0.84], [0.12, 0.85]], { segments: 12, caps: false });
    });
  });
}

/** Heap of fishing net with cork floats, w x d. */
export function netPile(b: ModelBuilderApi, o: { w?: number; d?: number; h?: number; paint?: Paint; corks?: Paint } = {}): void {
  if (b.lod === 2) return;
  const w = o.w ?? 1.4, d = o.d ?? 1, h = o.h ?? 0.45, n = b.detail ? 9 : 5;
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) for (let k = 0; k <= n; k++) {
    const [u, v] = [(i / n) * 2 - 1, (k / n) * 2 - 1];
    const rim = Math.max(0, 1 - Math.max(Math.abs(u), Math.abs(v)) ** 4);
    pos.push((w / 2) * u * (1 - 0.15 * v * v), rim * h * (0.65 + b.random(0, 0.35)), (d / 2) * v * (1 - 0.15 * u * u));
    if (i < n && k < n) { const a = i * (n + 1) + k; idx.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1); }
  }
  dip(b, o.paint ?? 'fabric#2f6e63').mesh(pos, idx);
  if (!b.detail) return;
  dip(b, o.corks ?? 'plastic#e8a020');
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    b.at({ x: Math.cos(a) * w * 0.33, z: Math.sin(a) * d * 0.33, y: h * 0.72 + b.random(0, 0.05), ry: a, rz: 1.3 }, (m) => m.cylinder(0.035, 0.1, { segments: 6 }));
  }
}

/** Crate of fish on ice. */
export function fishCrate(b: ModelBuilderApi, o: { paint?: Paint } = {}): void {
  if (b.lod === 2) return;
  dip(b, o.paint ?? 'plastic#2b6cb0').box(0.6, 0.18, 0.4, { skip: 't' }).mat('white', '#e6eef2').box(0.55, 0.02, 0.35, { y: 0.14, skip: 'blrfk' });
  if (b.detail) for (let i = 0; i < 7; i++) b.mat('chrome', '#9fb0ba').at({ x: -0.22 + i * 0.073, y: 0.165, z: b.random(-0.03, 0.03), ry: b.random(-0.2, 0.2) }, (m) => m.sphere(0.03, { segments: 6, squash: 0.6 }).box(0.03, 0.02, 0.26, { taper: [0.5, 0.8] }));
}
