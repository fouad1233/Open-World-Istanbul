import type { ModelBuilderApi, Vec3 } from '@contracts';
import { highMast } from '../props/street/lamps.ts';
import { quayWall } from './quay.ts';
import { spread } from './shore.ts';

const LINERS = ['MARMARA LINE', 'POYRAZ', 'LODOS KARGO', 'DENİZCE', 'BOĞAZ KONTEYNER', 'KARAYEL'];
const PAINT = ['#a3372b', '#1f4f86', '#2d6b4a', '#c4702a', '#d8d5cb', '#6c7a82', '#7a2f3c', '#d1a52c'];

/** Bar between two points with a square section: girders and braces of cranes. */
function beam(b: ModelBuilderApi, p: Vec3, q: Vec3, t: number): void {
  b.tube([p, q], t * 0.6, { segments: 4 });
}

/** Freight container of 20 or 40 feet lying along x; foot at y = 0. */
export function container(b: ModelBuilderApi, o: { feet?: 20 | 40; color?: string; name?: string; doors?: boolean } = {}): void {
  const { feet = 40, color = PAINT[0]!, name, doors = true } = o, [l, h, w] = [feet === 40 ? 12.19 : 6.06, 2.59, 2.44];
  b.collideBox(l, h, w).mat('corrugated', color).box(l - 0.06, h - 0.06, w - 0.06, { y: 0.03 });
  if (!b.detail) return;
  b.mat('metal-painted', color);
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.16, h, 0.16, { x: x * (l / 2 - 0.08), z: z * (w / 2 - 0.08) });
  for (const z of [-1, 1]) for (const y of [0, h - 0.12]) b.box(l, 0.12, 0.08, { y, z: z * (w / 2 - 0.04) });
  if (doors) for (const z of [-0.85, -0.32, 0.32, 0.85]) b.mat('steel').box(0.04, h - 0.3, 0.04, { x: l / 2 + 0.02, y: 0.15, z });
  if (name) for (const s of [0, Math.PI]) b.at({ ry: s }, (c) => c.sign(name, l * 0.5, 0.8, { x: -l * 0.14, y: 1.25, z: -w / 2 - 0.012, background: color, color: '#f4f2ea', glow: 0 }));
}

/** Block of stacked containers along x: `bays` long, `rows` deep, up to `tiers` high, unevenly full. */
export function containerStack(b: ModelBuilderApi, o: { bays?: number; rows?: number; tiers?: number; full?: number; names?: number } = {}): void {
  const { bays = 4, rows = 4, tiers = 4, full = 0.85, names = 4 } = o, [l, h, w] = [12.19, 2.59, 2.44];
  let named = 0;
  for (const [i, x] of spread(bays, l + 0.5).entries()) for (const [k, z] of spread(rows, w + 0.35).entries()) {
    const high = Math.max(1, Math.round(tiers * (b.random() < full ? b.random(0.75, 1) : b.random(0.2, 0.7))));
    b.collideBox(l, h * high, w, { x, z });
    if (b.lod === 2) { b.mat('corrugated', PAINT[(i * 3 + k) % PAINT.length]).box(l, h * high, w, { x, z, skip: 'b' }); continue; }
    for (let t = 0; t < high; t++) {
      const halves = b.random() < 0.22, color = PAINT[Math.floor(b.random(0, PAINT.length - 0.01))]!;
      for (const e of halves ? [-1, 1] : [0]) {
        const tint = e > 0 ? PAINT[Math.floor(b.random(0, PAINT.length - 0.01))]! : color, cx = x + e * (l / 4 + 0.02), len = halves ? l / 2 - 0.06 : l;
        b.mat('corrugated', tint).box(len - 0.05, h - 0.05, w - 0.05, { x: cx, y: t * h, z, skip: t ? 'b' : 'b' });
        if (b.detail && (k === 0 || k === rows - 1)) { b.mat('metal-painted', tint); for (const s of [-1, 1]) b.box(0.14, h, 0.14, { x: cx + s * (len / 2 - 0.07), y: t * h, z: z + (k ? 1 : -1) * (w / 2 - 0.05), skip: 'tb' }); b.box(len, 0.1, 0.06, { x: cx, y: (t + 1) * h - 0.1, z: z + (k ? 1 : -1) * (w / 2 - 0.02) }).box(len, 0.1, 0.06, { x: cx, y: t * h, z: z + (k ? 1 : -1) * (w / 2 - 0.02) }); }
        if (b.detail && k === 0 && !halves && named < names && b.random() < 0.5) b.sign(LINERS[named++ % LINERS.length]!, l * 0.52, 0.85, { x, y: t * h + 1, z: z - w / 2 - 0.015, background: tint, color: tint === '#d8d5cb' ? '#1f4f86' : '#f4f2ea', glow: 0 });
      }
    }
  }
}

