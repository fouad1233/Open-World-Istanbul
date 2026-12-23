import type { ModelBuilderApi, Vec3 } from '@contracts';
import { hash2 } from '../../core/math/rng.ts';
import { crestPlants, ivy, jointPlants } from './greenery.ts';
import { collideWall, drawWall, type WallOpening, type WallSpec } from './masonry.ts';
import { crestLoss, tornStretches, type Decay } from './noise.ts';
import { PlanLine } from './plan-line.ts';
import { masonry, type Masonry, type MasonryKind } from './styles.ts';

/** Teeth of a wall. */
export interface BattlementOptions {
  /** Merlon to merlon. Default 2.3 m. */
  pitch?: number;
  w?: number;
  /** Height of a merlon above the parapet. Default 1.2 m. */
  h?: number;
  /** Height of the parapet between them. Default 0.8 m. */
  parapet?: number;
  thickness?: number;
  cap?: 'flat' | 'pitched';
}

/** A free-standing wall between two places. */
export interface CurtainWallOptions extends Decay {
  /** Foot of the outer face on the ground; the outside is on the right of the way. */
  path: readonly Vec3[];
  closed?: boolean;
  /** Height of the wall walk above the ground. Default 11 m. */
  h?: number;
  /** Absolute height of a level crest instead of one that follows the ground. */
  level?: number;
  thickness?: number;
  style?: MasonryKind;
  /** `false` leaves the crest bare. */
  battlements?: BattlementOptions | false;
  openings?: readonly WallOpening[];
  /** Fallen facing, 0..1. Default follows `decay`. */
  worn?: number;
  batter?: number;
  /** 0..1 covered with ivy. */
  ivy?: number;
  /** Plants in joints and on the crest. Default: more with more decay. */
  plants?: number;
  /** Steps on the wall walk where it climbs. Default true. */
  stairs?: boolean;
  collide?: boolean;
}

/**
 * Curtain wall along a path over uneven ground: battlements, steps on the wall walk where it climbs, crumbled crest, breaches, ivy.
 * Returns the height of the crest at a distance along the path, for things that stand on it.
 */
export function curtainWall(b: ModelBuilderApi, o: CurtainWallOptions): (s: number) => number {
  const line = new PlanLine(o.path, o.closed), h = o.h ?? 11, style = masonry(o.style ?? 'theodosian'), thickness = o.thickness ?? Math.max(1.4, h * 0.38), decay = o.decay ?? 0, worn = o.worn ?? decay * 0.8 + 0.04, batter = o.batter ?? 0;
  const walk = (s: number): number => {
    if (o.level !== undefined) return o.level;
    let sum = 0;
    for (const d of [-6, -3, 0, 3, 6]) sum += line.at(Math.min(line.length, Math.max(0, s + d))).y;
    return sum / 5 + h;
  };
  const loss = (s: number): number => crestLoss(s, walk(s) - line.at(s).y, o), top = (s: number): number => walk(s) - loss(s);
  const datum = Math.min(...o.path.map((p) => p[1]));
  const spec: WallSpec = { line, top, style, thickness, batter, datum, openings: o.openings, worn, seed: o.seed, fine: tornStretches(o.breaches) };
  b.at(0, 0, 0, () => {
    drawWall(b, spec);
    if (o.collide !== false) collideWall(b, spec);
    if (o.battlements !== false) battlements(b, { ...o.battlements, line, style, y: walk, present: (s) => loss(s) < 0.35 && hash2(Math.round(s * 7), 9, o.seed) > decay * 0.9, out: (s) => -batter * (walk(s) - datum) });
    if (o.stairs !== false && o.level === undefined) wallWalkSteps(b, line, walk, loss, thickness, style);
    const green = o.plants ?? decay;
    if (green > 0) {
      jointPlants(b, { path: o.path, closed: o.closed, h: (s) => top(s) - line.at(s).y, perMetre: green * 0.6, batter });
      crestPlants(b, { path: o.path, closed: o.closed, y: top, out: -thickness / 2, spread: thickness * 0.7, step: 1.1 / green, bushes: 0.2 });
    }
    if (o.ivy) ivy(b, { path: o.path, closed: o.closed, h: (s) => top(s) - line.at(s).y, amount: o.ivy, batter, seed: o.seed });
  });
  return top;
}

