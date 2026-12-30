/** The bridge over the campus road, seen from below and from both ramps. Frame of `cut.ts`: x east, y above the sea, z south of its middle. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { textWidth } from '@kit/model/index.ts';
import { shade } from '@kit/plants/growth.ts';
import { disc, stroke } from '@kit/props/street/shapes.ts';
import { EAST, MOUTH, RAISED, road, WEST } from './cut.ts';
import { meshFence } from './fittings.ts';
import { graffito } from './graffito.ts';
import { castWall, type Ground, ribbon } from './laid.ts';

/** Underside of the slab at the north and south mouth, of the edge beam and its top; how far the beam hangs out over the mouth. */
const CEILING = [5.02, 4.76] as const, BEAM = 5.2, TOP = 7.12, OUT = 1.5;
/** Name board: its ends, lower edge, height. */
const BOARD = { from: -6.65, to: 6.68, low: 5.01, high: 1.93 }, CONCRETE = '#a7a298', HAUNCH = 0.55, WING = 8.8;
const ceiling = (z: number): number => CEILING[0] + ((CEILING[1] - CEILING[0]) * (z + MOUTH)) / (2 * MOUTH);
const lane = (z: number): number => road(z) + RAISED;
/** Bed of the four tracks, which climb a little to the east and south. */
const bed = (x: number, z: number): number => 6.9 + 0.0085 * x + 0.0145 * z;

export function underBridge(b: ModelBuilderApi, floor: Ground): void {
  const low = 0.3, inside = 4.6 - low;
  if (b.lod === 2) b.mat('concrete', '#8d887d').box(2, 5, 25.8, { x: WEST - 1 }).box(2, 5, 25.8, { x: EAST + 1 });
  else for (const [x, ry] of [[WEST, -Math.PI / 2], [EAST, Math.PI / 2]] as const) b.at({ x, y: low, ry }, () => castWall(b, 2 * MOUTH, inside, { tint: '#ccc6b8', wet: 0.12, ties: true }));
  roofOver(b);
  for (const s of [-1, 1] as const) b.at({ ry: s < 0 ? 0 : Math.PI }, () => mouth(b, s));
  // Ballast between the tracks; it dives under the ground of the map on both sides.
  const across = [-19, -7, 7, 19];
  b.mat('gravel', '#8b8278');
  for (let i = 1; i < across.length; i++) ribbon(b, [[across[i - 1]!, bed(across[i - 1]!, 14.35), 14.35], [across[i - 1]!, bed(across[i - 1]!, -14.35), -14.35]], [[across[i]!, bed(across[i]!, 14.35), 14.35], [across[i]!, bed(across[i]!, -14.35), -14.35]]);
  floor.add([[-19, bed(-19, 14.4), 14.4], [-19, bed(-19, -14.4), -14.4]], [[19, bed(19, 14.4), 14.4], [19, bed(19, -14.4), -14.4]]);
  b.collideBox(1.4, 5, 2 * MOUTH, { x: WEST - 0.7 }).collideBox(1.4, 5, 2 * MOUTH, { x: EAST + 0.7 }).collideBox(13.3, 1.6, 2 * (MOUTH + OUT), { y: 5.06 });
  if (!b.detail) return;
  b.mat('concrete');
  graffito(b, (u, v, d) => { const z = -6.7 - u; return [WEST + 0.008 + d, lane(z) + 0.34 + v * 0.88, z]; });
  // Somebody was here with a white can.
  b.at({ x: WEST + 0.008, y: lane(4) + 1.5, z: 4, ry: -Math.PI / 2 }, () => { b.mat('white', '#dcdcd8'); for (const p of [[[-0.9, 0.1], [-0.7, 0.8], [-0.45, 0.15]], [[-0.25, 0.75], [-0.3, 0.1], [0.05, 0.12]], [[0.2, 0.1], [0.45, 0.85], [0.6, 0.3], [0.95, 0.9]]] as Vec2[][]) stroke(b, p, 0.035, 0); });
  pipes(b);
}

