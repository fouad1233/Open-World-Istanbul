/** Wings, tails, fins and blades: one kind of surface with an airfoil section, cut along the hinges of its flaps and rudders. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { cutRegion } from '../vehicle/region.ts';
import { normalAt, seam, skin, type Surface } from '../vehicle/surface.ts';
import { cross, normalize } from '../model/helpers.ts';
import { dip, type Paint } from '../boat/paint.ts';
import { coat, gridOf } from './body.ts';
import { hinged, onSide, type Side } from './frame.ts';

/** One rib of a wing, from the root to the tip, on the right side. */
export interface Rib {
  /** Leading edge. Ribs that rise in y make dihedral, winglets and fins. */
  at: Vec3;
  chord: number;
  /** Thickness as a share of the chord. Default 0.12. */
  thick?: number;
  /** Nose up, radians. */
  twist?: number;
  /** Height of the curved middle line as a share of the chord. 0 for tails. */
  camber?: number;
}

export interface WingSpec {
  ribs: readonly Rib[];
  /** Length of the rounded tip; 0 = cut off flat. */
  tip?: number;
}

/** Hinged part of a wing: aileron, flap, elevator, rudder. */
export interface Flap {
  /** Node name, complete: `aileron.r`, `rudder`. */
  name: string;
  /** Along the span, from root to tip, in metres. */
  span: Vec2;
  /** Place of the hinge as a share of the chord. */
  hinge?: number;
  paint?: Paint;
}

/** Painted field on a wing: `span` in metres, `chord` as shares from the leading edge. */
export interface WingZone {
  span: Vec2;
  chord?: Vec2;
  /** Which face; a fin has its left side on top. Default both. */
  face?: 'top' | 'bottom' | 'both';
  paint: Paint;
}

/** Half thickness of a NACA four-digit section, share of the chord. */
const foil = (x: number, t: number): number => 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);

/** Skin of a wing. `u` = metres along the span, `v` from the leading edge: up to `+width` over the upper face, down to `-width` over the lower one. */
export class Wing implements Surface {
  readonly range: { readonly u: Vec2; readonly v: Vec2 };
  readonly creases: Surface['creases'];
  readonly span: number;
  /** `v` of the trailing edge. */
  readonly width: number;
  readonly #ribs: ReadonlyArray<Required<Rib> & { u: number; up: Vec3 }>;
  readonly #drawn: number;

