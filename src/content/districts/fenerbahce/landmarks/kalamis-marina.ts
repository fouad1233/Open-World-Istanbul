import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/** Pontoons of the map as [from, to], in pixels of the measuring picture (1.2 px per metre, middle = origin). */
const PONTOONS: ReadonlyArray<readonly [number, number, number, number]> = [
  [409, 365, 456, 548], [504, 327, 558, 516], [552, 310, 605, 505], [582, 305, 630, 488],
  [399, 272, 410, 308], [444, 260, 456, 294], [489, 248, 499, 276], [303, 775, 436, 727], [356, 820, 474, 778],
];

const HULL: ReadonlyArray<readonly [number, number]> = [[0, -5], [1.1, -2.4], [1.5, 0.6], [1.25, 4], [-1.25, 4], [-1.5, 0.6], [-1.1, -2.4]];

/** A moored sailing boat of 9 m, bow to −Z, sails furled: cheap, there are over a hundred. */
function boat(b: ModelBuilderApi, hull: string): void {
  if (b.lod === 2) return void b.mat('plastic', hull).box(2.6, 1, 8);
  b.mat('plastic', hull).extrude(HULL.map(([x, z]) => [x, z] as [number, number]), 1.1, {});
  b.mat('plastic', '#f4f2ec').box(1.8, 0.55, 3.4, { y: 1.1, z: 0.3 });
  b.mat('metal-painted', '#d7dade').cylinder(0.08, 11.5, { y: 1.1, z: -0.9, segments: 5 });
  b.mat('fabric', '#1f3a6e').box(0.28, 0.3, 3.8, { y: 2.5, z: 1.05 });
  if (b.detail) b.mat('window').box(1.84, 0.18, 2, { y: 1.35, z: 0.3 });
}

/** The yachts of Kalamış, stern to the pontoons on both sides. Only the boats: quays and pontoons come from the map. */
export default {
  build(b) {
    const fleets: { x: number; z: number; ry: number; s: number }[][] = [[], [], []];
    for (const [px, py, qx, qy] of PONTOONS) {
      const x = (px - 450) / 1.2, z = (py - 450) / 1.2, dx = (qx - px) / 1.2, dz = (qy - py) / 1.2, len = Math.hypot(dx, dz);
      const ux = dx / len, uz = dz / len;
      for (let at = 4; at < len - 3; at += 7.2) for (const side of [-1, 1]) {
        if (b.random() < 0.2) continue;
        // the bow points away from the pontoon
        const nx = -uz * side, nz = ux * side, s = 0.75 + b.random() * 0.45, out = 1.2 + 4.4 * s;
        fleets[Math.floor(b.random() * 3)]!.push({ x: x + ux * at + nx * out, z: z + uz * at + nz * out, ry: Math.atan2(-nx, -nz), s });
      }
    }
    fleets.forEach((fleet, i) => b.instances(b.lod === 2 ? fleet.filter((_, n) => n % 2 === 0) : fleet, (one) => boat(one, ['#f4f2ec', '#1b2a4a', '#e8e4da'][i]!)));
    // on the horizon only a few masts
    if (b.lod === 2) for (const at of fleets[0]!.filter((_, n) => n % 6 === 0)) b.mat('plastic', '#dfe3e6').box(0.25, 12.5 * at.s, 0.25, { x: at.x, z: at.z });
  },
} satisfies LandmarkBuilder;
