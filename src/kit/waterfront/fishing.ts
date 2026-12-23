import type { ModelBuilderApi } from '@contracts';
import { bulbString } from '../props/street/flags.ts';
import { sandal } from '../boat/small-wood.ts';
import { lowStool } from './seating.ts';
import { FREEBOARD, many, spread } from './shore.ts';

/** Heap of fishing net with a line of floats, about `r` metres in radius. */
export function netPile(b: ModelBuilderApi, o: { r?: number; color?: string; floats?: string } = {}): void {
  const { r = 0.9, color = '#2f6f6a', floats = '#e07b2a' } = o, n = b.detail ? 16 : 7;
  if (b.lod === 2) return;
  b.collideCylinder(r * 0.8, r * 0.5).mat('fabric', color).warp((x, y, z) => { const a = Math.atan2(z, x), k = 1 + 0.14 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 7 + y * 9); return [x * k, y * (1 + 0.16 * Math.sin(a * 5 + x * 4)), z * k]; }, (c) => c.lathe([[r, 0], [r * 0.95, r * 0.14], [r * 0.74, r * 0.34], [r * 0.42, r * 0.52], [0, r * 0.56]], { segments: n }));
  if (!b.detail) return;
  for (let k = 0; k < 3; k++) b.mat('fabric', k % 2 ? '#c9b98f' : '#3f8a80').tube(Array.from({ length: 12 }, (_, i) => { const a = i * 0.55 + k * 2, q = r * (0.95 - i * 0.05); return [Math.cos(a) * q, 0.06 + r * 0.5 * (1 - (q / r) ** 2) + r * 0.08, Math.sin(a) * q] as const; }), 0.018, { segments: 4 });
  for (let i = 0; i < 11; i++) { const a = i * 0.6 + 0.4, q = r * (0.92 - i * 0.045); b.mat('plastic', floats).at({ x: Math.cos(a) * q, y: r * 0.56 * (1 - (q / r) ** 2) + 0.09, z: Math.sin(a) * q, ry: a, rz: 1.3 }, (c) => c.lathe([[0, -0.07], [0.04, -0.05], [0.05, 0], [0.04, 0.05], [0, 0.07]], { segments: 7 })); }
}

/** Net hung to dry between posts, along x. */
export function netRack(b: ModelBuilderApi, o: { w?: number; h?: number; color?: string } = {}): void {
  const { w = 5, h = 2.1, color = '#2f7a72' } = o, posts = Math.max(2, Math.round(w / 2.5) + 1);
  if (b.lod === 2) return;
  b.mat('wood-weathered', '#6f5c48'); for (const x of spread(posts, w / (posts - 1))) b.cylinder(0.05, h, { x, segments: 6 }).collideCylinder(0.06, h, { x });
  b.tube([[-w / 2, h, 0], [w / 2, h, 0]], 0.04, { segments: 5 });
  if (!b.detail) { b.mat('fabric', color).box(w - 0.1, h * 0.6, 0.02, { y: h * 0.38 }); return; }
  b.mat('fabric', color).warp((x, y, z) => [x, y + 0.14 * Math.sin(x * 2.3) * (1 - y / h), z + 0.12 * Math.sin(x * 5) * (1 - y / h)], (c) => c.lattice(w - 0.1, h * 0.66, { y: h * 0.34, pattern: 'diamond', step: 0.26, bar: 0.013, depth: 0.012, border: 0.02 }), { step: 0.9 });
  for (const x of spread(Math.floor(w / 0.35), 0.35)) b.mat('plastic', '#e07b2a').sphere(0.045, { x, y: h - 0.1, z: -0.05, segments: 6 });
}

/** Stack of plastic fish crates; the top one holds ice and fish when `full`. */
export function fishCrates(b: ModelBuilderApi, o: { count?: number; color?: string; full?: boolean } = {}): void {
  const { count = 4, color = '#2c6fae', full = true } = o, [w, h, d] = [0.6, 0.2, 0.4];
  if (b.lod === 2) return;
  b.collideBox(w, count * h, d);
  for (let i = 0; i < count; i++) b.at({ y: i * h, ry: b.random(-0.08, 0.08) }, (c) => {
    c.mat('plastic', i % 3 === 2 ? '#d9d6cc' : color);
    if (!c.detail || i < count - 1) { c.box(w, h - 0.02, d, { taper: 1.04, skip: 'b' }); return; }
    c.box(w, 0.02, d); for (const s of [-1, 1]) c.box(w, h, 0.02, { z: s * (d / 2 - 0.01) }).box(0.02, h, d - 0.04, { x: s * (w / 2 - 0.01) });
    if (!full) return;
    c.mat('white', '#e6eef2').box(w - 0.05, 0.1, d - 0.05, { y: 0.03 }).mat('steel', '#a9b7c0');
    for (let k = 0; k < 14; k++) c.at({ x: (((k * 5) % 7) - 3) * 0.075, y: 0.135, z: k < 7 ? -0.09 : 0.09, ry: b.random(-0.25, 0.25) }, (e) => e.box(0.05, 0.03, 0.17, { taper: [0.5, 0.8], skip: 'b' }).box(0.045, 0.008, 0.05, { z: 0.1, y: 0.01 }));
  });
}

