import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';

/**
 * The eight madrasas of the Sahn-ı Seman, four on either side of the Fatih Mosque. Positions and sizes are the map buildings
 * (r7531137-39, r4465521-24); origin and heading are those of the mosque, so each madrasa turns its door towards it.
 */
const HEADING = (323 * Math.PI) / 180, ORIGIN = [41.019597, 28.949912] as const;
/** lat, lon, length along the mosque axis, depth. */
const ROWS: ReadonlyArray<readonly [number, number, number, number]> = [
  [41.020966, 28.950308, 48, 35], [41.020597, 28.950663, 45, 35], [41.020221, 28.951101, 45, 35], [41.019805, 28.951483, 45, 36],
  [41.018495, 28.949214, 44, 34], [41.018944, 28.948796, 50, 34], [41.019268, 28.948466, 36, 34], [41.019673, 28.948076, 44, 35],
];

function local(lat: number, lon: number): [number, number] {
  const n = (lat - ORIGIN[0]) * 111_320, e = (lon - ORIGIN[1]) * 84_000, s = Math.sin(HEADING), c = Math.cos(HEADING);
  return [e * c - n * s, -(e * s + n * c)];
}

const H = 5.2, WING = 6.5;

/** One madrasa: cells with a small dome each round a cloister, the classroom under the large dome at the back, the door towards -Z. */
function madrasa(b: ModelBuilderApi, w: number, d: number): void {
  const wings: ReadonlyArray<readonly [number, number, number, number]> = [
    [0, -d / 2 + WING / 2, w, WING], [0, d / 2 - WING / 2, w, WING],
    [-w / 2 + WING / 2, 0, WING, d - 2 * WING], [w / 2 - WING / 2, 0, WING, d - 2 * WING],
  ];
  for (const [x, z, ww, dd] of wings) {
    b.mat('limestone', '#d5c8ad').box(ww, H, dd, { x, z });
    b.collideBox(ww, H, dd, { x, z });
    if (b.lod === 2) continue;
    b.mat('limestone-pale').box(ww + 0.5, 0.35, dd + 0.5, { x, z, y: H - 0.15 });
  }
  if (b.lod === 2) { b.mat('lead').box(w * 0.9, 1.4, d * 0.9, { y: H - 1.3 }); b.box(9, H + 6.6, 9, { z: d / 2 - 4 }); return; }
  const cells: [number, number][] = [];
  const nx = Math.round((w - WING) / 5.4), nz = Math.round((d - WING) / 5.4);
  for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) cells.push([-w / 2 + WING / 2 + (i * (w - WING)) / nx, s * (d / 2 - WING / 2)]);
  for (let k = 1; k < nz; k++) for (const s of [-1, 1]) cells.push([s * (w / 2 - WING / 2), -d / 2 + WING / 2 + (k * (d - WING)) / nz]);
  for (const [x, z] of cells) {
    b.mat('lead').dome(2.1, { x, z, y: H + 0.2, rise: 1.6, segments: b.detail ? 10 : 6 });
    if (b.detail) b.mat('limestone', '#c9bb9d').box(0.8, 1.9, 0.8, { x: x + 1.9, z: z + 1.9, y: H });
  }
  // Windows of the cells on the outer walls and the door.
  if (b.detail) for (const s of [-1, 1]) {
    for (let i = 0; i <= nx; i++) b.mat('glass-dark').box(1.1, 1.7, 0.1, { x: -w / 2 + WING / 2 + (i * (w - WING)) / nx, y: 1.3, z: s * (d / 2 + 0.03) });
    for (let k = 1; k < nz; k++) b.box(0.1, 1.7, 1.1, { x: s * (w / 2 + 0.03), y: 1.3, z: -d / 2 + WING / 2 + (k * (d - WING)) / nz });
  }
  b.mat('marble').box(4.2, H + 1.2, 1.2, { z: -d / 2 });
  b.mat('wood-dark').box(1.8, 3, 0.1, { z: -d / 2 - 0.62 });
  // The classroom.
  b.mat('limestone', '#d5c8ad').box(9.6, H + 3, 9.6, { z: d / 2 - 4 });
  b.mat('lead').dome(4.6, { y: H + 3, z: d / 2 - 4, rise: 3.6, segments: b.detail ? 18 : 8 });
}

export default {
  build(b) {
    for (const [lat, lon, width, depth] of ROWS) {
      const [x, z] = local(lat, lon);
      b.at({ x, z, ry: x > 0 ? Math.PI / 2 : -Math.PI / 2 }, () => madrasa(b, width - 1, depth - 1));
    }
  },
} satisfies LandmarkBuilder;