/** Slab with a slanted corner along both walls, stained where water comes through. */
function roofOver(b: ModelBuilderApi): void {
  const n = b.detail ? 6 : 1, z = (i: number): number => -MOUTH + (2 * MOUTH * i) / n, [w, e] = [WEST + 0.5, EAST - 0.5];
  for (let i = 0; i < n; i++) {
    const [p, q] = [z(i), z(i + 1)], [a, c] = [ceiling(p), ceiling(q)], columns = b.detail ? 4 : 1;
    for (let k = 0; k < columns; k++) {
      const [x0, x1] = [w + ((e - w) * k) / columns, w + ((e - w) * (k + 1)) / columns];
      b.mat('concrete', shade('#bdb5a5', b.detail ? b.random(0.84, 1.04) : 0.92)).quad([x0, a, p], [x1, a, p], [x1, c, q], [x0, c, q]);
    }
    b.mat('concrete', shade('#aea696', b.detail ? b.random(0.8, 1.02) : 0.9)).quad([WEST, a - HAUNCH, p], [w, a, p], [w, c, q], [WEST, c - HAUNCH, q]).quad([e, a, p], [EAST, a - HAUNCH, p], [EAST, c - HAUNCH, q], [e, c, q]);
  }
  if (!b.detail) return;
  // Dark veins that branch: rust and soot that the water has carried.
  const vein = (x: number, z0: number, dx: number, dz: number, wide: number, left: number): void => {
    for (let i = 0; i < left; i++) {
      const nx = Math.min(e - 0.2, Math.max(w + 0.2, x + dx * b.random(0.5, 1.4) + b.random(-0.25, 0.25))), nz = Math.min(MOUTH - 0.2, Math.max(-MOUTH + 0.2, z0 + dz * b.random(0.5, 1.4) + b.random(-0.2, 0.2))), l = Math.hypot(nx - x, nz - z0) || 1, t = wide * b.random(0.6, 1.9), [u, v] = [((nz - z0) / l) * t, (-(nx - x) / l) * t], y = (zz: number): number => ceiling(zz) - 0.006;
      b.quad([x - u, y(z0), z0 - v], [x + u, y(z0), z0 + v], [nx + u, y(nz), nz + v], [nx - u, y(nz), nz - v]);
      if (i % 3 === 1 && wide > 0.035) vein(nx, nz, dz * 0.9, -dx * 0.6, wide * 0.6, 3);
      [x, z0] = [nx, nz];
    }
  };
  b.mat('concrete-dark', '#39322b');
  for (const [x, zz, dx, dz, wide, left] of [[-4.6, -11.5, 0.5, 1.1, 0.1, 9], [-1.2, -12, 0.7, 0.8, 0.07, 9], [2.4, -11.8, -0.25, 1.2, 0.08, 11], [4.8, -6, -0.7, 0.6, 0.06, 8], [-3.5, 2, 0.9, 0.7, 0.07, 9], [1, 3.5, 0.6, 0.9, 0.06, 8], [-5, -9, 1.2, 0.25, 0.09, 8], [-2, -10.4, 1.3, -0.1, 0.05, 6], [-4.8, -5.5, 1.1, 0.2, 0.06, 7], [0.5, -7.5, 1.2, 0.3, 0.05, 6]] as const) vein(x, zz, dx, dz, wide, left);
}

/** What one sees from a ramp. Drawn for the north side; `s` = 1 turns it to the south, where east and west change places. */
function mouth(b: ModelBuilderApi, s: -1 | 1): void {
  const face = -MOUTH, front = face - OUT, [left, right] = s < 0 ? [WEST, EAST] : [-EAST, -WEST], [from, to] = s < 0 ? [BOARD.from, BOARD.to] : [-BOARD.to, -BOARD.from], wide = to - from, mid = (from + to) / 2, y0 = 0.35;
  // Ends of the tunnel walls, then the wing walls, which are dark with rain.
  for (const [x, out] of [[left, -1], [right, 1]] as const) {
    if (b.lod < 2) b.at({ x: x + out * 0.475, y: y0, z: face }, () => castWall(b, 0.95, BEAM - y0, { tint: '#b0aba1', wet: 0.3 }));
    b.at({ x: x + out * (0.95 + WING / 2), y: 1, z: face - 0.2 }, () => { castWall(b, WING, TOP - 1, { tint: '#8f897e', wet: 1 }); b.mat('concrete', '#8a8479').box(WING, 0.02, 0.5, { y: TOP - 1, z: 0.25 }); });
    if (b.detail) b.mat('concrete', '#bdb9b0').box(0.09, BEAM + 1.7 - y0, 0.03, { x: x + out * 0.99, y: y0, z: face - 0.21 });
    b.collideBox(WING, TOP - 1, 0.6, { x: x + out * (0.95 + WING / 2), y: 1, z: face + 0.1 });
    b.at({ x: x + out * (0.95 + WING / 2), y: TOP, z: face - 0.05 }, () => meshFence(b, WING - 0.2));
  }
  const slab = s < 0 ? CEILING[0] : CEILING[1];
  b.mat('concrete', shade(CONCRETE, 0.8)).quad([right, slab, face], [left, slab, face], [left, BEAM, face], [right, BEAM, face]);
  b.mat('concrete', shade(CONCRETE, 0.84)).box(wide, TOP - BEAM, OUT, { x: mid, y: BEAM, z: face - OUT / 2 });
  b.at({ x: mid, y: TOP, z: front + 0.18 }, () => meshFence(b, wide - 0.1));
  b.at({ x: mid, y: BOARD.low, z: front - 0.02 }, () => board(b, wide));
}