/** Fishmonger's stand of Karaköy and Kadıköy: round red trays with rows of fish on wet leaves, scale, awning and bare bulbs; sells towards -Z. */
export function fishStall(b: ModelBuilderApi, o: { trays?: number; name?: string; awning?: string } = {}): void {
  const { trays = 4, name = 'TAZE BALIK', awning = '#b3282a' } = o, w = trays * 1.02 + 0.3, h = 2.5;
  b.collideBox(w, 1, 1.5);
  b.mat('canvas-awning', awning).at({ y: h, z: -1.05, rx: -0.2 }, (c) => c.box(w + 0.6, 0.04, 2.5, { z: 1 }));
  if (b.lod === 2) return;
  for (const x of [-w / 2 - 0.1, w / 2 + 0.1]) for (const z of [-0.9, 0.9]) b.mat('metal-painted', '#3b4245').cylinder(0.025, h + (z > 0 ? 0.35 : 0), { x, z, segments: 6 });
  b.mat('wood-painted', '#2a6b8f').box(w, 0.7, 1.2, { taper: 1 });
  b.sign(name, w * 0.7, 0.34, { y: h - 0.02, z: -1.09, background: awning, color: '#ffffff', glow: 0.5, font: 'display' });
  for (const [i, x] of spread(trays, 1.02).entries()) b.at({ x, y: 0.82, z: -0.12, rx: 0.2 }, (c) => {
    c.mat('wood-painted', '#c0241f').cylinder(0.48, 0.06, { top: 0.5, segments: b.detail ? 22 : 8 });
    if (!b.detail) return;
    c.mat('hedge', '#3c5f30').cylinder(0.45, 0.012, { y: 0.06, segments: 16 });
    const long = [0.17, 0.24, 0.3, 0.14][i % 4]!, tint = ['#a9b7c0', '#7f94a6', '#c7b9a2', '#c98d86'][i % 4]!;
    c.mat('steel', tint);
    for (let ring = 0; ring < 2; ring++) { const n = Math.floor((ring ? 9 : 16) * (0.2 / long) ** 0.6), q = ring ? 0.16 : 0.33; for (let k = 0; k < n; k++) c.at({ ry: (k / n) * Math.PI * 2 }, (e) => e.at({ z: -q, y: 0.075 + ring * 0.03, rx: 0.12 }, (f) => f.box(long * 0.26, 0.035, long * 0.8, { taper: [0.5, 0.8], skip: 'b' }).at({ z: long * 0.5 }, (g) => g.box(long * 0.24, 0.008, long * 0.24, { y: 0.01, skip: 'b' })))); }
    c.at(0.1, 0.12, -0.05, (e) => e.sign(['HAMSİ', 'İSTAVRİT', 'LÜFER', 'BARBUN'][i % 4]!, 0.22, 0.12, { background: '#fbf7e6', color: '#b01c1c', glow: 0 }));
  });
  bulbString(b, [-w / 2, h - 0.12, -0.75], [w / 2, h - 0.12, -0.75], { sag: 0.12, step: 0.45, colors: ['#ffe9bf'] });
  b.anchor('npc.fishmonger', [0, 0, 1], 0).anchor('buy', [0, 0, -1.4], Math.PI);
}

