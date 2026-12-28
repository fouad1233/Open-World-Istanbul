import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { spaced, thinned } from './layout.ts';
import { dip, PALETTE, type Paint } from './paint.ts';

export interface RailOptions {
  height?: number;
  /** Bars below the hand rail. */
  bars?: number;
  spacing?: number;
  paint?: Paint;
  hand?: Paint;
  /** Fills the lower part: canvas or sheet metal. */
  panel?: Paint;
  /** Stops people. */
  collide?: boolean;
}

/** Rail with posts along a path of deck points. `railing(b, form.edge({ y: 1.8, inset: .1 }), { collide: true })`. */
export function railing(b: ModelBuilderApi, path: readonly Vec3[], o: RailOptions = {}): void {
  const h = o.height ?? 1.05, bars = o.bars ?? 2;
  if (path.length < 2) return;
  if (o.collide) wallColliders(b, path, h);
  if (b.lod === 2) return;
  const lift = (y: number): Vec3[] => path.map((p) => [p[0], p[1] + y, p[2]] as const);
  if (o.panel) {
    dip(b, o.panel);
    for (let i = 0; i < path.length - 1; i++) {
      const [p, q] = [path[i]!, path[i + 1]!];
      const at = (v: Vec3, y: number): Vec3 => [v[0], v[1] + y, v[2]];
      const top = h * 0.82;
      b.quad(at(p, 0), at(q, 0), at(q, top), at(p, top)).quad(at(q, 0), at(p, 0), at(p, top), at(q, top));
    }
  }
  dip(b, o.hand ?? o.paint ?? PALETTE.white).tube(lift(h), o.hand ? 0.032 : 0.024, { segments: b.detail ? 6 : 3 });
  dip(b, o.paint ?? PALETTE.white);
  // A hand rail alone is a line in the air: the middle distance keeps every third post.
  if (!b.detail) {
    for (const { at } of spaced(path, (o.spacing ?? 1.3) * 3)) b.tube([at, [at[0], at[1] + h, at[2]]], 0.03, { segments: 3 });
    return;
  }
  if (!o.panel) for (let i = 1; i <= bars; i++) b.tube(lift((h * i) / (bars + 1)), 0.013, { segments: 4 });
  for (const { at } of spaced(path, o.spacing ?? 1.3)) b.tube([at, [at[0], at[1] + h, at[2]]], 0.0195, { segments: 4 });
}

/** Thin collision boxes along a path, for rails, bulwarks and cabin sides. */
export function wallColliders(b: ModelBuilderApi, path: readonly Vec3[], height: number, thickness = 0.1): void {
  const p = thinned(path, 2.5);
  for (let i = 0; i < p.length - 1; i++) {
    const [a, c] = [p[i]!, p[i + 1]!];
    const l = Math.hypot(c[0] - a[0], c[2] - a[2]);
    if (l > 0.05) b.collideBox(l, height, thickness, { x: (a[0] + c[0]) / 2, y: Math.min(a[1], c[1]), z: (a[2] + c[2]) / 2, ry: Math.atan2(-(c[2] - a[2]), c[0] - a[0]) });
  }
}

/** Slatted wooden bench of a passenger deck, `double` = two rows back to back; looks to -Z. About 130 triangles, made for `b.instances`. */
export function deckBench(b: ModelBuilderApi, o: { w?: number; double?: boolean; wood?: Paint; frame?: Paint; collide?: boolean } = {}): void {
  const w = o.w ?? 1.8;
  if (o.collide) b.collideBox(w, 0.45, o.double ? 1.05 : 0.5, { z: o.double ? 0 : 0.02 });
  if (o.collide) b.collideBox(w, 0.9, 0.08, { z: o.double ? 0 : 0.27 });
  if (b.lod === 2) return;
  const row = (m: ModelBuilderApi): void => {
    dip(m, o.wood ?? PALETTE.varnish);
    const slats = m.detail ? 4 : 1, seat = 0.44 / slats, back = 0.44 / slats;
    for (let i = 0; i < slats; i++) m.box(w, 0.025, seat - (slats > 1 ? 0.015 : 0), { y: 0.41 - i * 0.006, z: -0.2 + seat * (i + 0.5), skip: 'k' });
    m.at({ y: 0.46, z: 0.26, rx: 0.2 }, (t) => { for (let i = 0; i < slats; i++) t.box(w, back - (slats > 1 ? 0.02 : 0), 0.022, { y: back * i, skip: 'b' }); });
    if (!m.detail) return;
    dip(m, o.frame ?? PALETTE.white);
    for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) m.box(0.05, 0.4, 0.05, { x, z: -0.13, skip: 'tb' }).box(0.05, 0.9, 0.05, { x, z: 0.29, skip: 'tb' }).box(0.05, 0.04, 0.42, { x, y: 0.37, z: 0.06, skip: 'fk' });
  };
  if (!o.double) return row(b);
  b.at({ z: -0.33 }, row).at({ z: 0.33, ry: Math.PI }, row);
}

