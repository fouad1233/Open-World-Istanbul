import type { ModelBuilderApi, Vec3 } from '@contracts';
import { FREEBOARD, grid, many, spread } from './shore.ts';
import { quayLadder } from './quay.ts';
import { parasol } from './seating.ts';
import { floatLine } from './navigation.ts';

/** Sun lounger, head to +Z. */
export function sunLounger(b: ModelBuilderApi, o: { color?: string } = {}): void {
  if (b.lod === 2) return;
  b.mat('wood-light', '#b58a58').box(0.62, 0.05, 1.3, { y: 0.28, z: -0.3 }).at({ y: 0.3, z: 0.34, rx: -0.55 }, (c) => c.box(0.62, 0.05, 0.7, { z: 0.35 }).mat('fabric', o.color ?? '#f2efe6').box(0.56, 0.06, 0.68, { y: 0.05, z: 0.35 }));
  b.mat('fabric', o.color ?? '#f2efe6').box(0.56, 0.06, 1.26, { y: 0.33, z: -0.3 }).mat('wood-light', '#b58a58');
  if (b.detail) for (const x of [-0.26, 0.26]) for (const z of [-0.85, 0.3]) b.box(0.05, 0.28, 0.05, { x, z });
}

/** Wooden sea bath of old Istanbul on piles: changing cabins round an inner pool, gangway to the shore, flags. The shore edge is z = 0, the bath stands at -Z. */
export function seaBath(b: ModelBuilderApi, o: { w?: number; d?: number; bridge?: number; sea?: number; color?: string; name?: string } = {}): void {
  const { w = 18, d = 15, bridge = 7, sea = FREEBOARD, color = '#e9dfc6', name = 'DENİZ HAMAMI' } = o, cz = -bridge - d / 2, t = 2.6, h = 2.7;
  const walks: Array<[number, number, number, number]> = [[0, cz - d / 2 + t / 2, w, t], [0, cz + d / 2 - t / 2, w, t], [-w / 2 + t / 2, cz, t, d - 2 * t], [w / 2 - t / 2, cz, t, d - 2 * t], [0, -bridge / 2, 2, bridge]];
  for (const [x, z, a, c] of walks) b.mat('wood-deck', '#9a8468').box(a, 0.16, c, { x, y: -0.16, z }).collideBox(a, 0.3, c, { x, y: -0.3, z });
  if (b.lod === 2) { b.mat('wood-painted', color).box(w, h, t * 0.6, { z: cz + d / 2 - 0.8 }).box(w, h, t * 0.6, { z: cz - d / 2 + 0.8 }); return; }
  many(b, walks.flatMap(([x, z, a, c]) => grid(a - 0.4, c - 0.4, 2.6).map((p) => ({ x: p.x + x, y: -sea - 3, z: p.z + z }))), (c) => c.mat('wood-weathered', '#4f4335').cylinder(0.12, sea + 2.9, { segments: c.detail ? 8 : 4, caps: false }));
  // Outer screen with cabins inside; doors look to the pool.
  const cabins = (c: ModelBuilderApi, l: number): void => {
    const n = Math.floor(l / 1.4), k = l / n;
    c.mat('wood-painted', color).box(l, h, 0.08, { z: 0.04 }).box(l, 0.06, 1.3, { y: h, z: 0.65 }).collideBox(l, h, 1.3, { z: 0.65 });
    for (const x of spread(n + 1, k)) c.box(0.06, h, 1.25, { x: Math.max(-l / 2 + 0.03, Math.min(l / 2 - 0.03, x)), z: 0.65 });
    c.mat('roof-tile-marseille', '#a9573f').at({ y: h + 0.5, z: -0.2, rx: 0.3 }, (e) => e.box(l + 0.3, 0.06, 1.9, { z: 0.85 }));
    for (const x of spread(n, k)) { c.mat('wood-painted', '#3f7a86').box(k - 0.12, 1.95, 0.05, { x, y: 0.12, z: 1.26 }); if (b.detail) c.mat('wood-painted', color).box(k - 0.06, h - 2.1, 0.05, { x, y: 2.1, z: 1.26 }).at({ x, y: 1.35, z: 1.29, ry: Math.PI }, (e) => e.mat('wood-painted', '#2f5d68').lattice(k * 0.5, 0.5, { pattern: 'diamond', step: 0.12, bar: 0.02, depth: 0.02 })); }
    if (b.detail) for (const x of spread(Math.floor(l / 0.36), 0.36)) c.mat('wood-painted', '#f7f2e4').at({ x, y: h + 0.45, z: -0.24, rz: Math.PI / 4 }, (e) => e.box(0.2, 0.2, 0.03, { y: -0.1 }));
  };
  b.at({ z: cz - d / 2 }, (c) => cabins(c, w));
  for (const s of [-1, 1]) b.at({ x: (s * w) / 2, z: cz, ry: -(s * Math.PI) / 2 + (s < 0 ? 0 : 0) }, (c) => cabins(c, d - 2.8));
  for (const s of [-1, 1]) b.at({ x: s * (w / 4 + 0.6), z: cz + d / 2, ry: Math.PI }, (c) => cabins(c, w / 2 - 1.2));
  // Gate, ladders, diving board, float line.
  b.at(0, 0, cz + d / 2 - 0.1, (c) => { c.mat('wood-painted', color); for (const x of [-1.15, 1.15]) c.box(0.22, 3.6, 0.22, { x }); c.box(2.8, 0.5, 0.14, { y: 3.1 }).sign(name, 2.6, 0.4, { y: 3.15, z: 0.08, ry: Math.PI, background: '#2f5d68', color: '#f5ecd2', glow: 0.4, font: 'serif' }).light([0, 2.8, 0.4], { color: '#ffd29a', intensity: 60, range: 9, when: 'night' }); });
  for (const x of [-w / 4, w / 4]) b.at({ x, z: cz + d / 2 - t }, (c) => quayLadder(c, { h: sea + 1, color: '#e9e6da', grips: false }));
  b.at(0, 0, cz - d / 2 + t, (c) => c.mat('wood-painted', '#c0402e').box(0.5, 0.07, 3, { y: 0.45, z: 1 }).box(0.4, 0.45, 0.2, { z: 0.1 }));
  for (const s of [-1, 1]) b.mat('wood-painted', '#f7f2e4').box(0.07, 1, bridge, { x: s * 0.95, y: 0, z: -bridge / 2, skip: 'tbflrk' }).tube([[s * 0.95, 0.95, 0], [s * 0.95, 0.95, -bridge]], 0.035, { segments: 5 });
  many(b, [-1, 1].flatMap((s) => spread(5, bridge / 4.2).map((z) => ({ x: s * 0.95, z: z - bridge / 2 }))), (c) => c.mat('wood-painted', '#f7f2e4').box(0.08, 0.95, 0.08));
}

