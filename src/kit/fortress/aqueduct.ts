import type { ModelBuilderApi, Vec3 } from '@contracts';
import { crestPlants, ivy, jointPlants } from './greenery.ts';
import { collideWall, drawWall, type WallOpening, type WallSpec } from './masonry.ts';
import { crestLoss, tornStretches, type Decay } from './noise.ts';
import { PlanLine } from './plan-line.ts';
import { masonry } from './styles.ts';

/** Course and arches of an aqueduct. */
export interface ValensAqueductOptions extends Decay {
  /** Foot on the ground, front face to the right of the way. Or give `length` for a straight one along x. */
  path?: readonly Vec3[];
  length?: number;
  /** Absolute height of the level crest. Default 28 m above the lowest point. */
  crest?: number;
  thickness?: number;
  /** Pier to pier. Default 7.7 m. */
  bay?: number;
  /** One tier where the ground is high: arches lower than this are left out. Default 4 m. */
  least?: number;
  ivy?: number;
  /** Streets that pass under, [from, to] in metres along the way. An arch spans each; the other piers make room. */
  ways?: ReadonlyArray<readonly [number, number]>;
  /** Floodlights at the foot. Default true. */
  lights?: boolean;
}

interface Arch {
  s: number;
  w: number;
}

/** Arches along the wall: one over every way, and between them regular ones whose size gives way. */
function layout(length: number, bay: number, ways: ReadonlyArray<readonly [number, number]>): Arch[] {
  const w = bay * 0.54, pier = bay - w, fixed: [number, number][] = [];
  for (const [a, e] of [...ways].sort((p, q) => p[0] - q[0])) {
    const last = fixed.at(-1);
    if (last && a - last[1] < 1.5) last[1] = Math.max(last[1], e);
    else fixed.push([a, e]);
  }
  // A narrow way gets a whole arch.
  const spans = fixed.map(([a, e]): Arch => ({ s: (a + e) / 2, w: Math.max(e - a, ways.length ? w : 0) }));
  const out: Arch[] = [];
  let edge = -pier / 2;
  for (const next of [...spans, undefined]) {
    const free = (next ? next.s - next.w / 2 : length + pier / 2) - edge, k = Math.max(0, Math.round((free - pier) / bay)), scale = free / (k * w + (k + 1) * pier);
    for (let i = 0; i < k; i++) out.push({ s: edge + scale * (pier + i * bay + w / 2), w: w * scale });
    if (next) {
      out.push(next);
      edge = next.s + next.w / 2;
    }
  }
  return out;
}

/** The corners of a line, and two more on either side of where the lower tier begins and ends. */
const marks = (line: PlanLine, from: number, to: number): number[] =>
  [...line.corners, from - 0.02, from, to, to + 0.02].filter((s) => s >= 0 && s <= line.length).sort((p, q) => p - q);

/** The piece of a way between two places. */
const part = (line: PlanLine, from: number, to: number): Vec3[] =>
  [from, ...line.corners.filter((s) => s > from && s < to), to].map((s): Vec3 => {
    const q = line.at(s);
    return [q.x, q.y, q.z];
  });