/** Life ring that hangs on a wall or a rail and looks to -Z; its centre is the origin. */
export function lifeRing(b: ModelBuilderApi, o: { r?: number; paint?: Paint; bands?: Paint } = {}): void {
  if (b.lod === 2) return;
  const r = o.r ?? 0.36, t = r * 0.18, n = 4;
  b.at({ rx: Math.PI / 2, z: -2 * t }, (m) => {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.PI / 4;
      dip(m, o.paint ?? PALETTE.orange).torus(r - t, t, { segments: m.detail ? 7 : 4, start: a + 0.18, sweep: (Math.PI * 2) / n - 0.36 });
      dip(m, o.bands ?? PALETTE.white).torus(r - t, t * 1.03, { segments: 4, start: a - 0.18, sweep: 0.36 });
    }
  });
}

/** White drum of an inflatable raft on its cradle, lying along x. */
export function lifeRaft(b: ModelBuilderApi): void {
  dip(b, PALETTE.steel);
  if (b.detail) for (const x of [-0.4, 0.4]) b.box(0.05, 0.22, 0.62, { x });
  dip(b, PALETTE.white).at({ rz: Math.PI / 2, x: 0.62, y: 0.46 }, (m) => m.lathe([[0, 0], [0.22, 0], [0.3, 0.08], [0.3, 0.56], [0.325, 0.58], [0.325, 0.66], [0.3, 0.68], [0.3, 1.16], [0.22, 1.24], [0, 1.24]], { segments: 12, caps: false }));
}

/** Car or lorry tyre on ropes as a fender: hangs on a wall that looks to -Z, centre at the origin. */
export function tyreFender(b: ModelBuilderApi, o: { r?: number; rope?: number } = {}): void {
  if (b.lod === 2) return;
  const r = o.r ?? 0.34;
  b.mat('rubber', '#232325').at({ rx: Math.PI / 2, z: -r * 0.6 }, (m) => m.torus(r * 0.72, r * 0.3, { segments: 12 }));
  if (b.detail && o.rope) b.mat('fabric', '#8a7b5e').tube([[-0.05, r * 0.7, -r * 0.3], [0, r + o.rope, -0.02]], 0.012, { segments: 3 }).tube([[0.05, r * 0.7, -r * 0.3], [0, r + o.rope, -0.02]], 0.012, { segments: 3 });
}

/** Stockless anchor in its hawse, flukes down, looking to -Z. */
export function anchor(b: ModelBuilderApi, o: { size?: number; paint?: Paint } = {}): void {
  if (b.lod === 2) return;
  dip(b, o.paint ?? '#2a2c2f').at({ s: o.size ?? 1 }, (m) => {
    m.box(0.09, 0.8, 0.09).box(0.5, 0.16, 0.18, { y: -0.12 });
    m.mirrorX((s) => s.at({ x: 0.2, y: -0.06, rz: -0.22 }, (f) => f.box(0.13, 0.52, 0.07, { taper: [0.25, 0.7] })));
  });
}

/** Pair of mooring bollards on a plate, along z. */
export function bollards(b: ModelBuilderApi, o: { size?: number; paint?: Paint } = {}): void {
  if (b.lod === 2) return;
  const s = o.size ?? 1;
  dip(b, o.paint ?? PALETTE.black).box(0.3 * s, 0.04, 0.9 * s);
  for (const z of [-0.26 * s, 0.26 * s]) b.lathe([[0.11 * s, 0], [0.1 * s, 0.36 * s], [0.135 * s, 0.38 * s], [0.13 * s, 0.44 * s], [0, 0.46 * s]], { z, segments: 8 });
}

