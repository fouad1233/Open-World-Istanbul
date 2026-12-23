import type { ModelBuilderApi, Vec3 } from '@contracts';

/** Escalator that climbs `rise` metres at 30 degrees from z = 0 towards +Z, with glass balustrades, black handrails and lit skirts. Returns its length on the plan. */
export function escalator(b: ModelBuilderApi, o: { rise?: number; w?: number; truss?: boolean } = {}): number {
  const { rise = 5, w = 1, truss = true } = o, flat = 1.2, slope = Math.PI / 6, run = rise / Math.tan(slope), full = run + flat * 2, side = w / 2 + 0.12;
  const steps = Math.round(rise / 0.2);
  b.mat('metal-plate').box(w, 0.06, flat, { z: flat / 2 }).box(w, 0.06, flat, { y: rise - 0.03, z: flat * 1.5 + run });
  if (b.lod < 2) {
    b.mat('metal-painted', '#5b6166');
    b.repeat(steps, [0, rise / steps, run / steps], () => b.box(w, 0.2, run / steps, { z: flat + run / steps / 2, y: 0, skip: 'bk' }));
  }
  // Side view of the balustrade: along the lower landing, up the slope, along the upper one.
  const line = (up: number): Vec3[] => [[0, up, 0], [0, up, flat], [0, rise + up, flat + run], [0, rise + up, full]];
  for (const x of [-side, side]) b.at(x, 0, 0, () => {
    const low = line(0.1), high = line(0.98);
    b.mat('glass', '#a7c4c8');
    for (let i = 0; i < 3; i++) b.quad(low[i]!, low[i + 1]!, high[i + 1]!, high[i]!);
    if (b.lod < 2) b.mat('rubber').tube([[0, 0.35, -0.25], ...line(1), [0, rise + 0.35, full + 0.25]], 0.045, { segments: 5 });
    b.mat('steel').sweep([[-0.1, -0.35], [0.1, -0.35], [0.1, 0.1], [-0.1, 0.1]], line(0), { capEnds: true, smooth: false });
    if (b.detail) b.mat('lamp', '#dff3ff').tube(line(0.14).map(([px, y, z]): Vec3 => [px + (x < 0 ? 0.03 : -0.03), y, z]), 0.018, { segments: 3 });
  });
  if (truss) b.mat('steel').at(0, 0, 0, () => b.quad([side, -0.35, flat], [-side, -0.35, flat], [-side, rise - 0.35, flat + run], [side, rise - 0.35, flat + run]));
  b.collide({ shape: 'box', center: [0, rise / 2 - 0.12, flat + run / 2], halfExtents: [w / 2, 0.1, rise / Math.sin(slope) / 2], rotation: [-slope, 0, 0] });
  for (const x of [-side, side]) b.collide({ shape: 'box', center: [x, rise / 2 + 0.5, flat + run / 2], halfExtents: [0.08, 0.6, rise / Math.sin(slope) / 2], rotation: [-slope, 0, 0] });
  b.anchor('escalator.foot', [0, 0, 0], Math.PI).anchor('escalator.top', [0, rise, full], Math.PI);
  return full;
}
