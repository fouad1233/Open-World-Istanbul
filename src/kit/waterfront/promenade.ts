import type { ModelBuilderApi, Vec3 } from '@contracts';
import { promenadeLamp } from '../props/street/lamps.ts';
import { shoreBench } from '../props/street/seats.ts';
import { quayWall, type QuayOptions } from './quay.ts';
import { many, shoreBoxes, shoreLine, shorePlaces, type Shore } from './shore.ts';
import { planeTree } from './trees.ts';

export type SeaRailingStyle = 'bars' | 'cable' | 'waves' | 'stone' | 'chain';

export interface SeaRailingOptions {
  style?: SeaRailingStyle;
  h?: number;
  color?: string;
  /** Metres inland from the edge. */
  inset?: number;
  /** Stretches of the edge without railing, in metres along it. */
  gaps?: ReadonlyArray<{ from: number; to: number }>;
}

/** Railing along the sea: painted iron bars, steel cables, cast waves, stone balusters or low posts with a chain. */
export function seaRailing(b: ModelBuilderApi, line: Shore = 20, o: SeaRailingOptions = {}): void {
  const { style = 'bars', h = style === 'chain' ? 0.75 : 1.05, inset = 0.35 } = o, color = o.color ?? { bars: '#2e5f77', cable: '#c9cdd0', waves: '#22303a', stone: '#d8d0bf', chain: '#26292c' }[style];
  const edge = shoreLine(line), ends = [0, ...[...(o.gaps ?? [])].sort((p, q) => p.from - q.from).flatMap((g) => [g.from, g.to]), edge.length];
  for (let i = 0; i < ends.length; i += 2) {
    const from = ends[i]!, to = ends[i + 1]!;
    if (to - from < 0.5) continue;
    shoreBoxes(b, edge, [-inset - 0.06, -inset + 0.06], [0, h], { from, to });
    if (b.lod === 2) continue;
    const at = (y: number): Vec3[] => edge.path({ from, to, x: -inset, y }), steel = style === 'cable' ? 'steel' : 'metal-painted';
    if (style === 'stone') { b.mat('limestone-pale', color).balustrade(at(0), { style: 'turned', h, post: 3, step: 0.28 }); continue; }
    const step = style === 'chain' ? 2.4 : style === 'waves' ? 2 : 1.8, posts = shorePlaces(edge, step, { from, to, out: -inset });
    many(b, posts, (p) => {
      if (style === 'chain') p.mat('iron-black', color).lathe([[0.11, 0], [0.07, 0.1], [0.05, h * 0.8], [0.08, h * 0.86], [0.06, h * 0.95], [0, h]], { segments: p.detail ? 10 : 5 });
      else { p.mat(steel, color).box(0.06, h, style === 'cable' ? 0.02 : 0.06, { skip: 'b' }); if (p.detail) p.box(0.16, 0.015, 0.16); }
    });
    if (style === 'chain') { if (b.detail) for (let k = 1; k < posts.length; k++) { const [p, q] = [posts[k - 1]!, posts[k]!]; b.mat('iron-black', color).chain([[p.x, p.y + h * 0.8, p.z], [q.x, q.y + h * 0.8, q.z]], 0.011, { sag: 0.22, link: 0.12 }); } continue; }
    b.mat(style === 'cable' ? 'wood-light' : 'metal-painted', style === 'cable' ? '#9b6c42' : color).tube(at(h), style === 'cable' ? 0.04 : 0.03, { segments: b.detail ? 8 : 4 });
    if (!b.detail) { b.mat(steel, color).tube(at(h * 0.5), 0.02, { segments: 3 }); continue; }
    b.mat(steel, color);
    if (style === 'cable') for (const y of [0.18, 0.36, 0.54, 0.72, 0.88]) b.tube(at(y), 0.005, { segments: 4 });
    else { b.tube(at(0.12), 0.016, { segments: 6 }); b.tube(at(h - 0.14), 0.016, { segments: 6 }); }
    if (style === 'bars') many(b, shorePlaces(edge, 0.14, { from, to, out: -inset, up: 0.12 }), (p) => p.cylinder(0.008, h - 0.26, { segments: 4, caps: false }));
    if (style === 'waves') many(b, shorePlaces(edge, step, { from, to, out: -inset, up: h * 0.46, ends: false }), (p) => {
      for (const [y, s] of [[-0.17, 1], [0.02, -1], [0.2, 1]] as const) p.tube(Array.from({ length: 13 }, (_, k) => [(k / 12 - 0.5) * step, y + s * 0.075 * Math.sin((k / 12) * Math.PI * 4), 0] as const), 0.014, { segments: 5 });
    }, 3);
  }
}

/** Clamp with a tube on the railing that holds an angler's rod; stands at the railing foot, looks to the sea. `rods` with rod and line. */
export function rodHolder(b: ModelBuilderApi, o: { rods?: 0 | 1 | 2; h?: number; color?: string } = {}): void {
  const { rods = 1, h = 1.05, color = '#1d3b57' } = o;
  if (!b.detail) return;
  for (let i = 0; i < Math.max(1, rods); i++) b.at({ x: (i - (Math.max(1, rods) - 1) / 2) * 0.3, y: h - 0.12, z: 0.06, rx: -0.5, rz: b.random(-0.08, 0.08) }, (c) => {
    c.mat('steel').cylinder(0.028, 0.32, { segments: 8, caps: false }).box(0.08, 0.05, 0.1, { y: 0.1 });
    if (i >= rods) return;
    c.mat('rubber').cylinder(0.016, 0.5, { y: -0.12, segments: 6 }).mat('carbon', color).cylinder(0.011, 3.3, { y: 0.38, top: 0.002, segments: 5 });
    c.mat('steel').cylinder(0.045, 0.05, { x: 0.05, y: 0.3, segments: 8 });
    c.mat('white').tube([[0, 3.66, 0], [0, 2.2, -3], [0, -0.5, -5.5]], 0.002, { segments: 3 });
  });
}