/** Bathing platform of a sea club: timber deck on piles with loungers, parasols, ladders, shower and a line of floats. Shore edge z = 0. */
export function bathingDeck(b: ModelBuilderApi, o: { w?: number; d?: number; sea?: number; color?: string } = {}): void {
  const { w = 16, d = 8, sea = FREEBOARD, color = '#2f6f9f' } = o;
  b.mat('wood-deck', '#b39870').box(w, 0.2, d, { y: -0.2, z: -d / 2 }).collideBox(w, 0.3, d, { y: -0.3, z: -d / 2 });
  if (b.lod === 2) return;
  many(b, grid(w - 0.6, d - 0.6, 3).map((p) => ({ x: p.x, y: -sea - 3, z: p.z - d / 2 })), (c) => c.mat('steel', '#8b9296').cylinder(0.1, sea + 2.8, { segments: c.detail ? 8 : 4, caps: false }));
  const pairs = spread(Math.floor(w / 2.9), 2.9);
  many(b, pairs.flatMap((x) => [-0.62, 0.62].map((s) => ({ x: x + s, z: -d * 0.42 }))), (c) => sunLounger(c));
  for (const x of pairs) b.at(x, 0, -d * 0.42 + 0.3, (c) => parasol(c, { w: 2, h: 2.3, color, round: true }));
  for (const x of [-w / 3, w / 3]) b.at(x, 0, -d, (c) => quayLadder(c, { h: sea + 1.1, color: '#d9dde0' }));
  b.at(w / 2 - 0.6, 0, -1, (c) => c.mat('steel').tube([[0, 0, 0], [0, 2.2, 0], [0, 2.2, -0.4]], 0.03, { segments: 7, elbow: 0.12 }).cylinder(0.1, 0.03, { y: 2.12, z: -0.4, segments: 10 }));
  const far: Vec3[] = [[-w / 2 - 4, -sea, -d - 1], [-w / 2 - 4, -sea, -d - 14], [w / 2 + 4, -sea, -d - 14], [w / 2 + 4, -sea, -d - 1]];
  for (let i = 1; i < 4; i++) floatLine(b, far[i - 1]!, far[i]!);
}
