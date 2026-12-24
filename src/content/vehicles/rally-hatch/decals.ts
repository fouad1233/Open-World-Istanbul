/** Race livery parts that follow the metal: painted areas, start numbers, names, windscreen banner, dive planes. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { archCut, bead, ink, lettering, letteringWidth, onSurface, skin, wallText, type Panels } from '@kit/vehicle/index.ts';
import { clipLine, clipRect } from '@kit/vehicle/region.ts';

/** Painted area on the flank, outline as `[z, y]`. For `decor`: it is cut at the doors and wheel arches. */
export function patch(b: ModelBuilderApi, p: Panels, outline: readonly Vec2[], material: string, lift = 0.005): void {
  if (b.lod === 2) return;
  const { wall } = p.car, loop = outline.map(([z, y]) => wall.side(z, y));
  ink(b, material).ao(1);
  for (const [from, to] of p.flank(-9, 9)) {
    let parts = [clipRect(loop, wall.side(from, 0.4)[0], wall.side(to, 0.4)[0], -9, 9)];
    for (const axle of [0, 1] as const) parts = parts.flatMap((part) => around(part, archCut(p.car, axle, 0.014, 8)));
    // The grid of the body itself: another one would dip into the metal.
    for (const part of parts) if (part.length > 2) skin(b, wall, part, { offset: lift });
  }
}

/** What is left of an area beside a wheel arch, in pieces: one for every edge of the arch it lies outside of. */
function around(area: readonly Vec2[], arch: readonly Vec2[]): Vec2[][] {
  const us = arch.map((q) => q[0]), [low, high] = [Math.min(...us), Math.max(...us)];
  if (area.every((q) => q[0] <= low) || area.every((q) => q[0] >= high)) return [[...area]];
  const out: Vec2[][] = [];
  let rest = [...area];
  for (let i = 0; i < arch.length - 1; i++) {
    const [q, r] = [arch[i]!, arch[i + 1]!];
    out.push(clipLine(rest, q, r));
    rest = clipLine(rest, r, q);
  }
  return out;
}

/** Name on the flank above the painted areas; `at` = `[z, y]` of its middle. */
export function label(b: ModelBuilderApi, p: Panels, at: Vec2, text: string, height: number, material: string, side: 1 | -1, width = 0.56): void {
  b.at({ x: 0.011 }, (c) => wallText(c, p, p.car.wall.side(...at), text, height, material, { side, weight: 0.2, width }));
}

/** Start number in a round field on the door, above the painted areas. */
export function startNumber(b: ModelBuilderApi, p: Panels, text: string, at: Vec2, r: number, side: 1 | -1, look: { field?: string; digits?: string } = {}): void {
  const { wall } = p.car, [u, v] = wall.side(...at), n = b.lod === 0 ? 26 : 10;
  if (b.lod === 2 || !p.carries(u, v)) return;
  skin(ink(b, look.field ?? 'white').ao(1), wall, Array.from({ length: n }, (_, i): Vec2 => [u + Math.cos((i / n) * Math.PI * 2) * r, v + Math.sin((i / n) * Math.PI * 2) * r]), { offset: 0.011 });
  const h = r * 1.15, k = Math.min(1, (r * 1.5) / letteringWidth(text, h));
  b.at({ x: 0.013 }, (c) => wallText(c, p, [u, v], text, h * k, look.digits ?? 'black', { weight: 0.17, side }));
}

/** Start number in a white field on bonnet (`deck`) or roof, readable from the front. */
export function lidNumber(b: ModelBuilderApi, p: Panels, on: 'deck' | 'roof', z: number, text: string, r: number, look: { field?: string; digits?: string } = {}): void {
  if (!b.detail) return;
  const s = p.car[on], half = Array.from({ length: 13 }, (_, i): Vec2 => [Math.sin((i / 12) * Math.PI) * r, z - Math.cos((i / 12) * Math.PI) * r]);
  b.mirrorX((c) => skin(ink(c, look.field ?? 'white').ao(1), s, half.map(([x, q]): Vec2 => [x < 1e-3 ? 0 : x, q]), { offset: 0.003, step: 0.2 }));
  onSurface(b, s, 0, z, (c) => c.at({ rz: Math.PI, y: r * 0.56 }, (d) => lettering(ink(d, look.digits ?? 'black'), text, r * 1.12, { align: 'centre', weight: 0.17 })), 0.012);
}

/** Coloured band along the upper edge of the windscreen with a name on it. */
export function banner(b: ModelBuilderApi, p: Panels, text: string, field: string, letters: string, low = 0.8): void {
  if (b.lod === 2) return;
  const { glass } = p.car, wide = p.car.shape.cabin.roofWidth[0]![1] * 0.86, xs = Array.from({ length: 7 }, (_, i) => (i / 6) * wide);
  b.mirrorX((c) => skin(ink(c, field).ao(1), glass, [...xs.map((x) => glass.screen(x, 0.925)), ...xs.map((x) => glass.screen(x, low)).reverse()], { offset: 0.004, step: 0.2 }));
  if (b.detail) onSurface(b, glass, ...glass.screen(0, (0.925 + low) / 2), (c) => c.at({ y: -0.0325 }, (d) => lettering(ink(d, letters), text, 0.065, { align: 'centre', weight: 0.17 })), 0.012);
}

/** Dive planes on the front corners: each `[a0, y0, a1, y1, reach]` around the nose. */
export function divePlanes(b: ModelBuilderApi, p: Panels, planes: ReadonlyArray<readonly [number, number, number, number, number]>): void {
  if (b.lod === 2) return;
  const { wall } = p.car, n = b.detail ? 7 : 2;
  b.mirrorX((c) => {
    c.mat('carbon').ao(1);
    for (const [a0, y0, a1, y1, reach] of planes) {
      const line = Array.from({ length: n + 1 }, (_, i): Vec2 => wall.nose(a0 + ((a1 - a0) * i) / n, y0 + (y1 - y0) * (i / n) ** 1.5));
      bead(c, wall, line, [[-0.006, -0.01], [-0.005, reach], [0.005, reach], [0.006, -0.01]], { closed: false });
    }
  });
}
