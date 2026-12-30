/** Crowns of leaf trees and bushes: boughs that carry round clouds of leaves. */
import type { ModelBuilderApi, Rng, Vec3 } from '@contracts';
import { SeededRng } from '@core';
import { boughs } from './boughs.ts';
import { add, anyDirection, arc, limb, shade, spray, unit, type Spray } from './growth.ts';

export interface CrownSpec {
  seed: number;
  /** Lowest and highest leaves, largest radius. */
  bottom: number;
  top: number;
  radius: number;
  /** Radius at height 0..1 of the crown, as part of `radius`. */
  profile: (t: number) => number;
  /** Number of leaf clouds and their radius as part of `radius`. */
  clouds: number;
  cloud: number;
  /** How much smaller the upper clouds are, 0..1: pointed trees. */
  taper?: number;
  /** Height of a cloud as part of its width. Default 0.8. */
  squash?: number;
  leaves: { mat: string; tints: readonly string[] };
  /** A few sprays of something else: flowers, dry leaves. */
  accent?: { mat: string; tints: readonly string[]; share: number };
  /** Sprays at LOD 0 and their length in metres. */
  sprays: number;
  spray: number;
  /** Size of the sprays of the coarse level compared with the twigs they stand for, see `boughs.ts`. */
  grow?: number;
  /** 0..1: twigs hang down. */
  droop?: number;
  /** Crown centre away from the trunk. */
  lean?: readonly [number, number];
  /** `bole`: several stems rise from one thick foot of this height, as on trees that were cut back when they were young. */
  wood?: { mat: string; tint?: string; r: number; fork: number; boughs: number; lumps?: number; stems?: number; bole?: number };
}

interface Cloud { at: Vec3; r: number }

const LEAN = [0, 0] as const;
/** Sprays of the farthest level, and quads of the one before it with its wood. */
const FEW = 6, COARSE = 200;

function clouds(s: CrownSpec, rng: Rng): Cloud[] {
  const out: Cloud[] = [], [lx, lz] = s.lean ?? LEAN, h = s.top - s.bottom, r0 = s.radius * s.cloud, squash = s.squash ?? 0.8;
  let turn = rng.range(0, 6.28);
  for (let i = 0; i < s.clouds; i++) {
    const t = (i + 0.5) / s.clouds, r = r0 * rng.range(0.82, 1.18) * (1 - (s.taper ?? 0) * t), ring = Math.max(0, s.radius * s.profile(t) - r * 0.9) * rng.range(0.8, 1.08);
    turn += 2.399 + rng.range(-0.3, 0.3);
    // The rim lies lower than the middle: a dome, not a table.
    const y = Math.min(s.top - r * squash - (ring / s.radius) ** 2 * h * (s.taper ? 0 : 0.2), Math.max(s.bottom + r * squash * 0.8, s.bottom + h * t));
    out.push({ at: [Math.cos(turn) * ring + lx * t, y, Math.sin(turn) * ring + lz * t], r });
  }
  // The middle, so no light shines through the heart of the crown.
  out.push({ at: [lx * 0.5, s.bottom + h * 0.52, lz * 0.5], r: Math.min(s.radius * 0.62, h * 0.4) });
  return out;
}