export interface QuayCraneOptions {
  /** Distance of the rails (z) and of the legs along the quay (x). */
  gauge?: number;
  w?: number;
  /** Height of the boom above the quay. */
  h?: number;
  /** Boom over the ship. */
  reach?: number;
  back?: number;
  color?: string;
  /** Raised boom, radians: 1.35 when no ship is there. */
  raised?: number;
  /** Place of the trolley from the sea-side leg out to sea, metres. */
  trolley?: number;
  load?: boolean;
  /** Prefix of the movable parts `<name>.boom`, `<name>.trolley`. */
  name?: string;
}

/** Ship-to-shore container crane: portal on rails, box boom with stays that folds up, machine house, trolley with cab and spreader. The ship lies at -Z; the outer rail is z = 0. */
export function quayCrane(b: ModelBuilderApi, o: QuayCraneOptions = {}): void {
  const { gauge = 18, w = 17, h = 32, reach = 38, back = 13, color = '#c8482c', raised = 0, trolley = 20, load = true, name = 'crane' } = o, apex = h + 17, legs = w / 2 - 1;
  for (const x of [-legs, legs]) for (const z of [0, gauge]) {
    b.collideBox(1.4, h, 1.6, { x, z }).mat('metal-painted', color).box(1.1, h - 1.4, 1.2, { x, y: 1.4, z });
    if (b.lod === 2) continue;
    b.box(6.2, 0.7, 0.8, { x, y: 1.1, z }).mat('metal-painted', '#33383b').box(5.6, 0.5, 0.5, { x, y: 0.55, z });
    if (b.detail) for (const u of spread(6, 0.95)) b.at({ x: x + u, y: 0.32, z: z - 0.16, rx: Math.PI / 2 }, (c) => c.mat('steel', '#7b8083').cylinder(0.32, 0.32, { segments: 12 }));
  }
  b.mat('metal-painted', color);
  for (const x of [-legs, legs]) {
    b.box(0.9, 1.2, gauge, { x, y: 11.5, z: gauge / 2 }).box(0.9, 1.1, gauge, { x, y: h - 1.5, z: gauge / 2 });
    if (b.lod < 2) { beam(b, [x, 12.6, gauge], [x, h - 1.4, 0.4], 0.75); beam(b, [x * 0.55, apex, 1.2], [x, h - 0.5, 0], 0.9); beam(b, [x * 0.55, apex, 1.2], [x, h - 0.5, gauge], 0.7); } else b.box(0.7, apex - h, 0.7, { x: x * 0.6, y: h, z: 1 });
  }
  b.box(w - 2, 1.2, 0.9, { y: 11.5, z: gauge }).box(w - 2, 1.4, 1, { y: h - 1.6 }).box(w - 2, 1.4, 1, { y: h - 1.6, z: gauge }).box(legs * 1.1 + 0.8, 0.9, 0.9, { y: apex - 0.5, z: 1.2 });
  // Fixed girder over the quay.
  for (const x of [-2.6, 2.6]) b.box(0.8, 1.7, gauge + back, { x, y: h + 0.1, z: (gauge + back) / 2 });
  b.box(6, 0.8, 0.8, { y: h + 0.4, z: gauge + back - 0.4 });
  b.mat('metal-painted', '#e6e5df').box(7.4, 4.2, 9, { y: h + 1.9, z: gauge + 3, bevel: b.detail ? 0.06 : 0 });
  if (b.lod < 2) { for (const x of [-2.6, 2.6]) beam(b.mat('metal-painted', color), [x, apex, 1.2], [x, h + 1.8, gauge + back - 1], 0.4); b.sign('HAYDARPAŞA LİMANI', 7.6, 1, { x: 3.72, y: h + 3.6, z: gauge + 3, ry: -Math.PI / 2, background: '#e6e5df', color: '#1f3f5f', glow: 0.2 }); }
  b.node(`${name}.boom`, [0, h + 0.9, -0.8], (n) => n.at({ rx: raised }, (c) => {
    c.mat('metal-painted', color);
    for (const x of [-2.6, 2.6]) c.box(0.8, 1.7, reach, { x, y: -0.8, z: -reach / 2 });
    c.box(6, 0.9, 0.9, { y: -0.4, z: -reach + 0.45 });
    if (b.lod < 2) for (const z of spread(4, reach / 4.4)) c.box(5.2, 0.35, 0.35, { y: 0.6, z: -reach / 2 + z });
    if (b.detail) { for (const x of [-3.4, 3.4]) c.mat('metal-plate').box(0.8, 0.05, reach - 1, { x, y: 0.1, z: -reach / 2 }).mat('metal-painted', '#d9b52a').tube([[x * 1.1, 1.15, -0.5], [x * 1.1, 1.15, -reach + 0.5]], 0.03, { segments: 4 }); }
    c.mat('led-red').sphere(0.22, { y: 1.2, z: -reach + 0.4, segments: 6 }).light([0, 1, -reach], { color: '#ff3020', intensity: 50, range: 14, when: 'night' });
  }));
  // Stays from the apex; they follow a lowered boom only.
  const tip = (d: number): Vec3 => [0, h + 0.9 + Math.sin(raised) * d, -0.8 - Math.cos(raised) * d];
  if (b.lod < 2) for (const x of [-2.6, 2.6]) for (const d of raised > 0.6 ? [reach * 0.5] : [reach * 0.45, reach * 0.88]) { const p = tip(d); beam(b.mat('metal-painted', color), [x, apex, 1.2], [x, p[1] + 0.9 * Math.cos(raised), p[2]], 0.35); }
  if (raised > 0.4 || b.lod === 2) return;
  const drop = h - 15;
  b.node(`${name}.trolley`, [0, h - 0.1, -trolley], (n) => {
    n.mat('metal-painted', '#33383b').box(5.4, 0.8, 4.4, { y: -0.2 }).mat('metal-painted', '#e6e5df').box(2, 2.2, 2.6, { x: 3.6, y: -2.6, z: 1, bevel: 0.05 }).mat('glass-dark').box(1.8, 1.4, 2.62, { x: 3.6, y: -2.1, z: 1 });
    n.mat('rubber'); for (const x of [-2.2, 2.2]) for (const z of [-0.9, 0.9]) n.tube([[x * 0.7, -0.2, z], [x, -drop + 1, z]], 0.035, { segments: 3 });
    n.mat('metal-painted', '#d9b52a').box(12.1, 0.45, 0.7, { y: -drop + 0.1 }).box(3, 0.9, 2, { y: -drop + 0.4 }); for (const x of [-5.9, 5.9]) n.box(0.35, 0.3, 2.4, { x, y: -drop });
    if (load) n.at(0, -drop - 2.62, 0, (c) => c.mat('corrugated', '#1f4f86').box(12.19, 2.59, 2.44));
  });
  for (const x of [-legs, legs]) b.light([x, h - 3, 1], { color: '#fff1d6', intensity: 500, range: 45, when: 'night', direction: [0, -1, -0.25], angle: 1.1 });
  if (b.detail) { b.mat('lamp'); for (const x of [-legs, -legs / 3, legs / 3, legs]) b.box(0.6, 0.12, 0.4, { x, y: h - 1.75, z: -0.4 }); }
}

