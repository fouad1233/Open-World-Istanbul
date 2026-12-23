import type { ModelBuilderApi, Vec3 } from '@contracts';
import { type Deck, type Ground, groundAt } from './deck.ts';
import { railingWithGaps } from './furniture.ts';
import { girder } from './girders.ts';
import { piers } from './piers.ts';
import { bar, slab } from './shapes.ts';

export interface StairOptions {
  /** Station on the bridge and the side where the stairs leave: 1 = right of the way. */
  s: number;
  side: 1 | -1;
  /** Way down seen from above: along the deck line (1), against it (-1), or straight out (0). */
  run?: 1 | -1 | 0;
  width?: number;
}

export interface FootbridgeOptions {
  ground?: Ground;
  /** `vault` curved sheets on hoops as over the metrobus road, `flat` slim plate, `none` open. */
  roof?: 'vault' | 'flat' | 'none';
  sides?: 'bars' | 'glass' | 'fence';
  girder?: 'slab' | 'truss' | 'box';
  /** Stations of the piers; default at every stairway. */
  piers?: readonly number[];
  stairs?: readonly StairOptions[];
  lifts?: ReadonlyArray<{ s: number; side: 1 | -1; name?: string }>;
  color?: string;
  accent?: string;
  /** Text on the side of the bridge, read from both directions of the road below. */
  name?: string;
  lights?: boolean;
}

/** Footbridge over a main road, metrobus type: roof, stairs, lifts and lights around a deck. */
export function footbridge(b: ModelBuilderApi, deck: Deck, opts: FootbridgeOptions = {}): void {
  const { ground = 0, roof = 'vault', sides = 'bars', girder: kind = 'slab', color = '#d7dadb', accent = '#c4372f', lights = true } = opts;
  const w = deck.width / 2, l = deck.length;
  const stairs = opts.stairs ?? [{ s: 1.4, side: 1, run: 1 }, { s: l - 1.4, side: 1, run: -1 }], lifts = opts.lifts ?? [];
  b.mat('terrazzo', '#a9a49a');
  b.solid(() => deck.sweep(b, slab(-w, -0.14, w, 0)));
  if (kind === 'truss') sideTruss(b, deck, color);
  girder(b, deck, { kind: kind === 'truss' ? 'slab' : kind, depth: kind === 'box' ? 1.1 : 0.55, mat: 'metal-painted', color });
  const feet = opts.piers ?? [...new Set([2.4, l - 2.4, ...stairs.map((q) => Math.min(Math.max(q.s, 2.4), l - 2.4))])];
  piers(b, deck, feet, { kind: 'twin', width: deck.width * 0.9, thickness: 0.6, footing: 0.4, ground, drop: kind === 'box' ? 1.24 : 0.69 });

  // Openings in the railings for stairs and lifts.
  const gaps = [...stairs.map((q) => ({ side: q.side, s: q.s, w: q.width ?? 2.4 })), ...lifts.map((q) => ({ side: q.side, s: q.s, w: 1.4 }))];
  for (const k of [-1, 1]) {
    const open = gaps.filter((q) => q.side === k).map((q) => ({ from: q.s - q.w / 2, to: q.s + q.w / 2 }));
    railingWithGaps(b, deck, { x: k * (w - 0.06), style: sides, h: sides === 'fence' ? 2.2 : 1.2, color: '#8e979c' }, open);
  }
  for (const s of [0, l]) if (!stairs.some((q) => Math.abs(q.s - s) < 0.5 && q.run === 0)) endRail(b, deck, s, w);

  if (roof !== 'none') canopy(b, deck, roof, color, accent);
  for (const q of stairs) stairway(b, deck, q, ground, color, roof !== 'none');
  lifts.forEach((q, i) => {
    const p = deck.at(q.s, q.side * (w + 1.05)), y = groundAt(ground, p[0], p[2]);
    b.at({ x: p[0], y, z: p[2], ry: deck.yaw(q.s) + (q.side > 0 ? Math.PI / 2 : -Math.PI / 2) }, () => lift(b, { h: p[1] - y, name: q.name ?? `lift.${i + 1}` }));
  });
  if (opts.name && b.lod < 2) for (const k of [-1, 1]) {
    deck.inside(b, l / 2, () => b.at({ x: k * (w + 0.12), y: -0.62, ry: (-k * Math.PI) / 2 }, () => {
      const len = Math.min(l * 0.4, opts.name!.length * 0.42 + 1);
      b.mat('metal-painted', '#3b4246').box(len + 0.1, 0.72, 0.06, { z: 0.04, y: -0.06 }).sign(opts.name!, len, 0.6, { background: '#1d4b9a', color: '#ffffff', glow: 0.5 });
    }));
  }
  if (lights && b.lod < 2) {
    const places = deck.places(6, { ends: false, y: roof === 'vault' ? 2.26 + deck.width * 0.24 : roof === 'flat' ? 2.3 : 0 });
    b.mat('lamp', '#f4f6ff').instances(places, () => b.box(0.14, 0.06, 1.3));
    places.forEach((p, i) => { if (i % 2 === 0) b.light([p.x, p.y - 0.2, p.z], { color: '#eef2ff', intensity: 45, range: 10 }); });
  }
}

