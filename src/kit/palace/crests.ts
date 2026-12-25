import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { bar, edges, growPlan, slab } from '../houses/shapes.ts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { lay, MASONRY, type Stone } from './stone.ts';

/** Teeth on the top of a wall. */
export interface CrestRowOptions {
  /** Corners from left to right as seen from outside. */
  plan: readonly Vec2[];
  closed?: boolean;
  h?: number;
  step?: number;
  /** Square battlement with a gap, or the leaf-shaped palmette of Ottoman cornices. */
  kind?: 'merlon' | 'palmette';
  t?: number;
  stone?: Stone;
}

/** Row of battlements or palmettes along the top of a wall; foot at y = 0, outer face on the plan. */
export function crestRow(b: ModelBuilderApi, o: CrestRowOptions, shared?: Parts): void {
  const h = o.h ?? 0.9, step = o.step ?? 1.1, t = o.t ?? 0.35, stone = o.stone ?? MASONRY.dolmabahce.trim, kind = o.kind ?? 'merlon';
  if (b.lod === 2) return;
  withParts(b, shared, (parts) => {
    for (const e of edges(o.plan, o.closed ?? true)) parts.at(b, { x: e.x, z: e.z, ry: e.ry }, () => {
      lay(b, stone);
      if (b.lod === 1) return void b.box(e.length, h * 0.6, t, { z: t / 2, skip: 'b' });
      const n = Math.max(1, Math.round(e.length / step)), w = e.length / n;
      if (kind === 'merlon') b.box(e.length, h * 0.35, t, { z: t / 2, skip: 'b' });
      const half = w * 0.31, leaf: Vec2[] = [[-w * 0.2, 0], [w * 0.2, 0], [w * 0.36, h * 0.2], [w * 0.4, h * 0.45], [w * 0.3, h * 0.68], [w * 0.12, h * 0.84], [0, h], [-w * 0.12, h * 0.84], [-w * 0.3, h * 0.68], [-w * 0.4, h * 0.45], [-w * 0.36, h * 0.2]];
      for (let i = 0; i < n; i++) parts.add(`crest${kind}${h}${w.toFixed(2)}${t}${stone.tint}`, { x: ((i + 0.5) / n - 0.5) * e.length, z: 0 }, () => {
        lay(b, stone);
        if (kind === 'merlon') b.box(half * 2, h * 0.65, t, { y: h * 0.35, z: t / 2, skip: 'b' }).box(half * 2.25, h * 0.1, t * 1.25, { y: h * 0.96, z: t / 2 });
        else slab(b, leaf, 0, t * 0.5);
      });
    });
  });
}

/** Colours of painted woodwork. */
export interface PaintedWood { field: string; panels: readonly string[]; edge: string }

/** Painted ceilings of the kiosks of Topkapı: gold ground with red and green fields. */
export const PAINTED: PaintedWood = { field: '#c39a55', panels: ['#8c342b', '#2f6052'], edge: '#d9b262' };

/** Very wide eaves of a palace kiosk: painted and gilded underside, moulded edge, lead on top; y = 0 is the wall top. */
export function paintedEaves(b: ModelBuilderApi, o: { plan: readonly Vec2[]; out?: number; /** Height of the lead slope above the wall. */ rise?: number; /** How far the slope runs inwards. */ inner?: number; colors?: PaintedWood }): void {
  const out = o.out ?? 2.4, rise = o.rise ?? 1, colors = o.colors ?? PAINTED, lip = 0.24, up = out * 0.1;
  const outer = growPlan(o.plan, out), inner = growPlan(o.plan, -(o.inner ?? 0.6)), at = (p: Vec2, y: number): Vec3 => [p[0], y, p[1]];
  o.plan.forEach((a, i) => {
    const j = (i + 1) % o.plan.length, c = o.plan[j]!, [A, C, ia, ic] = [outer[i]!, outer[j]!, inner[i]!, inner[j]!];
    b.mat('wood-painted', colors.field).quad(at(a, 0), at(c, 0), at(C, up), at(A, up));
    b.mat('wood-painted', colors.edge).quad(at(A, up), at(C, up), at(C, up + lip), at(A, up + lip));
    b.mat('lead').quad(at(A, up + lip), at(C, up + lip), at(ic, rise + up), at(ia, rise + up));
  });
  if (!b.detail) return;
  for (const e of edges(o.plan)) b.at({ x: e.x, z: e.z, ry: e.ry }, () => {
    // Painted fields between gilded ribs, hung a finger below the boards.
    const n = Math.max(1, Math.round(e.length / 1.05)), w = e.length / n, y = (d: number): number => (d / out) * up - 0.025;
    const field = (x: number, half: number, near: number, far: number, drop: number): void => void b.quad([x + half, y(near) - drop, -near], [x - half, y(near) - drop, -near], [x - half, y(far) - drop, -far], [x + half, y(far) - drop, -far]);
    for (let k = 0; k < n; k++) {
      const x = ((k + 0.5) / n - 0.5) * e.length;
      b.mat('wood-painted', colors.panels[k % colors.panels.length]!);
      field(x, w * 0.4, out * 0.1, out * 0.48, 0);
      b.mat('wood-painted', colors.panels[(k + 1) % colors.panels.length]!);
      field(x, w * 0.4, out * 0.55, out * 0.9, 0);
      b.mat('gold');
      field(x, w * 0.15, out * 0.2, out * 0.38, 0.015);
      field(x, w * 0.15, out * 0.64, out * 0.8, 0.015);
    }
    b.mat('gold');
    bar(b, 0, -0.16, -0.05, e.length, 0.16, 0.1);
  });
}