/** Leaves on the outside of all clouds together, one spray after the other. */
function foliage(s: CrownSpec, set: readonly Cloud[], count: number, length: number, rng: Rng, draw: (twig: Spray) => void): void {
  const h = s.top - s.bottom, middle: Vec3 = [(s.lean?.[0] ?? 0) * 0.5, s.bottom + h * 0.42, (s.lean?.[1] ?? 0) * 0.5], squash = s.squash ?? 0.8;
  const weights = set.map((c) => c.r * c.r), total = weights.reduce((a, w) => a + w, 0);
  const accents = s.accent ? Math.round(count * s.accent.share) : 0;
  let made = 0, share = 0;
  set.forEach((c, ci) => {
    share += weights[ci]!;
    const until = Math.round((share / total) * count);
    for (; made < until; made++) {
      let d = anyDirection(rng), p = c.at;
      for (let tries = 0; tries < 7; tries++) {
        const k = c.r * rng.range(0.72, 1.02);
        p = [c.at[0] + d[0] * k, c.at[1] + d[1] * k * squash, c.at[2] + d[2] * k];
        const hidden = d[1] < -0.8 || set.some((o) => o !== c && Math.hypot(p[0] - o.at[0], (p[1] - o.at[1]) / squash, p[2] - o.at[2]) < o.r * 0.7);
        if (!hidden) break;
        d = anyDirection(rng);
      }
      const accent = made % Math.max(1, Math.round(count / Math.max(1, accents))) === 0 && accents > 0, leaves = accent ? s.accent! : s.leaves;
      const out = unit([(p[0] - middle[0]) / s.radius, ((p[1] - middle[1]) / h) * 1.7, (p[2] - middle[2]) / s.radius]);
      const depth = Math.min(1, Math.hypot((p[0] - middle[0]) / s.radius, ((p[1] - middle[1]) / h) * 1.8, (p[2] - middle[2]) / s.radius));
      const wild = anyDirection(rng), to = unit([d[0] * 0.75 + wild[0] * 0.75, d[1] * 0.55 + wild[1] * 0.5 - (s.droop ?? 0.25), d[2] * 0.75 + wild[2] * 0.75]);
      const l = length * rng.range(0.75, 1.25) * (accent && count > FEW ? 0.72 : 1), low = add(p, to, -l * 0.5);
      // Large sprays of the coarse levels must not make the plant taller.
      const foot: Vec3 = [low[0], low[1] - Math.max(0, Math.max(low[1], low[1] + to[1] * l) - s.top), low[2]];
      draw({
        mat: leaves.mat, twigs: count <= FEW || length > 1.2 ? 4 : 1, at: foot, to, face: unit(add(d, anyDirection(rng), 0.55)), length: l, width: l * rng.range(0.72, 0.95),
        normal: [d[0] * 0.5 + out[0] * 0.7, d[1] * 0.5 + out[1] * 0.7 + 0.2, d[2] * 0.5 + out[2] * 0.7],
        // Low, inner and downward leaves stand in the shade of the rest; this is what gives a crown its volume.
        ao: Math.min(1, (0.34 + 0.66 * depth ** 1.4) * (0.8 + 0.2 * d[1]) * (0.82 + 0.25 * Math.max(0, (p[1] - s.bottom) / h))),
        tint: shade(rng.pick(leaves.tints), rng.range(0.92, 1.08)),
      });
    }
  });
}

/** Where a rising line reaches a height. */
function pointAt(line: readonly Vec3[], y: number): Vec3 {
  const i = Math.max(1, line.findIndex((p) => p[1] >= y)), [a, c] = [line[i - 1]!, line[i]!], t = Math.min(1, Math.max(0, (y - a[1]) / (c[1] - a[1] || 1)));
  return [a[0] + (c[0] - a[0]) * t, y, a[2] + (c[2] - a[2]) * t];
}