  constructor(spec: WingSpec) {
    const ribs = spec.ribs.map((r) => ({ thick: 0.12, twist: 0, camber: 0, ...r }));
    const tip = spec.tip ?? 0;
    if (tip > 0) {
      const [a, z] = [ribs[ribs.length - 2]!, ribs[ribs.length - 1]!], l = Math.hypot(z.at[0] - a.at[0], z.at[1] - a.at[1]) || 1;
      for (const t of [0.4, 0.72, 0.92, 1]) {
        const k = Math.sqrt(1 - t * t), chord = z.chord * (0.45 + 0.55 * k);
        ribs.push({ ...z, chord, thick: (z.thick * z.chord * Math.max(0.12, k)) / chord, at: [z.at[0] + ((z.at[0] - a.at[0]) / l) * tip * t, z.at[1] + ((z.at[1] - a.at[1]) / l) * tip * t, z.at[2] + ((z.at[2] - a.at[2]) / l) * tip * t + (z.chord - chord) * 0.55] });
      }
    }
    this.#drawn = spec.ribs.length;
    let u = 0;
    const dirs = ribs.slice(1).map((r, i): Vec3 => normalize([r.at[0] - ribs[i]!.at[0], r.at[1] - ribs[i]!.at[1], 0]));
    this.#ribs = ribs.map((r, i) => {
      if (i) u += Math.hypot(r.at[0] - ribs[i - 1]!.at[0], r.at[1] - ribs[i - 1]!.at[1]);
      const [p, q] = [dirs[Math.max(0, i - 1)]!, dirs[Math.min(dirs.length - 1, i)]!], d = normalize([p[0] + q[0], p[1] + q[1], 0]);
      return { ...r, u, up: [-d[1], d[0], 0] };
    });
    this.span = u;
    this.width = ribs.reduce((s, r) => s + r.chord, 0) / ribs.length;
    this.range = { u: [0, u], v: [-this.width, this.width] };
    this.creases = { u: [], v: [] };
  }

  #between(u: number): { at: Vec3; chord: number; thick: number; twist: number; camber: number; up: Vec3 } {
    let i = 0;
    while (i < this.#ribs.length - 2 && u > this.#ribs[i + 1]!.u) i++;
    const a = this.#ribs[i]!, b = this.#ribs[i + 1]!, t = (u - a.u) / (b.u - a.u || 1), mix = (p: number, q: number): number => p + (q - p) * t;
    return {
      at: [mix(a.at[0], b.at[0]), mix(a.at[1], b.at[1]), mix(a.at[2], b.at[2])], chord: mix(a.chord, b.chord), thick: mix(a.thick * a.chord, b.thick * b.chord) / mix(a.chord, b.chord),
      twist: mix(a.twist, b.twist), camber: mix(a.camber, b.camber), up: normalize([mix(a.up[0], b.up[0]), mix(a.up[1], b.up[1]), 0]),
    };
  }

  /** `v` of a place on the chord, 0 = leading edge, 1 = trailing edge. Points crowd at the nose, where the section is round. */
  v(share: number, face: 1 | -1 = 1): number {
    return (face * this.width * Math.acos(1 - Math.min(1, Math.max(0, share)))) / (Math.PI / 2);
  }

  at(u: number, v: number): Vec3 {
    const s = this.#between(u), x = 1 - Math.cos((Math.min(1, Math.abs(v) / this.width) * Math.PI) / 2);
    return this.#place(s, x, (4 * s.camber * x * (1 - x) + Math.sign(v) * foil(x, s.thick)) * s.chord);
  }

  /** Point inside the wing: on the middle line at a share of the chord. */
  middle(u: number, share: number): Vec3 {
    const s = this.#between(u);
    return this.#place(s, share, 4 * s.camber * share * (1 - share) * s.chord);
  }

  #place(s: { at: Vec3; chord: number; twist: number; up: Vec3 }, x: number, h: number): Vec3 {
    // The twist turns around the quarter of the chord.
    const [c, q] = [Math.cos(s.twist), Math.sin(s.twist)], back = (x - 0.25) * s.chord, along = back * c + h * q + 0.25 * s.chord, up = h * c - back * q;
    return [s.at[0] + s.up[0] * up, s.at[1] + s.up[1] * up, s.at[2] + along];
  }

  chord(u: number): number {
    return this.#between(u).chord;
  }

  /** Point and outward direction on a face at a share of the chord. */
  spot(u: number, share: number, face: 1 | -1 = 1): { at: Vec3; out: Vec3 } {
    const v = this.v(share, face);
    return { at: this.at(u, v), out: normalAt(this, u, v) };
  }

  lines(step: number): { u: readonly number[]; v: readonly number[] } {
    const half = step < 0.2 ? [0.1, 0.22, 0.36, 0.52, 0.7, 0.86] : step < 0.55 ? [0.25, 0.6] : [0.45];
    // From far away the round tip is a straight one.
    const ribs = step > 0.55 ? this.#ribs.filter((_, i) => i < this.#drawn || i === this.#ribs.length - 1) : this.#ribs;
    return { u: ribs.map((r) => r.u), v: [-this.width, ...[...half].reverse().map((q) => -q * this.width), 0, ...half.map((q) => q * this.width), this.width] };
  }

  /** Section between two shares of the chord, for ribs and end plates. */
  section(u: number, from = 0, to = 1, n = 6): Vec3[] {
    const upper = Array.from({ length: n + 1 }, (_, i) => this.v(from) + ((this.v(to) - this.v(from)) * i) / n);
    const lower = [...upper].reverse().map((v) => -v);
    // The faces meet at both ends of the chord.
    return [...upper.map((v) => this.at(u, v)), ...lower.slice(to >= 1 ? 1 : 0, from <= 0 ? -1 : undefined).map((v) => this.at(u, v))];
  }
}