/** White board with the name of the university, a warning edge and the height one may be. Its left end lies at -`wide` / 2 as seen by the reader. */
function board(b: ModelBuilderApi, wide: number): void {
  b.mat('metal-painted', '#dcdee0').box(wide, BOARD.high, 0.15, { z: -0.075 });
  if (b.lod === 2) return void b.mat('metal-painted', '#4a5277').box(9.2, 0.45, 0.02, { y: 0.85, z: -0.16 });
  const n = 20, w = wide / n, z = -0.154;
  b.mat('metal-painted', '#dccb94').quad([wide / 2, 0.005, z], [-wide / 2, 0.005, z], [-wide / 2, 0.165, z], [wide / 2, 0.165, z]);
  b.mat('metal-painted', '#22253a');
  for (let i = 0; i < n; i++) { const x = wide / 2 - i * w; b.quad([x, 0.005, z - 0.003], [x - w / 2, 0.005, z - 0.003], [x - w / 2 - (i < n - 1 ? 0.13 : 0), 0.165, z - 0.003], [x - 0.13, 0.165, z - 0.003]); }
  const name = 'GEBZE TEKNİK ÜNİVERSİTESİ', size = 0.58, k = 9.3 / textWidth(name, size);
  // The reader's left is +x here. The emblem behind the name is left out.
  b.at({ x: wide / 2 - 1.34 - 4.65, y: 0.79, z: -0.15, s: [k, 1, 1] }, () => b.mat('metal-painted', '#26336f').text(name, size, { depth: b.detail ? 0.04 : 0.01, weight: 0.2 }));
  b.at({ x: wide / 2 - 6.37, y: 0.35, z: -0.17 }, () => {
    b.mat('plastic', '#b0262b');
    disc(b, 0, 0, 0.3, 0, b.detail ? 24 : 8);
    b.mat('plastic', '#ecebe5');
    disc(b, 0, 0, 0.23, -0.004, b.detail ? 24 : 8);
    if (b.detail) b.sign('3,60 m', 0.42, 0.24, { y: -0.12, z: -0.014, background: '#ecebe5', color: '#1b1d20', glow: 0 });
  });
}

/** Cable tray, tube lamps on slanted arms and the pipe that comes down at the end of the wall. */
function pipes(b: ModelBuilderApi): void {
  const y = (z: number): number => ceiling(z) - HAUNCH - 0.14;
  for (const [x, k] of [[WEST, 1], [EAST, -1]] as const) {
    b.mat('metal-painted', '#5d6163').tube([[x + 0.07 * k, y(-MOUTH), -MOUTH + 0.05], [x + 0.07 * k, y(MOUTH), MOUTH - 0.05]], 0.045, { segments: 4 });
    for (const z of [-10.4, -3, 4.4, 11]) {
      const a: Vec3 = [x + 0.06 * k, y(z) - 0.02, z], c: Vec3 = [x + 1.35 * k, y(z) + 0.42, z - 0.35];
      b.mat('metal-painted', '#4c4f51').tube([a, c], 0.02, { segments: 5 });
      const at = (t: number, d: number): Vec3 => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - d, a[2] + (c[2] - a[2]) * t];
      b.mat('lamp', '#f2f4f2').tube([at(0.22, 0.05), at(0.98, 0.05)], 0.035, { segments: 6 });
      if (z === -3 || z === 4.4) b.light([x + 1 * k, y(z) + 0.1, z], { color: '#eef2f0', intensity: 90, range: 11, when: 'night' });
    }
  }
  b.mat('metal-painted', '#7d8283').box(0.16, 0.24, 0.1, { x: WEST + 0.06, y: y(-10.4) - 0.3, z: -11.4 });
  b.mat('steel', '#9aa0a2').tube([[WEST + 0.04, y(-12.8), -12.8], [WEST - 0.1, y(-12.8), -12.94], [WEST - 0.52, y(-12.8), -12.95], [WEST - 0.62, y(-12.8) - 0.12, -12.95], [WEST - 0.62, 1.2, -12.95]], 0.04, { segments: 5 });
}