function endRail(b: ModelBuilderApi, deck: Deck, s: number, w: number): void {
  if (b.lod < 2) deck.inside(b, s, () => b.mat('metal-painted', '#8e979c').box(w * 2, 1.2, 0.06, { skip: 'b' }).collideBox(w * 2, 1.2, 0.12));
}

function sideTruss(b: ModelBuilderApi, deck: Deck, color: string): void {
  b.mat('metal-painted', color);
  const x = deck.width / 2 + 0.12, h = 2.5, n = Math.max(2, Math.round(deck.length / 3)), f = deck.length / n;
  for (const k of [-1, 1]) {
    for (const y of [0, h]) deck.sweep(b, slab(k * x - 0.1, y - 0.2, k * x + 0.1, y));
    if (b.lod === 2) continue;
    for (let i = 0; i < n; i++) {
      bar(b, deck.at(i * f, k * x, i % 2 ? h - 0.1 : -0.1), deck.at((i + 1) * f, k * x, i % 2 ? -0.1 : h - 0.1), 0.14);
      if (b.detail) bar(b, deck.at(i * f, k * x), deck.at(i * f, k * x, h - 0.1), 0.1);
    }
  }
}

function canopy(b: ModelBuilderApi, deck: Deck, roof: 'vault' | 'flat', color: string, accent: string): void {
  const x = deck.width / 2 + 0.1, spring = 2.35, rise = roof === 'vault' ? deck.width * 0.24 : 0.14, n = b.lod === 0 ? 8 : 4;
  const hoop: Vec3[] = Array.from({ length: n + 1 }, (_, i): Vec3 => {
    const a = (Math.PI * i) / n;
    return [Math.cos(a) * x, spring + Math.sin(a) * rise, 0];
  });
  const skin = hoop.map((p): [number, number] => [p[0], p[1] + 0.05]);
  b.mat(roof === 'vault' ? 'corrugated' : 'metal-painted', roof === 'vault' ? '#c9d2d4' : color);
  if (roof === 'vault') deck.sweep(b, [...skin, ...[...skin].reverse().map(([u, v]): [number, number] => [u * 0.985, v - 0.05])], { smooth: true });
  else deck.sweep(b, slab(-x - 0.35, spring, x + 0.35, spring + 0.16));
  b.mat('metal-painted', accent);
  for (const k of [-1, 1]) deck.sweep(b, slab(k * x - 0.06, spring - 0.08, k * x + 0.06, spring + 0.08));
  if (b.lod === 2) return;
  b.mat('metal-painted', color).instances(deck.places(3), () => {
    for (const k of [-1, 1]) b.box(0.09, spring + 0.5, 0.12, { x: k * x, y: -0.5, skip: 'tb' });
    if (roof === 'vault' && b.detail) b.tube(hoop.map((p): Vec3 => [p[0] * 0.98, p[1] - 0.03, 0]), 0.035, { segments: 4 });
  });
}