export interface WingLook {
  paint: Paint;
  flaps?: readonly Flap[];
  zones?: readonly WingZone[];
  /** Lines between metal sheets, metres along the span. */
  seams?: readonly number[];
  /** Closes the root; needed where it does not end inside the body. */
  root?: boolean;
}

/** Wing half, tailplane or fin with moving parts. `side` = -1 draws it mirrored; name the flaps for that side. */
export function wing(b: ModelBuilderApi, w: Wing, look: WingLook, side: Side = 1): void {
  const step = gridOf(b, 0.1), flaps = b.detail ? (look.flaps ?? []) : [], gap = 0.006;
  const zones = (look.zones ?? []).map((z) => ({ ...z, span: [Math.max(0, z.span[0]), Math.min(w.span, z.span[1])] as Vec2, chord: z.chord ?? ([0, 1] as Vec2) }));
  /** Everything between two places along the span, minus what other parts own. */
  const paintOn = (c: ModelBuilderApi, own: ReadonlyArray<{ span: Vec2; chord: Vec2 }>): void => {
    zones.forEach((z, i) => {
      dip(c, z.paint);
      for (const o of own) {
        const [u0, u1, x0, x1] = [Math.max(z.span[0], o.span[0]), Math.min(z.span[1], o.span[1]), Math.max(z.chord[0], o.chord[0]), Math.min(z.chord[1], o.chord[1])];
        if (u1 - u0 < 0.004 || x1 - x0 < 0.002) continue;
        for (const face of z.face === 'top' ? [1] as const : z.face === 'bottom' ? [-1] as const : [1, -1] as const) skin(c, w, box(u0, u1, w.v(x0, face), w.v(x1, face)), { step, offset: coat(c, 0.002) * (1 + i * 0.4) });
      }
    });
  };
  onSide(b, side, (c) => {
    dip(c, look.paint);
    const cuts = flaps.flatMap((f) => [1, -1].map((face) => box(f.span[0] - gap, f.span[1] + gap, face * w.v(f.hinge ?? 0.75), face * w.width)));
    skin(c, w, cutRegion(box(0, w.span, -w.width, w.width), cuts.map((l) => l.map(([u, v]): Vec2 => [Math.min(w.span, Math.max(0, u)), v]))), { step });
    const last = zones.findLast((z) => z.span[1] >= w.span && z.chord[1] - z.chord[0] >= 1);
    if (last) dip(c, last.paint);
    endPlate(c, w, w.span, 0, 1, 1);
    dip(c, look.paint);
    if (look.root) endPlate(c, w, 0, 0, 1, -1);
    for (const f of flaps) {
      const h = f.hinge ?? 0.75;
      dip(c, look.paint).ao(0.55);
      spar(c, w, f.span[0] - gap, f.span[1] + gap, h, 1);
      if (f.span[0] > gap) endPlate(c, w, f.span[0] - gap, h, 1, 1);
      if (f.span[1] < w.span - gap) endPlate(c, w, f.span[1] + gap, h, 1, -1);
      c.ao(1);
    }
    // The fixed part around the flaps, in strips along the span.
    const edges = [0, ...flaps.flatMap((f) => [f.span[0], f.span[1]]), w.span].sort((p, q) => p - q);
    paintOn(c, edges.slice(1).map((u, i) => {
      const from = edges[i]!, f = flaps.find((g) => g.span[0] <= from + 1e-6 && g.span[1] >= u - 1e-6);
      return { span: [from, u] as Vec2, chord: [0, f ? (f.hinge ?? 0.75) : 1] as Vec2 };
    }));
    for (const u of look.seams ?? []) seam(c, w, [[u, -w.v(0.7)], [u, w.v(0.7)]], { width: 0.004 });
  });
  for (const f of flaps) {
    const h = f.hinge ?? 0.75, [u0, u1] = f.span;
    const flip = ([x, y, z]: Vec3): Vec3 => [x * side, y, z], a = flip(w.middle(u0, h + 0.015)), z = flip(w.middle(u1, h + 0.015));
    const along: Vec3 = [z[0] - a[0], z[1] - a[1], z[2] - a[2]], upright = Math.abs(along[1]) > Math.abs(along[0]) * 1.5;
    hinged(b, f.name, [(a[0] + z[0]) / 2, (a[1] + z[1]) / 2, (a[2] + z[2]) / 2], upright ? 'y' : 'x', along, (n) => onSide(n, side, (c) => {
      dip(c, f.paint ?? look.paint);
      for (const face of [1, -1] as const) skin(c, w, box(u0, u1, w.v(h + 0.015, face), w.v(1, face)), { step });
      spar(c, w, u0, u1, h + 0.015, -1);
      endPlate(c, w, u0, h + 0.015, 1, -1);
      endPlate(c, w, u1, h + 0.015, 1, 1);
      paintOn(c, [{ span: [u0, u1], chord: [h + 0.015, 1] }]);
    }));
  }
}

