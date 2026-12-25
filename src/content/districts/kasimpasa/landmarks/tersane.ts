import type { LandmarkBuilder, ModelBuilderApi, Vec2 } from '@contracts';

/**
 * The dockyard on the Golden Horn: harbour cranes along the quay, a ship up for repair in the inlet and the old brick chimney.
 * Origin at sea level in front of the inlet, not turned (x east, z south); the quay lies 40 to 65 m north of it.
 */
function crane(b: ModelBuilderApi, color: string): void {
  b.mat('metal-painted', color);
  for (const x of [-4, 4]) for (const z of [-3.5, 3.5]) b.box(0.7, 13.6, 0.7, { x, y: -1.6, z });
  b.box(9.4, 1, 8.4, { y: 12 });
  b.cylinder(1.6, 2.2, { y: 13, segments: 10 }).box(4, 3, 5.5, { y: 15.2, z: -1 });
  b.mat('concrete-dark').box(3.4, 2, 2, { y: 15.4, z: -4.6 });
  b.mat('metal-painted', color);
  const jib: Array<[number, number, number]> = [[0, 17, 1.6], [0, 33, 22]];
  for (const x of [-0.9, 0.9]) b.tube(jib.map(([, y, z]) => [x, y, z] as [number, number, number]), 0.22, { segments: 5 });
  b.tube([[0, 18, -2], [0, 25, 0], [0, 33, 22]], 0.07, { segments: 4 });
  b.tube([[0, 33, 22], [0, 10, 22]], 0.05, { segments: 4 });
  if (b.lod < 2) for (let i = 1; i < 8; i++) b.box(2, 0.14, 0.14, { y: 17 + i * 2, z: 1.6 + i * 2.55 });
  b.collideBox(9, 13, 8);
}

export default {
  build(b) {
    const spots: Array<readonly [number, number, string]> = [[-93, -55, '#d9a21b'], [-46, -47, '#c8502a'], [21, -63, '#d9a21b'], [105, -50, '#c8502a']];
    for (const [x, z, color] of spots) b.at({ x, y: 1.6, z }, () => crane(b, color));
    const hull: Vec2[] = [[-38, -5], [22, -7], [40, 0], [22, 7], [-38, 5]];
    b.at({ x: 62, z: -28, ry: -0.14 }, () => {
      b.mat('metal-painted', '#8e2f27').extrude(hull, 3.4, { y: -0.6 });
      b.mat('metal-painted', '#20303f').extrude(hull, 2.8, { y: 2.8 });
      b.mat('metal-painted', '#e8e6e0').box(14, 4, 9, { x: -28, y: 5.6 }).box(9, 2.6, 7, { x: -28, y: 9.6 });
      b.mat('metal-painted', '#c8502a').cylinder(1.4, 4, { x: -33, y: 12.2, segments: 12 });
      b.collideBox(76, 6, 12);
    });
    b.at({ x: -70, y: 1.6, z: -80 }, () => {
      b.mat('brick').cylinder(2.2, 37.6, { top: 1.4, y: -1.6, segments: 14 }).collideCylinder(2.2, 36);
      b.mat('limestone').cylinder(1.8, 0.8, { y: 35.6, segments: 14 });
    });
  },
} satisfies LandmarkBuilder;