/** Length seen from above of a stairway that comes down `h` metres, with its landing halfway. */
export function stairRun(h: number): number {
  const steps = Math.ceil(h / 0.165);
  return steps * 0.3 + (steps > 12 ? 1.4 : 0);
}

/** Flight of stairs with landings from the edge of a deck down to the ground, with railings and a smooth ramp for collision. */
export function stairway(b: ModelBuilderApi, deck: Deck, q: StairOptions, ground: Ground, color: string, roofed: boolean): void {
  const { s, side, run = 1, width = 2.4 } = q;
  const edge = deck.width / 2;
  // Frame at the edge of the deck: -Z leads away along the stairs, y = 0 is the deck.
  const turn = run === 0 ? -side * (Math.PI / 2) : run > 0 ? 0 : Math.PI;
  const start = run === 0 ? deck.at(s, side * edge) : deck.at(s + run * (width / 2), side * (edge + width / 2 + 0.02));
  if (run !== 0) deck.inside(b, s, () => {
    b.mat('terrazzo', '#a9a49a').box(width, 0.3, width, { x: side * (edge + width / 2), y: -0.3 }).collideBox(width, 0.3, width, { x: side * (edge + width / 2), y: -0.3 });
    // Guard on the two outer sides of the landing.
    if (b.lod < 2) {
      b.mat('metal-painted', '#8e979c').box(0.06, 1.2, width, { x: side * (edge + width) }).box(width, 1.2, 0.06, { x: side * (edge + width / 2), z: (run * width) / 2 });
      b.collideBox(0.1, 1.2, width, { x: side * (edge + width) }).collideBox(width, 1.2, 0.1, { x: side * (edge + width / 2), z: (run * width) / 2 });
    }
  });
  const yaw = deck.yaw(s) + turn, ahead = (d: number): Vec3 => [start[0] - Math.sin(yaw) * d, start[1], start[2] - Math.cos(yaw) * d];
  // The ground under the lower end decides the length; two steps of search are enough on a slope.
  let h = start[1] - groundAt(ground, start[0], start[2]);
  for (let i = 0; i < 2; i++) {
    const p = ahead(stairRun(h));
    h = start[1] - groundAt(ground, p[0], p[2]);
  }
  if (h < 0.3) return;
  const steps = Math.ceil(h / 0.165), rise = h / steps, tread = 0.3, half = Math.ceil(steps / 2), rest = steps > 12 ? 1.4 : 0;
  const flights = rest ? [{ z: 0, y: 0, n: half }, { z: half * tread + rest, y: half * rise, n: steps - half }] : [{ z: 0, y: 0, n: steps }];
  b.at({ x: start[0], y: start[1], z: start[2], ry: yaw }, () => {
    for (const f of flights) {
      const l = f.n * tread, d = f.n * rise, slope = Math.atan2(d, l);
      b.at({ y: -f.y, z: -f.z }, () => {
        b.mat('concrete', '#b9b5ab');
        if (b.detail) b.at({ y: -d, z: -l }, () => b.stairs(width, rise, tread, f.n, { solid: false }));
        else b.at({ rx: -slope }, () => b.box(width, 0.3, Math.hypot(l, d), { y: -0.3, z: -Math.hypot(l, d) / 2 }));
        b.at({ rx: -slope }, () => b.collideBox(width, 0.3, Math.hypot(l, d), { y: -0.28, z: -Math.hypot(l, d) / 2 }));
        b.mat('metal-painted', color);
        for (const k of [-1, 1]) {
          const x = (k * width) / 2;
          bar(b, [x, -0.16, 0], [x, -d - 0.16, -l], 0.08, 0.42);
          b.at({ x, rx: -slope }, () => b.collideBox(0.1, 1, Math.hypot(l, d), { z: -Math.hypot(l, d) / 2 }));
          if (b.lod === 2) continue;
          for (const y of b.detail ? [0.55, 1] : [1]) bar(b, [x, y, 0], [x, -d + y, -l], 0.05);
          if (b.detail) for (let i = 0; i <= f.n; i += 4) b.box(0.05, 1.1, 0.05, { x, y: -i * rise - 0.1, z: -i * tread });
        }
        if (roofed && b.lod < 2) {
          b.mat('corrugated', '#c9d2d4');
          bar(b, [0, 2.5, 0.2], [0, -d + 2.5, -l], width + 0.5, 0.06);
          b.mat('metal-painted', color);
          for (const z of [0, 1]) for (const k of [-1, 1]) b.box(0.08, 2.6, 0.08, { x: (k * width) / 2, y: -d * z - 0.1, z: -l * z + (z ? 0.1 : -0.1) });
        }
      });
    }
    if (rest) {
      const z = -half * tread - rest / 2, y = -half * rise;
      b.mat('concrete', '#b9b5ab').box(width, 0.3, rest, { y: y - 0.3, z }).collideBox(width, 0.3, rest, { y: y - 0.3, z });
      b.box(width * 0.5, h + y - 0.3, 0.5, { y: -h, z }).collideBox(width * 0.5, h + y - 0.3, 0.5, { y: -h, z });
      if (b.lod < 2) b.mat('metal-painted', color).mirrorX(() => b.box(0.05, 0.05, rest, { x: width / 2, y: y + 1, z }).collideBox(0.1, 1, rest, { x: width / 2, y, z }));
    }
  });
}