/** Turkish flag on a raked staff; the cloth waves aft (+Z). Origin at the foot of the staff. */
export function ensign(b: ModelBuilderApi, o: { h?: number; w?: number; staff?: number; rake?: number } = {}): void {
  const w = o.w ?? 1.2, h = o.h ?? w * 0.667, staff = o.staff ?? h * 2.2;
  b.at({ rx: o.rake ?? 0.25 }, (m) => {
    // Far levels draw the staff thicker than life, or the flag flies on its own.
    dip(m, PALETTE.white).tube([[0, 0, 0], [0, staff, 0]], [0.03, 0.055, 0.09][m.lod]!, { segments: m.lod === 0 ? 5 : 3 });
    const n = m.lod === 0 ? 8 : 3;
    const wave = (t: number): number => Math.sin(t * 5.2) * 0.09 * w * Math.min(1, t * 2.5);
    const at = (z: number, y: number, side: number): Vec3 => [wave(z / w) + side, staff - 0.04 - h + y - (z / w) * h * 0.08, z + 0.02];
    m.mat('fabric', '#d0141c');
    for (let i = 0; i < n; i++) {
      const [z0, z1] = [(w * i) / n, (w * (i + 1)) / n];
      m.quad(at(z0, 0, 0), at(z1, 0, 0), at(z1, h, 0), at(z0, h, 0)).quad(at(z1, 0, 0), at(z0, 0, 0), at(z0, h, 0), at(z1, h, 0));
    }
    if (!m.detail) return;
    // Proportions of the flag law, in flag heights: crescent 0.5 and 0.4, star 0.25.
    m.mat('fabric', '#f6f4f0');
    const both = (points: readonly Vec2[], tris: ReadonlyArray<readonly [number, number, number]>): void => {
      for (const [i, j, k] of tris) for (const s of [1, -1]) {
        const p = [i, j, k].map((q) => at(points[q]![0], points[q]![1], 0.006 * s)) as [Vec3, Vec3, Vec3];
        m.tri(p[0], p[1], p[2]).tri(p[0], p[2], p[1]);
      }
    };
    const c = h * 0.5, arc = 10;
    const moon: Vec2[] = [], tris: Array<[number, number, number]> = [];
    for (let i = 0; i <= arc; i++) {
      const a = 0.64 + ((Math.PI * 2 - 1.28) * i) / arc, d = 0.92 + ((Math.PI * 2 - 1.84) * i) / arc;
      moon.push([c + 0.25 * h * Math.cos(a), h / 2 + 0.25 * h * Math.sin(a)], [c + 0.0625 * h + 0.2 * h * Math.cos(d), h / 2 + 0.2 * h * Math.sin(d)]);
      if (i) tris.push([i * 2 - 2, i * 2 - 1, i * 2], [i * 2 - 1, i * 2 + 1, i * 2]);
    }
    both(moon, tris);
    const star: Vec2[] = Array.from({ length: 10 }, (_, i) => {
      const a = Math.PI + (Math.PI * i) / 5, r = h * (i % 2 ? 0.048 : 0.125);
      return [c + h * 0.33 + r * Math.cos(a), h / 2 + r * Math.sin(a)];
    });
    both([...star, [c + h * 0.33, h / 2]], Array.from({ length: 10 }, (_, i) => [i, (i + 1) % 10, 10] as [number, number, number]));
  });
}

/** Mushroom ventilator (`cowl` = the old horn that catches the wind and looks to -Z). */
export function ventilator(b: ModelBuilderApi, o: { h?: number; r?: number; cowl?: boolean; paint?: Paint; mouth?: Paint } = {}): void {
  if (b.lod === 2) return;
  const h = o.h ?? 0.9, r = o.r ?? 0.2;
  dip(b, o.paint ?? PALETTE.white).cylinder(r, h, { segments: 10, caps: false });
  if (!o.cowl) return void b.lathe([[r * 1.7, h], [r * 1.6, h + r * 0.4], [r * 0.8, h + r * 0.75], [0, h + r * 0.8]], { segments: 10 });
  b.at({ y: h, rx: -0.9 }, (m) => {
    m.lathe([[r, -0.02], [r * 1.15, r], [r * 1.7, r * 1.9]], { segments: 12, caps: false });
    dip(m, o.mouth ?? PALETTE.red).lathe([[r * 1.7, r * 1.9], [r * 0.9, r * 0.9], [0, r * 0.6]], { segments: 12, caps: false });
  });
}