/** Yard gantry on rubber tyres that straddles a stack along x. */
export function yardCrane(b: ModelBuilderApi, o: { span?: number; h?: number; color?: string; name?: string } = {}): void {
  const { span = 21, h = 17, color = '#d9a21c', name = 'yard' } = o, l = 7;
  for (const z of [-span / 2, span / 2]) for (const x of [-l / 2, l / 2]) {
    b.collideBox(1, h, 1, { x, z }).mat('metal-painted', color).box(0.7, h - 1.6, 0.7, { x, y: 1.6, z });
    if (b.lod < 2) for (const u of [-0.9, 0.9]) b.mat('rubber').at({ x: x + u, y: 0.8, z: z - 0.3, rx: Math.PI / 2 }, (c) => c.cylinder(0.8, 0.6, { segments: b.detail ? 18 : 7 })).mat('metal-painted', '#e6e5df').at({ x: x + u, y: 0.8, z: z - 0.32, rx: Math.PI / 2 }, (c) => c.cylinder(0.4, 0.64, { segments: 10 }));
  }
  b.mat('metal-painted', color);
  for (const z of [-span / 2, span / 2]) b.box(l + 3, 0.8, 0.8, { y: 1.3, z }).box(l + 0.7, 0.6, 0.6, { y: h - 3, z });
  for (const x of [-l / 2, l / 2]) b.box(0.8, 1.5, span + 1, { x, y: h });
  b.mat('metal-painted', '#e6e5df').box(2.2, 2, 3.4, { x: 1, y: 2.1, z: span / 2 + 0.9 });
  if (b.lod === 2) return;
  b.node(`${name}.trolley`, [0, h + 0.8, 1.5], (n) => { n.mat('metal-painted', '#33383b').box(l + 0.6, 1, 3.2, { y: 0.7 }).mat('metal-painted', '#e6e5df').box(1.8, 2.1, 2, { x: 2, y: -2, z: 2.6 }).mat('glass-dark').box(1.82, 1.2, 2.02, { x: 2, y: -1.5, z: 2.6 }).mat('metal-painted', '#c8482c').box(12, 0.4, 0.7, { y: -3 }).mat('rubber'); for (const x of [-2, 2]) for (const z of [-0.6, 0.6]) n.tube([[x, 0.7, z], [x, -2.7, z]], 0.03, { segments: 3 }); });
  b.light([0, h - 0.5, 0], { color: '#fff1d6', intensity: 300, range: 26, when: 'night' });
}

