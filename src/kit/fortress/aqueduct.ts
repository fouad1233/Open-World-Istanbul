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
  /** Floodlights at the foot. Default true. */
  lights?: boolean;
}

/** Aqueduct of Valens (Bozdoğan Kemeri): two rows of arches, hewn blocks below, smaller stone and brick above, level crest over uneven ground. */
export function valensAqueduct(b: ModelBuilderApi, o: ValensAqueductOptions): void {
  const l = o.length ?? 77, path = o.path ?? [[l / 2, 0, 0], [-l / 2, 0, 0]], line = new PlanLine(path), low = Math.min(...path.map((p) => p[1])), crest = o.crest ?? low + 28, t = o.thickness ?? 5.6, { least = 4, decay = 0.2, seed = 41 } = o;
  const bay = line.length / Math.max(1, Math.round(line.length / (o.bay ?? 7.7))), n = Math.round(line.length / bay), split = crest - 11.6, w = bay * 0.54, upperW = bay * 0.6;
  const lower: WallOpening[] = [], upper: WallOpening[] = [];
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) * bay, y = line.at(s).y - 0.5;
    if (split - 2 - y > least) lower.push({ s, y, w, h: split - 2 - y, kind: 'through', ring: 0.75 });
    const foot = Math.max(split + 1.4, y);
    if (crest - 2.6 - foot > least * 0.8) upper.push({ s, y: foot, w: upperW, h: crest - 2.6 - foot, kind: 'through', ring: 0.6 });
  }
  const top = (s: number): number => crest - crestLoss(s, crest - split - 1, { ...o, decay, seed });
  b.at(0, 0, 0, () => {
    // Two walls on top of each other; the upper one is thinner and stands back.
    const tiers: WallSpec[] = [
      { line, top: (s) => Math.min(split, top(s)), style: masonry('hewn'), thickness: t, openings: lower, worn: 0.15 + decay * 0.4, seed, datum: low, batter: 0.006, cell: 1.9, footing: 1.5 },
      { line: new PlanLine(line.offset(-0.55)), top, style: masonry('theodosian'), thickness: t - 1.1, openings: upper, worn: 0.2 + decay * 0.5, seed: seed + 1, datum: split, footing: 0, cell: 1.7, fine: tornStretches(o.breaches) },
    ];
    // The upper tier starts on the lower one, or on the ground where that is higher.
    const ground = new PlanLine(tiers[1]!.line.offset(0).map(([x, y, z]): Vec3 => [x, Math.max(split - 0.4, y - 0.8), z]));
    tiers[1] = { ...tiers[1]!, line: ground };
    for (const spec of tiers) {
      drawWall(b, spec);
      collideWall(b, spec);
    }
    if (b.lod < 2) {
      b.mat('limestone', '#a89d86').uvScale(0.7);
      for (const [y, line2, out] of [[split - 0.35, line, 0], [crest - 1.2, ground, 0]] as const) for (const [side, base] of [[1, 0], [-1, -(y < split ? t : t - 1.1)]] as const) {
        // Cornice along both faces, only where the wall is whole.
        if (o.breaches?.length && y > split) continue;
        const p = line2.offset(base + out).map(([x, g, z]): Vec3 => [x, Math.max(y, g - 0.5), z]);
        b.sweep([[-0.1, 0], [0.12, 0.05], [0.3, 0.3], [0.3, 0.5], [-0.1, 0.55]], side > 0 ? p : [...p].reverse());
      }
    }
    crestPlants(b, { path, y: top, out: -t / 2, spread: t * 0.6, step: 1.8, bushes: 0.22 });
    jointPlants(b, { path, h: (s) => split - line.at(s).y, perMetre: 0.15 });
    if (o.ivy) ivy(b, { path, h: (s) => split - line.at(s).y, amount: o.ivy, seed });
    if (o.lights !== false) for (let i = 0; i <= n; i += 2) {
      const [x, y, z] = line.point(Math.min(line.length, i * bay), line.at(Math.min(line.length, i * bay)).y + 0.4, 2.2);
      b.light([x, y, z], { color: '#ffc987', intensity: 380, range: 30, when: 'night' });
    }
  });
}
