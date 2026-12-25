/** A kilim that flies: rippled cloth with a woven pattern, fringes, floor cushions and a tray of tea. */
import type { ModelBuilderApi, SeatDef, Vec3 } from '@contracts';
import { hidden, strut } from '@kit/aircraft/index.ts';

const W = 2.3, L = 3.4;
/** Knots of the pattern across and along; the near model has one quad per knot. */
const NX = 45, NZ = 67;
const THICK = 0.022;

/** Height of the cloth: a wave that runs from front to back and grows towards the tail, the front edge rolled up. */
export function ripple(x: number, z: number): number {
  const t = z / L + 0.5, lip = Math.max(0, 0.16 - t) / 0.16;
  return 0.19 + Math.sin(z * 3.6 + 0.5 + x * 0.5) * (0.045 + 0.085 * t * t) + Math.sin(x * 3.1 + z * 1.7) * 0.016 * (0.4 + Math.abs(x)) + lip * lip * 0.26;
}

interface Palette { field: string; dark: string; cream: string; gold: string; cool: string }
const PALETTES: Record<string, Palette> = {
  red: { field: '#a3241f', dark: '#1c2448', cream: '#eadcb8', gold: '#d8962a', cool: '#1f7f7a' },
  blue: { field: '#1f3a6e', dark: '#141a2e', cream: '#eadcb8', gold: '#c8452c', cool: '#3f9b8e' },
  green: { field: '#1f6b52', dark: '#14322a', cream: '#efe2bd', gold: '#d8a12a', cool: '#a3341f' },
};

/** Colour of knot (i, j): borders of saw teeth, three stepped medallions, hooked diamonds between them. */
export function knot(i: number, j: number, p: Palette): string {
  const edge = Math.min(i, NX - 1 - i, j, NZ - 1 - j), along = i === edge || NX - 1 - i === edge ? j : i;
  if (edge < 2) return p.dark;
  if (edge < 6) return Math.abs((along % 8) - 4) > edge - 2 ? p.field : p.cream;
  if (edge === 6) return p.gold;
  if (edge === 7) return p.dark;
  const x = Math.abs(i - (NX - 1) / 2);
  for (const c of [15, 33, 51]) {
    const dz = Math.abs(j - c), d = Math.floor((x * 0.95 + dz) / 2) * 2;
    if (d < 4) return p.gold;
    if (d < 6) return p.dark;
    if (d < 10) return p.cream;
    if (d < 12) return p.cool;
    if (d < 14) return dz > x ? p.dark : p.field;
    // Hooks at the four points.
    if (d < 17 && (x < 2 || dz < 2)) return p.cream;
  }
  const corner = Math.abs(x - 11) + Math.abs(Math.abs(j - 33) - 9);
  if (corner < 2) return p.cream;
  if (corner < 4) return p.cool;
  return p.field;
}

function cloth(b: ModelBuilderApi, p: Palette): void {
  const nx = b.detail ? NX : b.lod === 1 ? 15 : 5, nz = b.detail ? NZ : b.lod === 1 ? 22 : 9;
  const at = (u: number, v: number, lower = 0): Vec3 => {
    const x = (u - 0.5) * W, z = (v - 0.5) * L;
    return [x, ripple(x, z) - lower, z];
  };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const [u, v, u1, v1] = [i / nx, j / nz, (i + 1) / nx, (j + 1) / nz];
    b.mat('fabric', knot(Math.floor((u + u1) * 0.5 * NX), Math.floor((v + v1) * 0.5 * NZ), p)).polygon([at(u, v), at(u, v1), at(u1, v1), at(u1, v)]);
  }
  // Underside: the back of a kilim shows the same pattern, paler; far away it is one colour.
  const bx = b.detail ? 15 : 5, bz = b.detail ? 34 : 9;
  for (let i = 0; i < bx; i++) for (let j = 0; j < bz; j++) {
    const [u, v, u1, v1] = [i / bx, j / bz, (i + 1) / bx, (j + 1) / bz];
    b.mat('fabric', knot(Math.floor((u + u1) * 0.5 * NX), Math.floor((v + v1) * 0.5 * NZ), p)).polygon([at(u, v, THICK), at(u1, v, THICK), at(u1, v1, THICK), at(u, v1, THICK)]);
  }
  b.mat('fabric', p.dark);
  for (let j = 0; j < bz; j++) {
    const [v, v1] = [j / bz, (j + 1) / bz];
    b.polygon([at(1, v), at(1, v1), at(1, v1, THICK), at(1, v, THICK)]).polygon([at(0, v1), at(0, v), at(0, v, THICK), at(0, v1, THICK)]);
  }
  for (let i = 0; i < bx; i++) {
    const [u, u1] = [i / bx, (i + 1) / bx];
    b.polygon([at(u1, 0), at(u1, 0, THICK), at(u, 0, THICK), at(u, 0)]).polygon([at(u, 1), at(u, 1, THICK), at(u1, 1, THICK), at(u1, 1)]);
  }
}