/** What an angler of the Bosphorus keeps at his feet: bucket with horse mackerel, tackle box, folding stool, bread bag. */
export function anglerSpot(b: ModelBuilderApi, o: { rods?: 0 | 1 | 2; color?: string } = {}): void {
  if (b.lod === 2) return;
  rodHolder(b, { rods: o.rods ?? 2 });
  b.mat('plastic', o.color ?? '#2d6fb0').cylinder(0.12, 0.27, { x: -0.55, z: 0.35, top: 0.155, segments: b.detail ? 14 : 6, caps: false }).cylinder(0.12, 0.01, { x: -0.55, z: 0.35, segments: 10 });
  b.mat('plastic', '#39474d').box(0.42, 0.2, 0.22, { x: 0.45, z: 0.45, bevel: 0.015 });
  if (!b.detail) return;
  b.mat('glass-dark').cylinder(0.14, 0.004, { x: -0.55, y: 0.18, z: 0.35, segments: 12 }).mat('steel');
  for (let i = 0; i < 6; i++) b.at({ x: -0.55 + b.random(-0.06, 0.06), y: 0.19, z: 0.35 + b.random(-0.06, 0.06), ry: b.random(0, 6), rx: Math.PI / 2 }, (c) => c.sphere(0.014, { squash: 4, segments: 5 }));
  b.mat('plastic', '#d64a2a').box(0.43, 0.03, 0.05, { x: 0.45, y: 0.2, z: 0.45 });
  b.at(0.05, 0, 0.85, (c) => { c.mat('fabric', '#2f5b3d').box(0.36, 0.015, 0.34, { y: 0.4 }).mat('steel'); for (const x of [-0.17, 0.17]) c.tube([[x, 0, -0.17], [x, 0.4, 0.17]], 0.01, { segments: 5 }).tube([[x, 0, 0.17], [x, 0.4, -0.17]], 0.01, { segments: 5 }); });
}

/** Coin telescope on a column for the view over the Bosphorus; looks to -Z. */
export function coinTelescope(b: ModelBuilderApi, o: { color?: string } = {}): void {
  if (b.lod === 2) return;
  b.collideCylinder(0.2, 1.3).mat('metal-painted', o.color ?? '#2a5d86').lathe([[0.2, 0], [0.2, 0.04], [0.07, 0.14], [0.055, 1.1], [0.09, 1.16], [0, 1.18]], { segments: b.detail ? 14 : 6 });
  b.at({ y: 1.33, rx: -0.06 }, (c) => c.box(0.3, 0.2, 0.42, { round: 0.06 }).mirrorX((d) => d.mat('iron-black').at({ x: 0.075, y: 0.1, z: -0.2, rx: -Math.PI / 2 }, (e) => e.cylinder(0.055, 0.12, { segments: 10 })).at({ x: 0.05, y: 0.12, z: 0.2, rx: Math.PI / 2 }, (e) => e.cylinder(0.025, 0.07, { segments: 8 }))));
}

export interface PromenadeOptions {
  /** Depth of the walk inland. */
  width?: number;
  paving?: string;
  color?: string;
  railing?: SeaRailingStyle | 'none';
  /** Distances; 0 = none. */
  lamps?: number;
  benches?: number;
  trees?: number;
  anglers?: number;
  quay?: QuayOptions;
}

/** Walk along the sea with quay wall, paving, railing, globe lamps, benches that look at the water, plane trees and anglers. */
export function promenade(b: ModelBuilderApi, line: Shore = 48, o: PromenadeOptions = {}): void {
  const { width = 7, paving = 'plaza-stone', color = '#bdb5a5', railing = 'bars', lamps = 16, benches = 8, trees = 0, anglers = 12 } = o, edge = shoreLine(line);
  quayWall(b, edge, { bollards: railing === 'none' ? 12 : 0, ladders: 0, ...o.quay });
  b.mat(paving, color); edge.sweep(b, [[-width, 0], [-0.9, 0]].map(([x, y]) => [x!, y! - 0.004] as const).reverse(), { open: true });
  shoreBoxes(b, edge, [-width, -0.9], [-0.4, 0]);
  if (b.lod < 2) {
    b.mat('basalt', '#6a6966'); edge.sweep(b, [[-1.35, 0], [-1.6, 0]], { open: true });
    b.mat('kerb'); edge.sweep(b, [[-width - 0.2, -0.2], [-width, -0.2], [-width, 0.06], [-width - 0.2, 0.06]]);
  }
  if (railing !== 'none') seaRailing(b, edge, { style: railing });
  if (lamps) many(b, shorePlaces(edge, lamps, { out: -1.5, ends: false }), (p) => promenadeLamp(p), 4);
  if (benches) many(b, shorePlaces(edge, benches, { out: -width + 1, ends: false }).filter((_, i) => i % 2 === 0 || benches > 7), (p) => shoreBench(p), 4);
  if (trees) for (const p of shorePlaces(edge, trees, { out: -width - 1.6, ends: false })) b.at(p, (c) => planeTree(c, { h: 11, spread: 9, trunk: 0.35, leaves: 90 }));
  if (anglers && railing !== 'none') for (const p of shorePlaces(edge, anglers, { out: -0.4, ends: false })) b.at(p, (c) => c.at(2.2, 0, 0, (d) => anglerSpot(d)));
}
