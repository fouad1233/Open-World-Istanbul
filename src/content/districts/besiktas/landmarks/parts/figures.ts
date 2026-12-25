import type { ModelBuilderApi } from '@contracts';

/** A standing bronze figure, 1 unit = 1 m of a man of 1.8 m before `scale`; feet at y, facing −Z. */
export function figure(b: ModelBuilderApi, o: { x: number; y: number; z: number; scale: number; staff?: boolean; turban?: boolean }): void {
  const s = o.scale;
  b.at(o.x, o.y, o.z, () => {
    b.mat('metal-painted', '#4d5547');
    for (const side of [-0.14, 0.14]) b.cylinder(0.11 * s, 0.82 * s, { x: side * s, segments: 8, top: 0.13 * s });
    b.cylinder(0.32 * s, 0.55 * s, { y: 0.55 * s, top: 0.2 * s, segments: 10 }); // coat skirt
    b.cylinder(0.22 * s, 0.62 * s, { y: 0.92 * s, top: 0.3 * s, segments: 10 });
    b.sphere(0.15 * s, { y: 1.5 * s, segments: 10 });
    if (o.turban) b.sphere(0.21 * s, { y: 1.66 * s, squash: 0.65, segments: 10 });
    b.tube([[-0.27 * s, 1.45 * s, 0], [-0.42 * s, 1.1 * s, -0.05 * s], [-0.38 * s, 0.8 * s, -0.2 * s]], 0.075 * s);
    b.tube([[0.27 * s, 1.45 * s, 0], [0.45 * s, 1.2 * s, -0.15 * s], [0.5 * s, 1.35 * s, -0.4 * s]], 0.075 * s);
    if (o.staff) b.cylinder(0.04 * s, 2.3 * s, { x: 0.5 * s, z: -0.42 * s, segments: 6 });
  });
}