/** Glass lift tower from the ground up to a footbridge; the cabin is the movable part `name`. The upper door is at +Z, the lower at -Z. */
export function lift(b: ModelBuilderApi, opts: { h: number; name?: string }): void {
  const { h, name = 'lift.1' } = opts, w = 2, top = h + 2.9;
  b.mat('concrete', '#aeaaa0').box(w + 0.3, 0.12, w + 0.3);
  b.mat('metal-painted', '#5a6468');
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.14, top, 0.14, { x: (x * (w - 0.14)) / 2, z: (z * (w - 0.14)) / 2 });
  b.box(w + 0.2, 0.3, w + 0.2, { y: top });
  if (b.lod === 2) return;
  for (let y = 2.4; y < top - 0.5; y += 2.4) for (const k of [-1, 1]) b.box(0.08, 0.1, w - 0.2, { x: (k * (w - 0.1)) / 2, y }).box(w - 0.2, 0.1, 0.08, { y, z: (k * (w - 0.1)) / 2 });
  b.mat('glass', '#a5c4cf');
  for (const k of [-1, 1]) b.box(0.03, top - 0.1, w - 0.2, { x: (k * (w - 0.06)) / 2, y: 0.1, skip: 'tb' });
  b.box(w - 0.2, top - 2.5, 0.03, { y: 2.4, z: -(w - 0.06) / 2, skip: 'tb' }).box(w - 0.2, h - 0.2, 0.03, { y: 0.1, z: (w - 0.06) / 2, skip: 'tb' });
  for (const [z, y] of [[-w / 2, 0.12], [w / 2, h]] as const) {
    b.mat('steel').box(1, 2.1, 0.06, { y, z }).mat('black').box(0.03, 2.1, 0.07, { y, z });
    b.mat('led-green').box(0.18, 0.1, 0.05, { x: 0.75, y: y + 1.2, z: z + Math.sign(z) * 0.02 });
  }
  b.node(name, [0, 0.12, 0], () => {
    b.mat('steel').box(w - 0.4, 0.12, w - 0.4).box(w - 0.4, 0.1, w - 0.4, { y: 2.3 }).box(w - 0.4, 2.2, 0.05, { y: 0.1, z: 0.6 });
    b.mat('led-white').box(1, 0.03, 1, { y: 2.27 });
  });
  b.anchor(`${name}.bottom`, [0, 0.12, -w / 2 - 0.8]).anchor(`${name}.top`, [0, h, w / 2 + 0.8], Math.PI);
  b.collideBox(w, top, w);
  b.light([0, h + 2, 0], { color: '#e8f1ff', intensity: 40, range: 8 });
}