/** Fisherman's hut of boards and corrugated iron with a stove pipe, bench, ropes and life ring. Front to -Z. */
export function fishingHut(b: ModelBuilderApi, o: { w?: number; d?: number; color?: string; number?: string } = {}): void {
  const { w = 3, d = 2.6, color = '#4d7f96', number } = o, h = 2.3;
  b.collideBox(w, h, d).mat('wood-weathered', color).box(w, h, d).mat('corrugated', '#8b8d88').at({ y: h, rx: 0.12 }, (c) => c.box(w + 0.5, 0.05, d + 0.6));
  if (b.lod === 2) return;
  b.at(-w * 0.2, 0, -d / 2, (c) => c.door(0.85, 1.9, { style: 'panel', leaf: 'wood-weathered' })).at(w * 0.25, 1, -d / 2, (c) => c.window(0.8, 0.7, { panes: [2, 1], surround: 0.06, trim: 'wood-painted' }));
  if (!b.detail) return;
  b.mat('rust').tube([[w * 0.3, h * 0.8, d / 2], [w * 0.3, h * 0.8, d / 2 + 0.2], [w * 0.3, h + 0.8, d / 2 + 0.2]], 0.05, { segments: 8, elbow: 0.08 }).cone(0.1, 0.08, { x: w * 0.3, y: h + 0.84, z: d / 2 + 0.2, segments: 8 });
  b.mat('wood-weathered', '#7b6650').box(1.1, 0.05, 0.3, { x: w * 0.25, y: 0.42, z: -d / 2 - 0.25 }).box(0.06, 0.42, 0.26, { x: w * 0.25 - 0.45, z: -d / 2 - 0.25 }).box(0.06, 0.42, 0.26, { x: w * 0.25 + 0.45, z: -d / 2 - 0.25 });
  b.mat('fabric', '#cdbd92'); for (let i = 0; i < 4; i++) b.at({ x: w * 0.47, y: 1.4 - i * 0.03, z: -d / 2 - 0.05 - i * 0.012, rx: Math.PI / 2 }, (c) => c.torus(0.17 + i * 0.012, 0.016, { segments: 14 }));
  if (number) b.sign(number, 0.3, 0.22, { x: -w * 0.2, y: 2, z: -d / 2 - 0.06, background: '#f3efe2', color: '#1c3f5a', glow: 0 });
}

/** Fishing shelter behind a quay edge (z = 0): row of huts, nets, crates, stools round a brazier, one rowing boat hauled out and one afloat. */
export function fishingShelter(b: ModelBuilderApi, o: { huts?: number; d?: number; sea?: number; /** Rowing boats. */ boats?: 0 | 1 | 2 } = {}): void {
  const { huts = 5, d = 9, sea = FREEBOARD, boats = 2 } = o, step = 3.7, w = huts * step;
  for (const [i, x] of spread(huts, step).entries()) b.at({ x: x + b.random(-0.15, 0.15), z: d - 1.6 + b.random(-0.2, 0.2), ry: b.random(-0.04, 0.04) }, (c) => fishingHut(c, { color: ['#4d7f96', '#a34f3a', '#c7b27c', '#5b8a63', '#8d9aa0'][i % 5], number: `${i + 1}`, w: b.random(2.7, 3.2) }));
  b.at(-w * 0.28, 0, 2.6, (c) => netPile(c, { r: 1.1 })).at(w * 0.05, 0, 1.9, (c) => netPile(c, { r: 0.8, color: '#7b3f2f', floats: '#f0efe8' }));
  b.at({ x: w * 0.36, z: 3.4, ry: 0.1 }, (c) => netRack(c));
  many(b, [{ x: w * 0.17, z: 2.1, ry: 0.2 }, { x: w * 0.17 + 0.75, z: 2.2, ry: -0.1 }, { x: -w * 0.05, z: 4.6, ry: 1.2 }], (c) => fishCrates(c));
  b.at(-w * 0.08, 0, 3.6, (c) => { if (b.lod === 2) return; c.mat('rust').cylinder(0.24, 0.42, { segments: b.detail ? 12 : 6, top: 0.27 }).mat('led-amber', '#ff7a24').cylinder(0.22, 0.01, { y: 0.42, segments: 10 }).light([0, 0.7, 0], { color: '#ff8a3a', intensity: 40, range: 7, when: 'night' }); for (const [i, a] of [0.3, 1.8, 3.3, 4.9].entries()) c.at({ x: Math.cos(a) * 1, z: Math.sin(a) * 1, ry: a }, (e) => lowStool(e, { style: i % 2 ? 'wood' : 'plastic', color: i % 2 ? undefined : '#e4e1d6' })); });
  for (let i = 0; i < boats; i++) b.at(i === 0 ? { x: -w * 0.44, z: 3, ry: 0.2, rz: 0.12 } : { x: w * 0.1, y: -sea, z: -2.6, ry: 0.15 * i }, (c) => sandal(c, { motor: i > 0, side: ['wood-painted#2f6ea3', 'wood-painted#f1eee4', 'wood-painted#b8402f'][i % 3] }));
}
