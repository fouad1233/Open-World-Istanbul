/** Paint of Lale Hava Yolları: Ottoman tulips in the colours of İznik tiles. Lies on the finished airliner of the kit. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { airlinerLayout, bothSides, coat, gridOf, onSide, ringZone, skinText, flankPlace, turned, Wing, type Airline, type Body, type Side, type SidePoint } from '@kit/aircraft/index.ts';
import { dip, type Paint } from '@kit/boat/paint.ts';
import { cutRegion } from '@kit/vehicle/region.ts';
import { clamp, densify } from '@kit/vehicle/curve.ts';
import { skin } from '@kit/vehicle/surface.ts';

const WHITE = 'metal-painted#f5f3ee', CORAL = 'metal-painted#d63a2a', FLAME = 'metal-painted#ee7355', TURQUOISE = 'metal-painted#2aa5a3', INK = 'metal-painted#173a5e';

/** What the kit paints by itself. The name stays empty and the sign invisible: both are drawn here, larger. */
export const LALE: Airline = { name: '', base: WHITE, belly: WHITE, tail: 'paint', accent: 'paint', letters: INK, sign: 'tulip' };

type Art = ReadonlyArray<{ paint: Paint; line: Vec2[] }>;

/** Closed outline of quadratic curves: end point, control point, end point, control point ... */
function petal(points: readonly Vec2[], steps = 6): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < points.length; i += 2) {
    const a = points[i]!, c = points[i + 1]!, z = points[(i + 2) % points.length]!;
    for (let k = 0; k < steps; k++) {
      const t = k / steps, s = 1 - t;
      out.push([s * s * a[0] + 2 * s * t * c[0] + t * t * z[0], s * s * a[1] + 2 * s * t * c[1] + t * t * z[1]]);
    }
  }
  return out;
}
const flip = (line: readonly Vec2[]): Vec2[] => line.map(([x, y]) => [-x, y]);
const grow = (line: readonly Vec2[], k: number): Vec2[] => {
  const [cx, cy] = [0, 1].map((i) => line.reduce((s, p) => s + p[i]!, 0) / line.length) as [number, number];
  return line.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * (1 + (k - 1) * 0.5)]);
};

const SIDE = petal([[0, 0.42], [-0.26, 0.45], [-0.2, 0.72], [-0.17, 0.88], [-0.29, 1], [-0.07, 0.92], [-0.045, 0.7], [-0.02, 0.55]]);
const MIDDLE = petal([[0, 0.43], [0.17, 0.62], [0, 0.98], [-0.17, 0.62]]);
const LEAF = petal([[0, 0.03], [-0.2, 0.12], [-0.3, 0.56], [-0.1, 0.3], [0.01, 0.12], [0.01, 0.08]]);
const STEM: Vec2[] = [[-0.014, 0], [0.014, 0], [0.012, 0.46], [-0.012, 0.46]];

/** The slim tulip with dagger petals, one unit high, foot at the origin. */
const TULIP: Art = [
  { paint: TURQUOISE, line: LEAF }, { paint: TURQUOISE, line: flip(LEAF).map(([x, y]) => [x * 0.9, y * 0.82]) }, { paint: TURQUOISE, line: STEM },
  { paint: WHITE, line: grow(SIDE, 1.34) }, { paint: WHITE, line: grow(flip(SIDE), 1.34) }, { paint: WHITE, line: grow(MIDDLE, 1.3) },
  { paint: CORAL, line: SIDE }, { paint: CORAL, line: flip(SIDE) }, { paint: FLAME, line: MIDDLE },
];

/** Puts a drawing at `z`, `y` of the side view, `h` metres high; `lean` = metres back per metre up. */
const place = (art: Art, z: number, y: number, h: number, lean = 0, wide = 1): Art => art.map(({ paint, line }) => ({ paint, line: line.map(([x, up]): Vec2 => [z + (x * wide + up * lean) * h, y + up * h]) }));