/** Parapet and merlons on the outer edge of a wall; every tooth stands level, so a climbing wall gets steps. */
export function battlements(b: ModelBuilderApi, o: BattlementOptions & { line: PlanLine; style: Masonry; y: (s: number) => number; present?: (s: number) => boolean; out?: (s: number) => number }): void {
  const { line, style } = o, h = o.h ?? 1.2, parapet = o.parapet ?? 0.8, t = o.thickness ?? 0.6, stone = style.courses[0]!, band = style.courses.find((c) => c.mat.startsWith('brick'));
  const kinds: Array<Array<{ x: number; y: number; z: number; ry: number }>> = [[], [], []];
  let pitch = o.pitch ?? 2.3;
  for (let i = 0; i + 1 < line.corners.length; i++) {
    const [a, e] = [line.corners[i]!, line.corners[i + 1]!];
    const spots = line.spread(o.pitch ?? 2.3, a, e);
    pitch = (e - a) / spots.length;
    // Sides of a different length get their own unit only when they are long enough to matter.
    for (const s of spots) if (o.present?.(s) ?? true) kinds[Math.floor(hash2(Math.round(s * 13), 4, 77) * 3)]!.push(line.frame(s, o.y(s), (o.out?.(s) ?? 0) + 0.02));
  }
  const w = Math.min(o.w ?? pitch * 0.56, pitch * 0.8);
  kinds.forEach((places, k) => {
    if (!places.length) return;
    const draw = (c: ModelBuilderApi): void => {
      const tint = stone.tints[k % stone.tints.length]!, top = parapet + h * (1 - k * 0.04), skip = c.lod === 2 ? 'btlr' : 'b';
      c.mat(stone.mat, tint).uvScale(stone.uv ?? 1).box(pitch + 0.03, parapet + 0.5, t, { y: -0.5, z: t / 2, skip });
      c.box(w, top - parapet, t * 0.98, { y: parapet, z: t / 2, skip, taper: c.detail ? [0.96, 0.94] : undefined });
      if (c.lod === 2) return;
      if (o.cap === 'pitched') c.at({ y: top - 0.02, z: t / 2 }, () => void c.roof('gable', w * 0.96, t * 0.94, 0.3));
      else if (c.detail) c.mat(stone.mat, stone.tints[(k + 1) % stone.tints.length]).box(w * 1.02, 0.14, t * 1.04, { y: top - 0.02, z: t / 2, skip: 'b', taper: 0.93 });
      if (band && c.detail) c.mat(band.mat, band.tints[k % band.tints.length]).uvScale(1).box(w * 1.005, 0.22, t * 1.02, { y: parapet + h * 0.35, z: t / 2, skip: 'tb' });
    };
    if (places.length >= 6) b.instances(places, draw);
    else for (const p of places) b.at(p, draw);
  });
}