const box = (u0: number, u1: number, v0: number, v1: number): Vec2[] => [[u0, Math.min(v0, v1)], [u1, Math.min(v0, v1)], [u1, Math.max(v0, v1)], [u0, Math.max(v0, v1)]];

/** Upright strip along a hinge; `way` 1 looks back, -1 forwards. */
function spar(b: ModelBuilderApi, w: Wing, u0: number, u1: number, share: number, way: Side): void {
  const us = [u0, ...w.lines(0.1).u.filter((u) => u > u0 + 0.01 && u < u1 - 0.01), u1].map((u) => Math.min(w.span, Math.max(0, u)));
  for (let i = 0; i < us.length - 1; i++) {
    const [p, q] = [us[i]!, us[i + 1]!], t = w.v(share);
    const [a, c, d, e] = [w.at(p, -t), w.at(q, -t), w.at(q, t), w.at(p, t)];
    // Turning corners by hand: seen from behind the span runs to the right.
    const n = cross([c[0] - a[0], c[1] - a[1], c[2] - a[2]], [e[0] - a[0], e[1] - a[1], e[2] - a[2]]);
    if (n[2] > 0 === way > 0) b.quad(a, c, d, e);
    else b.quad(e, d, c, a);
  }
}

/** Closes the section at `u`; `way` 1 looks to the tip. */
function endPlate(b: ModelBuilderApi, w: Wing, u: number, from: number, to: number, way: Side): void {
  const ring = w.section(u, from, to, b.lod === 0 ? 6 : 3);
  b.polygon(way > 0 ? ring : [...ring].reverse());
}

/** Straight tapered wing from a few numbers: root, half span without the middle, chords, sweep of the leading edge, dihedral. */
export function planform(o: { root: Vec3; span: number; chord: readonly [root: number, tip: number]; sweep?: number; dihedral?: number; thick?: readonly [number, number]; twist?: readonly [number, number]; camber?: number; tip?: number }): WingSpec {
  const [x, y, z] = o.root, up = Math.tan(o.dihedral ?? 0) * o.span, back = o.sweep ?? 0, tip = o.tip ?? 0.12, s = o.span - tip;
  const rib = (t: number, k: 0 | 1): Rib => ({ at: [x + s * t, y + up * t, z + back * s * t], chord: o.chord[k], thick: (o.thick ?? [0.13, 0.11])[k], twist: (o.twist ?? [0, 0])[k], camber: o.camber ?? 0 });
  return { ribs: [rib(0, 0), rib(1, 1)], tip };
}