/** Steep ship's stair that climbs from z = 0 towards +Z, with hand rails and a walkable slope. */
export function companionway(b: ModelBuilderApi, o: { w?: number; h: number; run?: number; paint?: Paint; rail?: Paint; collide?: boolean }): void {
  const w = o.w ?? 1, steps = Math.round(o.h / 0.2), run = o.run ?? 0.26, d = steps * run;
  if (b.lod < 2) {
    dip(b, o.paint ?? PALETTE.grey).stairs(w, o.h / steps, run, steps, { solid: false });
    if (b.detail) b.mirrorX((m) => {
      dip(m, o.rail ?? PALETTE.steel);
      const x = w / 2 + 0.02;
      m.tube([[x, 0.95, 0], [x, o.h + 0.95, d]], 0.022, { segments: 5 });
      for (const t of [0.02, 0.5, 0.98]) m.tube([[x, o.h * t, d * t], [x, o.h * t + 0.95, d * t]], 0.018, { segments: 4 });
    });
  }
  if (o.collide === false) return;
  const slope = Math.atan2(o.h, d), l = Math.hypot(o.h, d);
  b.collide({ shape: 'box', center: [0, o.h / 2 - 0.06, d / 2 + 0.06], halfExtents: [w / 2, 0.08, l / 2], rotation: [-slope, 0, 0] });
  for (const s of [1, -1]) b.collide({ shape: 'box', center: [s * (w / 2 + 0.03), o.h / 2 + 0.5, d / 2], halfExtents: [0.03, 0.45, l / 2], rotation: [-slope, 0, 0] });
}

/** Boarding plank with side rails from the ship's side (origin) outwards to -Z; a node, so it can be drawn in. */
export function gangway(b: ModelBuilderApi, name: string, o: { length?: number; w?: number; paint?: Paint } = {}): void {
  const l = o.length ?? 2.4, w = o.w ?? 1.4;
  b.node(name, [0, 0, 0], (m) => {
    dip(m, 'wood-deck#9a8460').box(w, 0.06, l, { y: -0.06, z: -l / 2 });
    if (!m.detail) return;
    dip(m, '#4b4f54');
    for (let i = 1; i < 6; i++) m.box(w, 0.025, 0.04, { z: (-l * i) / 6 });
    dip(m, o.paint ?? PALETTE.steel).mirrorX((s) => s.tube([[w / 2, 0, -0.05], [w / 2, 0.9, -0.05], [w / 2, 0.9, 0.05 - l], [w / 2, 0, 0.05 - l]], 0.02, { segments: 5 }).tube([[w / 2, 0.45, -0.05], [w / 2, 0.45, 0.05 - l]], 0.012, { segments: 4 }));
  });
}

/** Cloth roof on poles, centred, w x d, poles from y = 0 to `h`. */
export function awning(b: ModelBuilderApi, o: { w: number; d: number; h?: number; rise?: number; paint?: Paint; pole?: Paint; poles?: number }): void {
  const h = o.h ?? 2.1, x = o.w / 2, z = o.d / 2, n = b.detail ? 4 : 2, rise = o.rise ?? 0.18;
  const arch: Vec2[] = Array.from({ length: n * 2 + 1 }, (_, i) => { const t = i / n - 1; return [x * t, h + rise * (1 - t * t)]; });
  dip(b, o.paint ?? 'canvas-awning#efe8d6');
  for (let i = 0; i < arch.length - 1; i++) {
    const [p, q] = [arch[i]!, arch[i + 1]!];
    b.quad([p[0], p[1], z], [q[0], q[1], z], [q[0], q[1], -z], [p[0], p[1], -z]).quad([p[0], p[1] - 0.02, -z], [q[0], q[1] - 0.02, -z], [q[0], q[1] - 0.02, z], [p[0], p[1] - 0.02, z]);
  }
  if (b.lod === 2) return;
  dip(b, o.pole ?? PALETTE.steel);
  const rows = Math.max(2, o.poles ?? Math.ceil(o.d / 2) + 1);
  b.mirrorX((m) => {
    for (let i = 0; i < rows; i++) m.tube([[x - 0.04, 0, -z + 0.04 + ((o.d - 0.08) * i) / (rows - 1)], [x - 0.04, h, -z + 0.04 + ((o.d - 0.08) * i) / (rows - 1)]], 0.02, { segments: 5 });
    if (m.detail) m.box(0.015, 0.14, o.d, { x, y: h - 0.13 });
  });
}
