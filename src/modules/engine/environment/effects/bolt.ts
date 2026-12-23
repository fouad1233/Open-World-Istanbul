import type { Rng } from '@contracts';

export interface BoltPoint {
  x: number;
  y: number;
  z: number;
  /** 1 = main channel, less for branches. */
  strength: number;
}

/** Lines of a lightning bolt from the cloud to the ground: a jagged main channel and branches that die out in the air. */
export function lightningBolt(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, rng: Rng, branches = 5): BoltPoint[][] {
  const main = jagged(from, to, 6, 0.16, 1, rng), lines = [main];
  const length = from.y - to.y;
  for (let i = 0; i < branches; i++) {
    const start = main[Math.floor(main.length * (0.12 + 0.6 * rng.next()))]!;
    const reach = length * (0.12 + 0.22 * rng.next()), a = rng.next() * Math.PI * 2;
    const end = { x: start.x + Math.cos(a) * reach * 0.8, y: Math.max(to.y + 20, start.y - reach), z: start.z + Math.sin(a) * reach * 0.8 };
    const line = jagged(start, end, 4, 0.2, 0.42, rng);
    line.forEach((p, k) => (p.strength *= 1 - 0.85 * (k / (line.length - 1))));
    lines.push(line);
  }
  return lines;
}

/** Midpoint displacement: `depth` 6 gives 65 points. */
function jagged(from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, depth: number, roughness: number, strength: number, rng: Rng): BoltPoint[] {
  let points: BoltPoint[] = [{ ...from, strength }, { ...to, strength }];
  let sway = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) * roughness;
  for (let d = 0; d < depth; d++, sway *= 0.54) {
    const next: BoltPoint[] = [points[0]!];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!, b = points[i]!;
      next.push({ x: (a.x + b.x) / 2 + (rng.next() - 0.5) * sway, y: (a.y + b.y) / 2 + (rng.next() - 0.5) * sway * 0.4, z: (a.z + b.z) / 2 + (rng.next() - 0.5) * sway, strength }, b);
    }
    points = next;
  }
  return points;
}