/** Steps in the wall walk wherever it climbs more than a ramp would allow, with a smooth ramp for the feet. */
function wallWalkSteps(b: ModelBuilderApi, line: PlanLine, walk: (s: number) => number, loss: (s: number) => number, thickness: number, style: Masonry): void {
  const width = thickness - 0.9;
  if (width < 0.8) return;
  for (let i = 0; i + 1 < line.corners.length; i++) {
    const [a, e] = [line.corners[i]!, line.corners[i + 1]!], n = Math.max(1, Math.round((e - a) / 6));
    for (let k = 0; k < n; k++) {
      const [s0, s1] = [a + ((e - a) * k) / n, a + ((e - a) * (k + 1)) / n], [y0, y1] = [walk(s0), walk(s1)], rise = y1 - y0, l = s1 - s0, mid = (s0 + s1) / 2;
      if (Math.abs(rise) / l < 0.12 || loss(mid) > 0.5) continue;
      const p = line.frame(mid, (y0 + y1) / 2, -0.7 - width / 2);
      // Seen from outside `s` runs to the right, that is towards -X of the frame.
      b.at(p, () => void b.at({ rz: -Math.atan2(rise, l), y: 0.05 }, () => void b.collideBox(Math.hypot(l, rise), 0.3, width, { y: -0.25 })));
      if (!b.detail) continue;
      const steps = Math.max(1, Math.round(Math.abs(rise) / 0.28));
      b.mat(style.courses[0]!.mat, style.courses[0]!.tints[2]);
      for (let j = 0; j < steps; j++) {
        const s = s0 + ((j + 0.5) * l) / steps, top = Math.max(walk(s0 + (j * l) / steps), walk(s0 + ((j + 1) * l) / steps));
        b.at(line.frame(s, top - 0.4, -0.7 - width / 2), () => void b.box(l / steps + 0.01, 0.42, width, { skip: 'bfk' }));
      }
    }
  }
}

/** Heap of fallen masonry: a mound of rubble with loose blocks on it; `r` along x. */
export function rubbleHeap(b: ModelBuilderApi, o: { r?: number; h?: number; depth?: number; style?: MasonryKind; blocks?: number; plants?: boolean } = {}): void {
  const r = o.r ?? 4, h = o.h ?? r * 0.3, depth = o.depth ?? r * 0.7, style = masonry(o.style ?? 'theodosian'), n = b.lod === 0 ? 12 : b.lod === 1 ? 7 : 5, turn = b.random(0, 9);
  b.at({ ry: 0 }, () => {
    const pos: number[] = [0, h, 0], idx: number[] = [], uv: number[] = [0, 0], rings = b.lod === 2 ? [1] : [0.45, 0.78, 1];
    rings.forEach((f, j) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, wob = f * (0.8 + 0.4 * hash2(i, j, Math.floor(turn * 100))), y = f === 1 ? -0.15 : h * (1 - f) * (0.75 + 0.6 * hash2(i, j + 5, 3)), x = Math.cos(a) * r * wob, z = -Math.sin(a) * depth * wob;
        pos.push(x, y, z);
        uv.push(x, z);
        const p = 1 + j * n + i, q = 1 + j * n + ((i + 1) % n);
        if (j === 0) idx.push(0, p, q);
        else idx.push(p - n, p, q, p - n, q, q - n);
      }
    });
    b.mat('dirt', '#8f8167').uvScale(1).mesh(pos, idx, { uvs: uv, smooth: true });
    if (b.lod === 2) return;
    const count = Math.round((o.blocks ?? r * 6) * (b.lod === 0 ? 1 : 0.25));
    for (let i = 0; i < count; i++) {
      const a = b.random(0, Math.PI * 2), f = Math.sqrt(b.random(0, 1)) * 0.98, size = b.random(0.25, 0.75), brick = i % 5 === 0;
      const x = Math.cos(a) * f * r * 0.92, z = Math.sin(a) * f * depth * 0.92, y = h * (1 - f) * 0.9 - 0.05;
      b.mat(brick ? 'brick-old' : 'limestone', brick ? '#9a5a42' : style.blocks[i % style.blocks.length]).uvScale(0.8);
      b.at({ x, y, z, ry: b.random(0, 3), rx: b.random(-0.5, 0.5), rz: b.random(-0.4, 0.4) }, () => void b.box(size, size * b.random(0.45, 0.7), size * b.random(0.6, 0.9), { taper: [0.85, 0.9], skip: 'b' }));
    }
    if (o.plants !== false) crestPlants(b, { path: [[-r * 0.8, 0, 0], [r * 0.8, 0, 0]], y: (s) => h * 0.75 * (1 - Math.abs(s / (r * 0.8) - 1) ** 1.5), out: 0, spread: depth, step: 0.9, bushes: 0.25 });
  });
  b.at({ s: [1, 1, depth / r] }, () => void b.collideCylinder(r * 0.6, h * 0.6));
}