/** Trunk and boughs. The coarse level has all of them in the same places, with fewer sides. Returns the number of its quads. */
function wood(b: ModelBuilderApi, s: CrownSpec, set: readonly Cloud[], rng: Rng): number {
  let quads = 0;
  const w = s.wood!, h = s.top - s.bottom, lod = b.lod, [lx, lz] = s.lean ?? LEAN;
  b.mat(w.mat, w.tint);
  const lines: Vec3[][] = [], stems = w.stems ?? 1, sides = lod === 0 ? 9 : lod === 1 ? 6 : 3, top = s.bottom + h * 0.62;
  const bole = lod < 2 ? (w.bole ?? 0) : 0;
  if (bole) {
    limb(b, [[0, -0.5, 0], [0, 0.15, 0], [0, bole * 0.6, 0], [0, bole, 0]], w.r * 1.75, w.r * 1.9, sides, { flare: 0.25, lumps: lod === 0 ? 0.12 : 0 });
    quads += sides * 3;
  }
  for (let i = 0; i < (lod === 2 ? 1 : stems); i++) {
    const a = (i / stems) * 6.28 + 0.6, k = stems > 1 ? s.radius * 0.4 : 0, foot: Vec3 = stems > 1 ? [Math.cos(a) * w.r * 1.1, bole ? bole - 0.25 : -0.5, Math.sin(a) * w.r * 1.1] : [0, -0.5, 0];
    const end: Vec3 = [Math.cos(a) * k + lx * 0.5, top, Math.sin(a) * k + lz * 0.5];
    const steps = stems > 1 ? 3 : 6, full = lod < 2 ? arc(foot, end, steps, 0, w.r * 0.35, rng) : [foot, end], line = lod === 1 && steps > 3 ? full.filter((_, k) => k % 2 === 0) : full;
    // The first ring under the ground, the second at its level: slopes never show the end of the trunk.
    if (lod < 2 && !bole) line.splice(1, 0, [foot[0], 0.15, foot[2]]);
    lines.push(line);
    const round = stems > 1 ? Math.max(3, sides - 3) : sides;
    quads += round * (line.length - 1);
    limb(b, line, w.r, w.r * (bole ? 0.12 : 0.22), round, { flare: lod < 2 && !bole ? 0.45 : 0, lumps: lod === 0 ? (w.lumps ?? 0.05) : 0 });
  }
  const n = lod < 2 ? w.boughs : 0;
  for (let i = 0; i < n; i++) {
    const c = set[Math.floor((i / n) * (set.length - 1) * 0.8)]!, t = i / Math.max(1, w.boughs - 1), y = w.fork + (top - w.fork) * t * 0.7, from: Vec3 = stems > 1 ? pointAt(lines[i % lines.length]!, y) : [lx * 0.2 * t, y, lz * 0.2 * t];
    const r = w.r * (0.5 - 0.22 * t), end = add(c.at, [0, -c.r * 0.15, 0]);
    quads += lod === 0 ? 15 : 3;
    limb(b, arc(from, end, lod === 0 ? 3 : 1, Math.hypot(end[0], end[2]) * 0.1, lod === 0 ? r * 0.7 : 0, rng), r, r * 0.25, lod === 0 ? 5 : 3, { ao: 0.6 });
  }
  return quads;
}

/** Draws the crown at the level of detail of the builder. LOD 1 stands for the twigs of LOD 0 group by group (`boughs.ts`), LOD 2 is only a hint of a tree. */
export function crown(b: ModelBuilderApi, s: CrownSpec): void {
  const set = clouds(s, new SeededRng(s.seed)), lod = b.lod, wooden = s.wood ? wood(b, s, set, new SeededRng(s.seed + 7)) : 0, rng = new SeededRng(s.seed + (lod === 2 ? 15 : 13));
  const paint = (t: Spray): void => spray(b, rng, t);
  if (lod === 2) foliage(s, set.slice(-1).map((c) => ({ ...c, r: c.r * 0.9 })), FEW, Math.min(s.radius, (s.top - s.bottom) / 2) * 1.35, rng, paint);
  else if (lod === 0) foliage(s, set, s.sprays, s.spray, rng, paint);
  else {
    const twigs: Spray[] = [];
    foliage(s, set, s.sprays, s.spray, rng, (t) => {
      twigs.push(t);
      // The two dice that drawing it would throw: only with them both levels know the same tree.
      rng.next();
      rng.next();
    });
    boughs(twigs, Math.min(COARSE - wooden, Math.round(s.sprays * 0.15)), s.top, s.grow).forEach(paint);
  }
  b.ao(1);
}

/** Outlines for `profile`. */
export const dome = (t: number): number => (t < 0.4 ? 0.78 + 0.55 * t : 1 - 1.05 * (t - 0.4) ** 1.9);
export const egg = (t: number): number => Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84) ** 0.8) ** 0.7;
export const ball = (t: number): number => Math.sqrt(Math.max(0.08, 1 - (2 * t - 1) ** 2));
export const vase = (t: number): number => 0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.62));