/** Aqueduct of Valens (Bozdoğan Kemeri): two rows of arches, hewn blocks below, smaller stone and brick above, level crest over uneven ground. */
export function valensAqueduct(b: ModelBuilderApi, o: ValensAqueductOptions): void {
  const l = o.length ?? 77, path = o.path ?? [[l / 2, 0, 0], [-l / 2, 0, 0]], line = new PlanLine(path), low = Math.min(...path.map((p) => p[1])), crest = o.crest ?? low + 28, t = o.thickness ?? 5.6, { least = 4, decay = 0.2, seed = 41 } = o;
  const bay = line.length / Math.max(1, Math.round(line.length / (o.bay ?? 7.7))), split = crest - 11.6;
  const lower: WallOpening[] = [], upper: WallOpening[] = [], arches = layout(line.length, bay, o.ways ?? []);
  /** The ground at the lower of the two feet of an arch. */
  const foot = ({ s, w }: Arch): number => Math.min(line.at(s - w / 2).y, line.at(s).y, line.at(s + w / 2).y) - 0.5;
  // One tier where the ground is high: the lower one reaches from its first arch to its last and no further.
  const tall = arches.filter((q) => split - 2 - foot(q) > least), pier = bay * 0.46;
  const from = tall[0] === arches[0] ? 0 : tall[0]!.s - tall[0]!.w / 2 - pier, to = tall.at(-1) === arches.at(-1) ? line.length : tall.at(-1)!.s + tall.at(-1)!.w / 2 + pier;
  for (const q of arches) {
    const y = foot(q), on = q.s > from && q.s < to;
    if (on && split - 2 - y > least) lower.push({ s: q.s - from, y, w: q.w, h: split - 2 - y, kind: 'through', ring: 0.75 });
    const up = on ? Math.max(split + 1.4, y) : y;
    if (crest - 2.6 - up > least * 0.8) upper.push({ s: q.s, y: up, w: q.w + bay * 0.06, h: crest - 2.6 - up, kind: 'through', ring: 0.6 });
  }
  const low2 = new PlanLine(part(line, from, to)), back = new PlanLine(line.offset(-0.55));
  // The upper tier starts on the lower one, or on the ground where there is none or the ground is higher.
  const ground = new PlanLine(marks(back, from, to).map((s): Vec3 => {
    const q = back.at(s);
    return [q.x, s > from - 0.01 && s < to + 0.01 ? Math.max(split - 0.4, q.y - 0.8) : q.y - 0.5, q.z];
  }));
  const top = (s: number): number => crest - crestLoss(s, crest - split - 1, { ...o, decay, seed });
  b.at(0, 0, 0, () => {
    // Two walls on top of each other; the upper one is thinner and stands back.
    const tiers: WallSpec[] = [
      { line: low2, top: (s) => Math.min(split, top(s + from)), style: masonry('hewn'), thickness: t, openings: lower, worn: 0.15 + decay * 0.4, seed, datum: low, batter: 0.006, cell: 1.9, footing: 1.5 },
      { line: ground, top, style: masonry('theodosian'), thickness: t - 1.1, openings: upper, worn: 0.2 + decay * 0.5, seed: seed + 1, datum: split, footing: 0, cell: 1.7, fine: tornStretches(o.breaches) },
    ];
    for (const spec of tiers) {
      drawWall(b, spec);
      collideWall(b, spec);
    }
    if (b.lod < 2) {
      b.mat('limestone', '#a89d86').uvScale(0.7);
      for (const [y, line2, out] of [[split - 0.35, low2, 0], [crest - 1.2, ground, 0]] as const) for (const [side, base] of [[1, 0], [-1, -(y < split ? t : t - 1.1)]] as const) {
        // Cornice along both faces, only where the wall is whole.
        if (o.breaches?.length && y > split) continue;
        const p = line2.offset(base + out).map(([x, g, z]): Vec3 => [x, Math.max(y, g - 0.5), z]);
        b.sweep([[-0.1, 0], [0.12, 0.05], [0.3, 0.3], [0.3, 0.5], [-0.1, 0.55]], side > 0 ? p : [...p].reverse());
      }
    }
    crestPlants(b, { path, y: top, out: -t / 2, spread: t * 0.6, step: 1.8, bushes: 0.22 });
    jointPlants(b, { path: part(line, from, to), h: (s) => split - low2.at(s).y, perMetre: 0.15 });
    if (o.ivy) ivy(b, { path: part(line, from, to), h: (s) => split - low2.at(s).y, amount: o.ivy, seed });
    if (o.lights !== false) for (let i = 0, n = Math.round(line.length / bay); i <= n; i += 2) {
      const [x, y, z] = line.point(Math.min(line.length, i * bay), line.at(Math.min(line.length, i * bay)).y + 0.4, 2.2);
      b.light([x, y, z], { color: '#ffc987', intensity: 380, range: 30, when: 'night' });
    }
  });
}