/** Tulip tail, ribbon under the windows, name and engine rings. */
export function tulipLivery(b: ModelBuilderApi): void {
  const { all: o, from, body, wingAt } = airlinerLayout({ airline: LALE }), { radius: r, axis } = o, to = from + o.length, s = o.span / 2, step = gridOf(b, r * 0.23);
  // Same lines as the fin of the kit; the drawing stops in front of the rudder, which moves.
  const fin = new Wing({ ribs: [{ at: [0, axis + 0.9 * r, to - 5 * r], chord: 3.6 * r, thick: 0.045 }, { at: [0, axis + 1.2 * r, to - 4.15 * r], chord: 2.85 * r, thick: 0.085 }, { at: [0, axis + 3.85 * r, to - 2.05 * r], chord: 1.08 * r, thick: 0.09 }], tip: 0.1 * r });
  const lift = (layer: number): number => coat(b, 0.012) * (1 + layer * 0.35);
  const onFin = (side: Side, { paint, line }: Art[number], layer: number): void => {
    const region = densify(line, b.lod === 2 ? 1.2 : 0.25).map(([z, y]): Vec2 => {
      const u = clamp(y - axis - 0.9 * r, 0, fin.span - 0.02);
      return [u, fin.v(clamp((z - fin.middle(u, 0)[2]) / fin.chord(u), 0.004, 0.692), side > 0 ? -1 : 1)];
    });
    skin(dip(b, paint), fin, cutRegion(region, []), { step: gridOf(b, 0.1), offset: lift(layer) });
  };
  const onBody = (side: Side, line: readonly SidePoint[], paint: Paint, layer: number): void => onSide(b, side, (c) => skin(dip(c, paint), body, cutRegion(body.outline(line, 0, 0.4), []), { step, offset: lift(layer) }));
  const ribbon = (up: number, width: number): SidePoint[] => {
    const low: Array<[number, number]> = [[from + 3.4 * r, -0.5], [from + 9 * r, -0.44], [to - 10 * r, -0.36], [to - 7.6 * r, -0.1], [to - 6 * r, 0.42], [to - 5.1 * r, 0.86]];
    const line = (k: number): SidePoint[] => low.map(([z, y], i) => [z, axis + Math.min(0.97, y + up + k * (0.25 + i * 0.16)) * r]);
    return [...line(0), ...line(width).reverse()];
  };
  bothSides((side) => {
    // Thicker coat over the tail of the kit: from afar its thin one flickers against the white below.
    onBody(side, ringZone(body, to - 4.4 * r, to - 0.02, 'paint', 1.6 * r).outline, 'paint', 0);
    place(TULIP, to - 3.28 * r, axis + 1.0 * r, 2.35 * r, 0.52, 0.92).forEach((a, i) => (b.lod < 2 || i > 5) && onFin(side, a, i < 3 ? 0 : i < 6 ? 1 : 2));
    if (b.lod === 2) return;
    onBody(side, ribbon(0, 0.12), CORAL, 0);
    onBody(side, ribbon(-0.1, 0.07), TURQUOISE, 0);
    if (b.detail) place(TULIP, from + 4.45 * r, axis + 0.4 * r, 0.52 * r).filter((_, i) => i < 3 || i > 5).forEach((a, i) => onBody(side, a.line, a.paint, i < 3 ? 0 : 1));
    skinText(b, flankPlace(body as Body, side, from + 8.35 * r, axis + 0.44 * r), 'LALE HAVA YOLLARI', 0.34 * r, { paint: INK, weight: 0.19, width: 0.8, spacing: 0.24 });
    // Ring behind the bright lip of the intake.
    const x = 0.335 * s, lead = axis - 0.62 * r + 0.092 * x, [er, el] = o.engine;
    b.at(side * x, Math.max(er + 0.55, lead - er * 1.02), wingAt + 0.51 * x - el * 0.93, (c) => turned(dip(c, CORAL), [[er * 0.985, el * 0.12], [er * 1.004, el * 0.19], [er * 1.008, el * 0.24]], { segments: 36, open: true }));
  });
}