/** Knotted fringes at both ends, blown back by the flight. */
function fringes(b: ModelBuilderApi, p: Palette): void {
  if (b.lod === 2) return;
  const n = b.detail ? 38 : 10, r = b.detail ? 0.008 : 0.02;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * (W - 0.04), wob = Math.sin(i * 2.7) * 0.025;
    for (const end of [-1, 1]) {
      const z = (end * L) / 2, y = ripple(x, z) - THICK / 2;
      const mid: Vec3 = [x + wob, y - (end < 0 ? 0.03 : 0.035), z + end * 0.09], tip: Vec3 = [x - wob, y - (end < 0 ? 0.07 : 0.02), z + end * (0.18 + wob)];
      b.mat('fabric', p.cream);
      strut(b, [x, y, z], mid, r, r, { segments: 3 });
      strut(b, mid, tip, r * 1.3, r * 0.3, { segments: 3 });
      if (b.detail && i % 2 === 0) b.mat('fabric', p.gold).sphere(0.018, { x: mid[0], y: mid[1] - 0.018, z: mid[2], segments: 6 });
    }
  }
}

const SEAT_Z = [-0.35, 0.65] as const;
export const SEATS: readonly SeatDef[] = SEAT_Z.map((z, i): SeatDef => ({
  id: i ? 'passenger.1' : 'driver', role: i ? 'passenger' : 'driver', position: [0, ripple(0, z) + 0.26, z], entry: [1.7, 0, z], pose: i ? 'sit-ride' : 'sit-drive',
}));

/** A square floor cushion (minder) on a flat mattress: piping, a woven diamond and a tassel at each corner. */
function cushion(b: ModelBuilderApi, p: Palette): void {
  b.mat('fabric', p.dark).box(0.82, 0.09, 0.76, { round: b.detail ? 0.035 : 0 });
  b.mat('fabric', p.field).box(0.66, 0.19, 0.6, { y: 0.075, round: b.detail ? 0.085 : 0.04 });
  if (!b.detail) return;
  // Flat diamonds on top, one inside the other.
  for (const [size, colour, y] of [[0.27, p.cream, 0.256], [0.19, p.cool, 0.26], [0.09, p.gold, 0.264]] as const) b.mat('fabric', colour).box(size, 0.012, size, { y, ry: Math.PI / 4 });
  b.mat('fabric', p.gold).box(0.668, 0.022, 0.608, { y: 0.158, round: 0.008 });
  for (const x of [-0.31, 0.31]) for (const z of [-0.28, 0.28]) {
    strut(b.mat('fabric', p.cream), [x, 0.17, z], [x * 1.16, 0.1, z * 1.16], 0.012, 0.03, { segments: 6 });
    b.mat('fabric', p.gold).sphere(0.024, { x, y: 0.172, z, segments: 6 });
  }
}

function furniture(b: ModelBuilderApi, p: Palette): void {
  if (b.lod === 2) return;
  const n = b.detail ? 18 : 8;
  for (const [i, z] of SEAT_Z.entries()) {
    const y = ripple(0, z) - 0.03;
    b.at({ y, z, ry: i ? -0.09 : 0.06 }, (c) => cushion(c, p));
  }
  // Bolster behind the passenger.
  b.at({ y: ripple(0, 1.2) + 0.12, z: 1.2, rz: Math.PI / 2 }, (c) => c.mat('fabric', p.field).cylinder(0.14, 1.1, { y: -0.55, segments: n }).mat('fabric', p.gold).cylinder(0.145, 0.07, { y: -0.4, segments: n, caps: false }).cylinder(0.145, 0.07, { y: 0.33, segments: n, caps: false }));
}

