/** The coarse level of a crown, made from the fine one: few large sprays stand where many small ones stood, so the tree keeps its outline, its holes and its light. */
import type { Vec3 } from '@contracts';
import { add, cross, unit, type Spray } from './growth.ts';

const ROUNDS = 6;
/** Measured in the game's own light (`vegetation/dev`): with these two a crown covers as much and is as bright as before. Large cards hide each other less than small ones. */
const GROW = 0.93, DIM = 0.965;
const middle = (t: Spray): Vec3 => add(t.at, t.to, t.length / 2);
const apart = (a: Vec3, b: Vec3): number => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const nearest = (list: readonly Vec3[], p: Vec3): number => {
  let best = 0, least = Infinity;
  for (let i = 0; i < list.length; i++) {
    const d = apart(list[i]!, p);
    if (d < least) [best, least] = [i, d];
  }
  return best;
};

/** Neighbours together, about the same number in every group. The twigs come cloud by cloud, so every nth of them is a good start. */
function groups(twigs: readonly Spray[], count: number): Spray[][] {
  const points = twigs.map(middle);
  let at = Array.from({ length: count }, (_, i) => points[Math.floor(((i + 0.5) * points.length) / count)]!), out: Spray[][] = [];
  for (let round = 0; round < ROUNDS; round++) {
    const sums = at.map((): [number, number, number, number] => [0, 0, 0, 0]), found: Spray[][] = at.map(() => []);
    points.forEach((p, i) => {
      const k = nearest(at, p), s = sums[k]!;
      s[0] += p[0];
      s[1] += p[1];
      s[2] += p[2];
      s[3]++;
      found[k]!.push(twigs[i]!);
    });
    at = at.map((old, k) => (sums[k]![3] ? [sums[k]![0] / sums[k]![3], sums[k]![1] / sums[k]![3], sums[k]![2] / sums[k]![3]] : old));
    out = found;
  }
  return out.filter((g) => g.length);
}

const light = (color: string): Vec3 => [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255) ** 2.2) as unknown as Vec3;
const hex = (c: Vec3): string => `#${c.map((v) => Math.round(255 * Math.min(1, v) ** (1 / 2.2)).toString(16).padStart(2, '0')).join('')}`;

/** The twig whose spray, made large, stays best inside the group: long where the group is long. */
function leader(twigs: readonly Spray[], at: Vec3): Spray {
  const points = twigs.flatMap((t) => [add(t.at, at, -1), add(add(t.at, t.to, t.length), at, -1)]), spread = (v: Vec3): number => points.reduce((sum, p) => sum + (p[0] * v[0] + p[1] * v[1] + p[2] * v[2]) ** 2, 1e-6);
  let best = twigs[0]!, least = Infinity;
  for (const t of twigs) {
    const out = t.length ** 2 / spread(t.to) + t.width ** 2 / spread(unit(cross(t.to, t.face)));
    if (out < least) [best, least] = [t, out];
  }
  return best;
}

/** One spray for a group: as much leaf as all of them, with their average light and colour. */
function bough(twigs: readonly Spray[], top: number, grow: number): Spray {
  let at: Vec3 = [0, 0, 0], normal: Vec3 = [0, 0, 0], color: Vec3 = [0, 0, 0], area = 0, ao = 0;
  for (const t of twigs) {
    const a = t.length * t.width;
    area += a;
    ao += t.ao * a;
    at = add(at, middle(t), a);
    normal = add(normal, unit(t.normal), a);
    color = add(color, light(t.tint), a);
  }
  at = [at[0] / area, at[1] / area, at[2] / area];
  const lead = leader(twigs, at), size = Math.sqrt(area / (lead.length * lead.width)) * grow, length = lead.length * size, foot = add(at, lead.to, -length / 2);
  // A large spray must not make the plant taller.
  return {
    ...lead, at: [foot[0], foot[1] - Math.max(0, Math.max(foot[1], foot[1] + lead.to[1] * length) - top), foot[2]], length, width: lead.width * size, normal, ao: ao / area,
    tint: hex([(color[0] * DIM) / area, (color[1] * DIM) / area, (color[2] * DIM) / area]), twigs: lead.twigs === 4 ? 9 : 4,
  };
}

/** About `count` large sprays for a crown up to `top` metres. `grow`: their size compared with their twigs together. A flower never becomes part of a leaf. */
export function boughs(twigs: readonly Spray[], count: number, top: number, grow = GROW): Spray[] {
  const kinds = new Map<string, Spray[]>();
  for (const t of twigs) kinds.set(t.mat, [...(kinds.get(t.mat) ?? []), t]);
  return [...kinds.values()].flatMap((kind) => groups(kind, Math.max(1, Math.floor((kind.length / twigs.length) * count))).map((g) => bough(g, top, grow)));
}
