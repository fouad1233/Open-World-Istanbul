import type { Vec3 } from '@contracts';
import { lerp, smoothstep } from '../../core/math/index.ts';
import { clamp01 } from './layout.ts';

/** The few lines a hull is drawn from. Metres; y = 0 is the waterline, -Z the bow. */
export interface HullLines {
  length: number;
  beam: number;
  /** Keel below the water. */
  draft: number;
  /** Top edge of the planking above the water, amidships. */
  freeboard: number;
  /** How much higher that edge is at the bow and at the stern. */
  bowRise?: number;
  sternRise?: number;
  /** Share of the length over which the edge rises. */
  sheerBow?: number;
  sheerStern?: number;
  /** Share of the length in which the hull widens to full beam, and roundness seen from above: 1 = sharp, 0.5 = round. */
  entry?: number;
  bowShape?: number;
  /** Metres from the tip to the point where the stem meets the keel. */
  rake?: number;
  /** Stem curve: 1 = straight, below 1 = steep at the tip and round at the foot. */
  stem?: number;
  stern?: 'transom' | 'canoe' | 'cruiser';
  /** The same for the after body. */
  run?: number;
  sternShape?: number;
  sternRake?: number;
  /** Width of the transom as a share of the beam. */
  transom?: number;
  /** Bottom edge of the transom above (+) or below (-) the water. */
  transomFoot?: number;
  /** Midship section: 1 = V, 2 = round, 5 = box. */
  fullness?: number;
  /** 0 = straight bow sections, 1 = strongly hollow and flared. */
  flare?: number;
  /** Hard edge of planing boats: height as share of the hull depth amidships and at the bow, width as share of the beam. */
  chine?: { height: number; width: number; bow?: number };
}

/** Hull as functions of z, made by {@link hullForm}; every other part of the boat asks it for widths and heights. */
export interface HullForm {
  readonly lines: HullLines;
  readonly bow: number;
  readonly stern: number;
  sheer(z: number): number;
  keel(z: number): number;
  /** Height of the hard chine; null for round bilges. */
  chine(z: number): number | null;
  /** Half width at a height; 0 below the keel. */
  half(z: number, y: number): number;
  /** Positions along z, dense where the shape turns. */
  stations(count: number, from?: number, to?: number): number[];
  /** Right-hand edge from bow to stern, for rails, strakes and walls. `y` defaults to the sheer. */
  edge(opts?: { y?: number | ((z: number) => number); inset?: number; from?: number; to?: number; count?: number }): Vec3[];
}

/** Turns the lines of a hull into the functions all deck parts are placed with. */
export function hullForm(lines: HullLines): HullForm {
  const l = {
    bowRise: 0, sternRise: 0, sheerBow: 0.5, sheerStern: 0.45, entry: 0.4, bowShape: 1, rake: lines.length * 0.08, stem: 0.6, stern: 'transom' as const,
    run: 0.35, sternShape: 1, sternRake: lines.length * 0.05, transom: 0.8, transomFoot: -lines.draft * 0.3, fullness: 3, flare: 0.3, ...lines,
  };
  const { length: L, beam: B } = l;
  const [bow, stern] = [-L / 2, L / 2];
  const pointed = l.stern !== 'transom';

  const sheer = (z: number): number => {
    const a = clamp01(1 - (z - bow) / (L * l.sheerBow)), c = clamp01(1 - (stern - z) / (L * l.sheerStern));
    return l.freeboard + l.bowRise * a * a + l.sternRise * c * c;
  };
  const keel = (z: number): number => {
    const d = z - bow, e = stern - z;
    let y = -l.draft;
    if (d < l.rake) y = Math.max(y, lerp(sheer(bow), -l.draft, clamp01(d / l.rake) ** l.stem));
    if (l.stern === 'canoe') {
      if (e < l.sternRake) y = Math.max(y, lerp(sheer(stern), -l.draft, clamp01(e / l.sternRake) ** l.stem));
    } else {
      // The counter hangs over the screw: from its lip down to the keel at the end of the run.
      const lip = l.stern === 'cruiser' ? l.sternRake : 0;
      if (lip && e < lip) y = Math.max(y, lerp(sheer(stern), l.transomFoot, clamp01(e / lip) ** 0.5));
      else if (e < L * l.run) y = Math.max(y, lerp(l.transomFoot, -l.draft, smoothstep(0, 1, (e - lip) / (L * l.run - lip))));
    }
    return y;
  };
  const deckHalf = (z: number): number => {
    const s = clamp01((z - bow) / (L * l.entry)), t = clamp01((stern - z) / (L * l.run));
    const front = (1 - (1 - s) ** 2) ** l.bowShape;
    const back = pointed ? (1 - (1 - t) ** 2) ** l.sternShape : lerp(l.transom, 1, 1 - (1 - t) ** 2);
    return (B / 2) * Math.min(front, 1) * Math.min(back, 1);
  };
  const exponent = (z: number): number => {
    const s = smoothstep(0, 1, (z - bow) / (L * l.entry)), t = pointed ? smoothstep(0, 1, (stern - z) / (L * l.run)) : 1;
    return lerp(1 - 0.4 * l.flare, lerp(pointed ? 1.1 : l.fullness, l.fullness, t), s);
  };
  const chineShare = (z: number): number => lerp(l.chine!.bow ?? 0.6, l.chine!.height, smoothstep(0, 1, (z - bow) / (L * 0.55)));
  const chine = (z: number): number | null => (l.chine ? lerp(keel(z), sheer(z), chineShare(z)) : null);

  const half = (z: number, y: number): number => {
    const [k, s] = [keel(z), sheer(z)];
    if (y <= k || s - k < 1e-6) return 0;
    const v = Math.min(1, (y - k) / (s - k));
    const w = deckHalf(z);
    if (l.chine) {
      const c = chineShare(z), cx = w * lerp(0.6, l.chine.width, smoothstep(0, 1, (z - bow) / (L * 0.4)));
      return v <= c ? (cx * v) / c : cx + (w - cx) * ((v - c) / (1 - c)) ** (1 + l.flare);
    }
    const m = exponent(z);
    return w * (1 - (1 - v) ** m) ** (1 / m);
  };

  const stations = (count: number, from = bow, to = stern): number[] => {
    // Cosine spacing, plus points inside the stem and the counter.
    const out = Array.from({ length: count + 1 }, (_, i) => lerp(from, to, (1 - Math.cos((Math.PI * i) / count)) / 2 * 0.6 + (i / count) * 0.4));
    const extra = count > 10 ? [0.004, 0.03, 0.1, 0.25, 0.5, 0.75] : count > 6 ? [0.02, 0.2, 0.6] : [0.3];
    for (const k of extra) {
      out.push(bow + l.rake * k);
      if (pointed) out.push(stern - l.sternRake * k);
    }
    return out.filter((z) => z >= from && z <= to).sort((p, q) => p - q).filter((z, i, a) => i === 0 || z - a[i - 1]! > L * 2e-4);
  };
  const edge: HullForm['edge'] = (o = {}) => stations(o.count ?? 24, o.from ?? bow, o.to ?? stern).map((z): Vec3 => {
    const y = o.y === undefined ? sheer(z) : typeof o.y === 'number' ? o.y : o.y(z);
    return [Math.max(0, half(z, Math.min(y, sheer(z))) - (o.inset ?? 0)), y, z];
  });
  return { lines, bow, stern, sheer, keel, chine, half, stations, edge };
}