/** Tea on a copper tray, a brass lamp at the bow and a nazar bead against envious pigeons. */
function things(b: ModelBuilderApi): void {
  if (!b.detail) return;
  const tx = 0.66, tz = 0.15, ty = ripple(tx, tz) + 0.012;
  b.mat('steel', '#b8763c').cylinder(0.24, 0.02, { x: tx, y: ty, z: tz, segments: 20 }).torus(0.24, 0.012, { x: tx, y: ty + 0.02, z: tz, segments: 20 });
  for (const [dx, dz] of [[-0.08, -0.05], [0.09, 0.06]] as const) {
    const g = { x: tx + dx, z: tz + dz, segments: 12 };
    b.mat('chrome').cylinder(0.048, 0.008, { ...g, y: ty + 0.02 });
    b.mat('glass-lit', '#a8380f').lathe([[0, 0], [0.026, 0.004], [0.022, 0.032], [0.019, 0.045], [0.028, 0.075], [0, 0.078]], { ...g, y: ty + 0.028 });
    b.mat('glass').lathe([[0.029, 0.072], [0.032, 0.1]], { ...g, y: ty + 0.028, caps: false });
  }
  const lz = -1.05, ly = ripple(0.55, lz);
  b.mat('steel', '#c9a23f').lathe([[0, 0], [0.07, 0.005], [0.035, 0.035], [0.11, 0.08], [0.12, 0.11], [0.05, 0.15], [0.02, 0.19], [0, 0.2]], { x: 0.55, y: ly, z: lz, segments: 14 });
  strut(b, [0.55, ly + 0.09, lz - 0.09], [0.55, ly + 0.16, lz - 0.28], 0.03, 0.012, { segments: 8 });
  b.at({ x: 0.55, y: ly + 0.1, z: lz + 0.14, rz: Math.PI / 2 }, (c) => c.torus(0.05, 0.012, { segments: 10 }));
  b.mat('led-amber').sphere(0.022, { x: 0.55, y: ly + 0.18, z: lz - 0.29, segments: 8 });
  const nz = -L / 2 + 0.34, ny = ripple(-0.8, nz) + 0.008;
  for (const [r, colour, h] of [[0.09, '#14308f', 0.012], [0.062, '#f4f2ea', 0.016], [0.042, '#5ab4e8', 0.02], [0.018, '#10131a', 0.024]] as const) b.mat('plastic', colour).cylinder(r, h, { x: -0.8, y: ny, z: nz, segments: 16 });
}

/** Sparks that circle below while the carpet flies; hidden in the pivot the game turns. */
function sparks(b: ModelBuilderApi): void {
  if (!b.detail) return;
  b.node('rotor.main', [0, 0.1, 0], (c) => {
    c.mat('fabric', '#1c2448').box(0.02, 0.01, 0.02);
    hidden(c, 'rotor.main.blur', [0, 0, 0], (s) => {
      for (let i = 0; i < 40; i++) {
        const a = i * 2.4, r = 0.45 + (i % 7) * 0.17, size = 0.03 + (i % 3) * 0.012;
        s.mat(i % 4 ? 'led-amber' : 'led-white').box(size, size * 2, size, { x: Math.cos(a) * r, y: -0.2 - (i % 5) * 0.09, z: Math.sin(a) * r, ry: a });
      }
    });
  });
}

export function flyingCarpet(b: ModelBuilderApi, livery?: string): void {
  const p = PALETTES[livery ?? ''] ?? PALETTES.red!;
  cloth(b, p);
  fringes(b, p);
  furniture(b, p);
  things(b);
  sparks(b);
  // The brass lamp lights the riders at night.
  b.light([0.55, ripple(0.55, -1.05) + 0.45, -1.2], { color: '#ffb45a', intensity: 14, range: 7 });
  b.anchor('seat.driver', SEATS[0]!.position);
  b.collideBox(W, 0.14, L, { y: 0 });
}
