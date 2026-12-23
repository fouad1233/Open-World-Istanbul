/** Blown canopies: a glass body that rises out of a fuselage, with its frames, the well below it and a windscreen for open cockpits. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { bead, skin } from '../vehicle/surface.ts';
import { dip, type Paint } from '../boat/paint.ts';
import { FAR_GLASS, gridOf, type Body, type SidePoint } from './body.ts';
import { onSide } from './frame.ts';

export interface CanopyOptions {
  /** Height of the lower edge at the front and at the back. */
  sill: readonly [front: number, back: number];
  frame?: Paint;
  glass?: string;
  /** Bows across the glass at these places; the first one is the foot of the windscreen. */
  bows?: readonly number[];
  width?: number;
}

/** Canopy: the part of `shape` above its sill, in glass. `shape` is a slim body of its own that sticks out of the fuselage. */
export function canopy(b: ModelBuilderApi, shape: Body, o: CanopyOptions): void {
  const n = 12, step = gridOf(b, 0.1), w = o.width ?? 0.03, pad = 0.02;
  const [z0, z1] = [shape.from + pad, shape.to - pad];
  const low = Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const t = i / n, z = z0 + (z1 - z0) * t, y = o.sill[0] + (o.sill[1] - o.sill[0]) * t;
    return [z, Math.min(shape.crown - 0.02, shape.v([z, y]))];
  });
  const outline: Vec2[] = [...low, [z1, shape.crown], [z0, shape.crown]];
  for (const side of [1, -1] as const) onSide(b, side, (c) => {
    if (!c.detail) return void skin(dip(c, FAR_GLASS), shape, outline, { step });
    skin(dip(c, o.glass ?? 'glass'), shape, outline, { step });
    dip(c, o.frame ?? 'metal-painted#2b2e31');
    bead(c, shape, low, [[-w, 0.003], [w, 0.003], [w * 0.9, -0.025]], { closed: false });
    bead(c, shape, [...low].reverse(), [[-w, -0.02], [w, -0.02]], { closed: false, offset: -0.004 });
    for (const z of o.bows ?? []) {
      const from = shape.v([z, o.sill[0] + ((o.sill[1] - o.sill[0]) * (z - z0)) / (z1 - z0)]), arch = Array.from({ length: 9 }, (_, i): Vec2 => [z + 0.12 * (i / 8), from + ((shape.crown - from) * i) / 8]);
      bead(c, shape, arch, [[-w * 0.7, 0.002], [-w * 0.7, 0.008], [w * 0.7, 0.008], [w * 0.7, 0.002]], { closed: false });
      bead(c, shape, [...arch].reverse(), [[-w * 0.7, 0.008], [w * 0.7, 0.008]], { closed: false, offset: -0.03 });
    }
  });
}

/** Opening in the back of a fuselage above a cockpit, as an outline for `BodyLook.holes`. */
export function cockpitHole(z0: number, z1: number, half: number): SidePoint[] {
  const d = Math.min(0.14, (z1 - z0) * 0.25);
  return [[z0, 0, 'top'], [z0, half * 0.7, 'top'], [z0 + d, half, 'top'], [z1 - d, half, 'top'], [z1, half * 0.7, 'top'], [z1, 0, 'top']];
}

/** Tub below a cockpit opening: floor and walls that look inwards. */
export function cockpitTub(b: ModelBuilderApi, o: { z: readonly [number, number]; half: readonly [front: number, back: number]; y: readonly [floor: number, top: number]; paint?: Paint }): void {
  if (!b.detail) return;
  const [a, c] = o.z, [y0, y1] = o.y, [h, k] = o.half;
  dip(b, o.paint ?? 'metal-painted#50565a').ao(0.75);
  b.quad([-k, y0, c], [k, y0, c], [h, y0, a], [-h, y0, a]);
  b.quad([h, y0, a], [k, y0, c], [k, y1, c], [h, y1, a]).quad([-k, y0, c], [-h, y0, a], [-h, y1, a], [-k, y1, c]);
  b.quad([-h, y0, a], [h, y0, a], [h, y1, a], [-h, y1, a]).quad([k, y0, c], [-k, y0, c], [-k, y1, c], [k, y1, c]);
  b.ao(1);
}

/** Small curved windscreen in front of an open cockpit; foot in the middle at `at`. */
export function windshield(b: ModelBuilderApi, at: Vec3, o: { w?: number; h?: number; rake?: number; frame?: Paint } = {}): void {
  if (b.lod === 2) return;
  const { w = 0.5, h = 0.24, rake = 0.6 } = o, n = b.detail ? 8 : 4;
  const p = (i: number, k: number): Vec3 => {
    const a = ((i / n) * 2 - 1) * 1.25, hh = h * (1 - 0.35 * (i / n * 2 - 1) ** 2) * k;
    return [at[0] + Math.sin(a) * w * 0.5, at[1] + hh - (1 - Math.cos(a)) * 0.12, at[2] + (1 - Math.cos(a)) * w * 0.6 + hh * rake];
  };
  b.mat('glass');
  for (let i = 0; i < n; i++) b.quad(p(i + 1, 0), p(i, 0), p(i, 1), p(i + 1, 1));
  dip(b, o.frame ?? 'metal-painted#2b2e31').tube(Array.from({ length: n + 1 }, (_, i) => p(i, 1)), 0.008, { segments: 5 });
  b.tube(Array.from({ length: n + 1 }, (_, i) => p(i, 0)), 0.01, { segments: 5 });
}

