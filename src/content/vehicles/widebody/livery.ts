/** Paint of Hüma, the long-distance airline: midnight blue from below, golden feathers of the bird of fortune on the tail. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { airlinerLayout, bothSides, coat, flankPlace, gridOf, onSide, ringZone, skinText, turned, WIDE_BODY, Wing, type Airline, type AirlinerOptions, type Side, type SidePoint } from '@kit/aircraft/index.ts';
import { dip, type Paint } from '@kit/boat/paint.ts';
import { cutRegion } from '@kit/vehicle/region.ts';
import { clamp, densify } from '@kit/vehicle/curve.ts';
import { skin } from '@kit/vehicle/surface.ts';

const PEARL = 'metal-painted#f1efe9', GOLD = 'metal-painted#d8a63c', PALE = 'metal-painted#f3d98f', TEAL = 'metal-painted#1f9b9b';

/** What the kit paints by itself. The name stays empty and the sign invisible: both are drawn here. */
const HUMA: Airline = { name: '', base: PEARL, belly: PEARL, tail: 'paint', accent: 'paint', letters: 'metal-painted#1a2747', sign: 'gull' };
export const OPTIONS: AirlinerOptions = { ...WIDE_BODY, airline: HUMA, registration: 'TC-HMA' };

/** Feather from a foot `a` to a tip `z`, bent by `bend`, as wide as `w`: both edges with `n` steps. */
function feather(a: Vec2, z: Vec2, w: number, bend: number, from = 0, to = 1, n = 12): Vec2[] {
  const [dx, dy] = [z[0] - a[0], z[1] - a[1]], l = Math.hypot(dx, dy), [ux, uy] = [dx / l, dy / l];
  const edge = (way: number): Vec2[] => Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const t = from + ((to - from) * i) / n, k = (i / n) * (to - from) + from, off = bend * l * 4 * k * (1 - k) + way * w * Math.sin(Math.PI * Math.min(1, (i / n) ** 0.7)) * 0.5;
    return [a[0] + ux * l * t - uy * off, a[1] + uy * l * t + ux * off];
  });
  return [...edge(1), ...edge(-1).reverse().slice(1, -1)];
}

/** Dark belly that climbs to the tail, golden line above it, feathers on the fin, name and engine rings. */
export function phoenixLivery(b: ModelBuilderApi): void {
  const { all: o, from, body, wingAt } = airlinerLayout(OPTIONS), { radius: r, axis } = o, to = from + o.length, s = o.span / 2, step = gridOf(b, r * 0.23);
  // Same lines as the fin of the kit; the drawing stops in front of the rudder, which moves.
  const fin = new Wing({ ribs: [{ at: [0, axis + 0.9 * r, to - 5 * r], chord: 3.6 * r, thick: 0.045 }, { at: [0, axis + 1.2 * r, to - 4.15 * r], chord: 2.85 * r, thick: 0.085 }, { at: [0, axis + 3.85 * r, to - 2.05 * r], chord: 1.08 * r, thick: 0.09 }], tip: 0.1 * r });
  const lift = (layer: number): number => coat(b, 0.012) * (1 + layer * 0.4);
  const onFin = (side: Side, line: Vec2[], paint: Paint, layer: number): void => {
    const region = densify(line, b.lod === 2 ? 2 : 0.3).map(([z, y]): Vec2 => {
      const u = clamp(y - axis - 0.9 * r, 0, fin.span - 0.02);
      return [u, fin.v(clamp((z - fin.middle(u, 0)[2]) / fin.chord(u), 0.004, 0.692), side > 0 ? -1 : 1)];
    });
    skin(dip(b, paint), fin, cutRegion(region, []), { step: gridOf(b, 0.1), offset: lift(layer) });
  };
  const onBody = (side: Side, line: readonly SidePoint[], paint: Paint, layer: number): void => onSide(b, side, (c) => skin(dip(c, paint), body, cutRegion(body.outline(line, 0, 0.5), []), { step, offset: lift(layer) }));
  /** Upper edge of the blue, in radii around the axis. */
  const wave: ReadonlyArray<readonly [number, number]> = [[from + 0.45 * r, -0.62], [from + 2.4 * r, -0.5], [from + 6 * r, -0.38], [from + 11 * r, -0.42], [to - 10 * r, -0.34], [to - 7.4 * r, -0.02], [to - 6 * r, 0.46], [to - 5 * r, 0.9]];
  const at = (up: number): SidePoint[] => wave.map(([z, y], i) => [z, axis + Math.min(0.965, y + up * (0.5 + i * 0.12)) * r]);
  bothSides((side) => {
    onBody(side, [...at(0), [to - 5 * r, 0, 'bottom'], [from + 0.45 * r, 0, 'bottom']], 'paint', 0);
    onBody(side, ringZone(body, to - 5.02 * r, to - 0.02, 'paint').outline, 'paint', 0);
    if (b.lod < 2) onBody(side, [...at(-0.05), ...at(0.05).reverse()], GOLD, 1);
    const foot: Vec2 = [to - 3.75 * r, axis + 1.12 * r];
    ([[-1.62, 3.62, 0.3, 0.05, GOLD], [-1.75, 3.1, 0.3, 0.06, PALE], [-1.95, 2.6, 0.28, 0.07, GOLD], [-2.05, 2.12, 0.24, 0.07, PALE], [-2.15, 1.68, 0.2, 0.07, GOLD]] as const).forEach(([z, y, w, bend, paint], i) => {
      if (b.lod === 2 && i % 2) return;
      const tip: Vec2 = [to + z * r, axis + y * r];
      onFin(side, feather(foot, tip, w * r, bend, 0, 1, b.lod === 0 ? 12 : b.lod === 1 ? 6 : 3), paint, 0);
      if (b.detail) onFin(side, feather(foot, tip, w * 0.4 * r, bend, 0.62, 0.9), TEAL, 1);
    });
    skinText(b, flankPlace(body, side, from + 6.6 * r, axis + 0.4 * r), 'HÜMA', 0.46 * r, { paint: 'metal-painted#1a2747', weight: 0.2, width: 1.15, spacing: 0.34 });
    // Golden ring behind the bright lip of the intake.
    const x = 0.335 * s, lead = axis - 0.62 * r + 0.092 * x, [er, el] = o.engine;
    if (b.lod < 2) b.at(side * x, Math.max(er + 0.55, lead - er * 1.02), wingAt + 0.51 * x - el * 0.93, (c) => turned(dip(c, GOLD), [[er * 0.985, el * 0.12], [er * 1.003, el * 0.17], [er * 1.006, el * 0.2]], { segments: 36, open: true }));
  });
}