/** Whole container berth on a quay edge at z = 0: wall with fenders, crane rails, `cranes` cranes, stacks, yard gantry and light masts. */
export function containerBerth(b: ModelBuilderApi, o: { w?: number; d?: number; cranes?: number; color?: string; sea?: number } = {}): void {
  const { w = 110, d = 62, cranes = 2, color, sea = 2.4 } = o, gauge = 18;
  quayWall(b, w, { style: 'concrete', sea, bollards: 14, tyres: 7, ladders: 40, bollard: 'tee' });
  b.mat('asphalt-worn', '#77756f').box(w, 0.3, d - 0.9, { y: -0.3, z: d / 2 + 0.45 }).collideBox(w, 0.5, d, { y: -0.5, z: d / 2 });
  if (b.lod < 2) for (const z of [3, 3 + gauge]) for (const s of [-0.05, 0.05]) b.mat('steel', '#6f7477').box(w, 0.03, 0.06, { z: z + s });
  for (const [i, x] of spread(cranes, Math.min(40, w / cranes)).entries()) b.at(x, 0, 3, (c) => quayCrane(c, { gauge, color, name: `crane.${i + 1}`, raised: i === cranes - 1 && cranes > 1 ? 1.3 : 0 }));
  b.at(-w * 0.2, 0, 42, (c) => containerStack(c, { bays: 4, rows: 6 })).at(w * 0.3, 0, 42, (c) => containerStack(c, { bays: 2, rows: 6, full: 0.5 })).at(-w * 0.2 + 6.4, 0, 42, (c) => yardCrane(c));
  if (b.lod < 2) for (const z of [31.5, 53]) b.mat('line-yellow').box(w * 0.94, 0.004, 0.2, { z, y: 0.004 });
  for (const x of [-w * 0.46, w * 0.46]) b.at(x, 0, 26, (c) => highMast(c, { h: 26 }));
}
