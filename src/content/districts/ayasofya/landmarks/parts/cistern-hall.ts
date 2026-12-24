import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';

/**
 * The hall of the cistern: 138 x 64.6 m, 28 x 12 columns, 9 m high. Local frame of the entrance house: +X runs along the hall to the
 * south-east, +Z away from the street. The hall lies under the ground to the west of the house.
 */
export const COLS = 28, ROWS = 12, PX = 138 / (COLS + 1), PZ = 64.6 / (ROWS + 1), X0 = -122, Z0 = -4;
export const FLOOR = -13.6, WATER = FLOOR + 0.35, DECK = FLOOR + 0.85;
const SPRING = FLOOR + 7.6, RISE = 1.75, WIDE = 2.6;

/** Middle of a bay. */
export const bayX = (i: number): number => X0 + (i + 0.5) * PX;
export const bayZ = (k: number): number => Z0 + (k + 0.5) * PZ;

/** Walkway in bays: along the third aisle, across at the far end, back along the ninth, across near the entrance. */
const LOOP = { near: 26, far: 2, a: 2, b: 9 } as const;
export const SPAWN: Vec3 = [bayX(27) - 1.4, DECK + 0.03, bayZ(LOOP.a)], EXIT: Vec3 = [bayX(28) - 2.2, DECK, bayZ(LOOP.a)];
export const MEDUSA: readonly Vec3[] = [[bayX(1) - PX / 2, DECK, bayZ(LOOP.b) + PZ / 2], [bayX(1) - PX / 2, DECK, bayZ(LOOP.b) - PZ / 2]];
export const TEARS: Vec3 = [X0 + 20 * PX, DECK, bayZ(LOOP.a) - PZ / 2], COINS: Vec3 = [bayX(12), DECK, bayZ(LOOP.a) + WIDE / 2];

function column(b: ModelBuilderApi, plain: boolean): void {
  const n = b.lod ? 6 : 8, h = SPRING - FLOOR;
  b.mat('marble', '#c9bfae').box(1.05, 0.55, 1.05, { skip: 'b' }).cylinder(0.43, h - 1.9, { y: 0.55, top: 0.38, segments: n, caps: false });
  // Capital: leaves flare out to a square block, brick starts above it.
  const y = h - 1.35;
  b.box(0.92, 0.12, 0.92, { y: y - 0.08 });
  if (plain) b.cylinder(0.42, 0.75, { y, top: 0.72, segments: 4, flat: true, caps: false });
  else b.lathe([[0.4, y], [0.5, y + 0.22], [0.44, y + 0.3], [0.6, y + 0.5], [0.52, y + 0.56], [0.72, y + 0.78]], { segments: n, caps: false, flat: true });
  b.box(1.1, 0.55, 1.1, { y: y + 0.76, skip: 't' });
}

/** What the still water shows of a column: the same shape hanging down from y = 0, darker. */
function sunkColumn(b: ModelBuilderApi): void {
  const h = SPRING - WATER;
  b.mat('marble', '#66736b').cylinder(0.38, h - 1.3, { y: 1.3 - h, top: 0.43, segments: 6, caps: false }).cylinder(0.72, 0.8, { y: 0.5 - h, top: 0.42, segments: 6, flat: true, caps: false }).box(1.1, 0.55, 1.1, { y: -h, skip: 'b' });
}

/** Groin vault over one bay, seen from below; `side` -1: its mirror image in the water, seen from above. */
function vault(b: ModelBuilderApi, side: 1 | -1 = 1): void {
  const n = side > 0 ? 6 : 4, at = (i: number): number => -Math.cos((Math.PI * i) / n);
  const h = (u: number, v: number): number => RISE * Math.sqrt(Math.max(0, 1 - Math.min(u * u, v * v)));
  const p = (i: number, k: number): Vec3 => [(at(i) * PX) / 2, side * h(at(i), at(k)), (at(k) * PZ) / 2];
  b.mat('brick-byzantine', side > 0 ? '#b98a6c' : '#544a3a');
  const tri = (o: Vec3, q: Vec3, r: Vec3): void => void (side > 0 ? b.tri(o, q, r) : b.tri(o, r, q));
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const [a, c, d, e] = [p(i, k), p(i + 1, k), p(i + 1, k + 1), p(i, k + 1)];
    if ((i < n / 2) === (k < n / 2)) { tri(a, c, d); tri(a, d, e); }
    else { tri(a, c, e); tri(c, d, e); }
  }
}

/** Deck from one point to another, with a railing and a line of light at each edge. */
function deck(b: ModelBuilderApi, from: Vec2, to: Vec2, gaps: ReadonlyArray<{ side: 1 | -1; at: number; w: number }> = []): void {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]], len = Math.hypot(dx, dz);
  b.at({ x: (from[0] + to[0]) / 2, y: DECK, z: (from[1] + to[1]) / 2, ry: Math.atan2(-dz, dx) }, () => {
    // The dark slab and the second line of light below are the reflection.
    b.mat('metal-painted', '#1d2522').box(len, 0.1, WIDE, { y: 2 * (WATER - DECK), skip: 'b' });
    b.mat('metal-painted', '#6a5f52').box(len, 0.16, WIDE, { y: -0.16 }).collideBox(len, 0.3, WIDE, { y: -0.3 });
    for (const side of [1, -1] as const) {
      // Pieces between the openings where another deck joins.
      const cuts = gaps.filter((g) => g.side === side).sort((p, q) => p.at - q.at), edges = [-len / 2, ...cuts.flatMap((g) => [g.at - g.w / 2, g.at + g.w / 2]), len / 2];
      for (let i = 0; i < edges.length; i += 2) {
        const l = edges[i + 1]! - edges[i]!, x = (edges[i + 1]! + edges[i]!) / 2, z = (side * WIDE) / 2 - side * 0.06;
        if (l < 0.3) continue;
        b.mat('led-amber').box(l, 0.04, 0.03, { x, y: -0.12, z: z + side * 0.08 }).box(l, 0.04, 0.03, { x, y: 2 * (WATER - DECK) + 0.1, z: z + side * 0.08 });
        b.mat('brass', '#6e5a3c').box(l, 0.05, 0.07, { x, y: 1, z }).box(l, 0.025, 0.025, { x, y: 0.52, z });
        const posts = Math.max(1, Math.round(l / 2.4));
        for (let q = 0; q <= posts; q++) b.box(0.04, 1, 0.04, { x: x - l / 2 + (l * q) / posts, z, skip: 'tb' });
        b.collideBox(l, 1.1, 0.12, { x, z });
      }
    }
  });
}

/** Head of a Gorgon carved on a block, chin on y = 0, face to −Z: broad cheeks, heavy lids, thick locks that end in snakes. */
function medusa(b: ModelBuilderApi): void {
  const stone = '#b9b8a4', dark = '#8d8e7a', deep = '#4c4e42';
  const ball = (x: number, y: number, z: number, r: number, s: Vec3, tint = stone, segments = 10): void => void b.mat('marble', tint).at({ x, y, z, s }, () => b.sphere(r, { segments }));
  b.mat('marble', dark).box(1.5, 1.5, 1.05, { z: 0.42, bevel: 0.1 });
  ball(0, 0.76, -0.1, 0.5, [1, 1.24, 0.86], stone, 20);
  ball(0, 0.27, -0.36, 0.16, [1.15, 0.8, 0.8]);
  for (const s of [-1, 1]) {
    ball(s * 0.25, 0.6, -0.36, 0.19, [1, 1.05, 0.75]);
    // Socket, eyeball, both lids, brow.
    ball(s * 0.2, 0.86, -0.485, 0.115, [1.35, 0.8, 0.5], deep);
    ball(s * 0.195, 0.855, -0.51, 0.08, [1.25, 0.85, 0.6]);
    ball(s * 0.195, 0.855, -0.553, 0.026, [1, 1, 0.5], deep, 6);
    const arc = (y: number, lift: number, z: number, r: number): void => void b.mat('marble', stone).tube([[s * 0.07, y - 0.02, z], [s * 0.16, y + lift, z - 0.025], [s * 0.27, y + lift * 0.8, z + 0.01], [s * 0.35, y - 0.03, z + 0.09]], r);
    arc(0.9, 0.035, -0.535, 0.024); arc(0.815, -0.02, -0.53, 0.018); arc(1.0, 0.045, -0.52, 0.045);
    ball(s * 0.055, 0.63, -0.565, 0.045, [1, 0.8, 1], stone, 6);
  }
  b.mat('marble', stone).tube([[0, 1.0, -0.51], [0, 0.85, -0.555], [0, 0.66, -0.63]], 0.055);
  ball(0, 0.65, -0.62, 0.062, [1.05, 0.85, 1], stone, 8);
  b.mat('marble', deep).box(0.27, 0.022, 0.05, { y: 0.475, z: -0.545 });
  b.mat('marble', stone).tube([[-0.16, 0.475, -0.51], [-0.06, 0.515, -0.565], [0, 0.5, -0.57], [0.06, 0.515, -0.565], [0.16, 0.475, -0.51]], 0.03).tube([[-0.14, 0.465, -0.51], [0, 0.435, -0.57], [0.14, 0.465, -0.51]], 0.034);
  // Two rows of locks: short curls on the forehead, long ones behind that coil outwards.
  for (let i = 0; i < 15; i++) {
    const a = -0.55 + (i / 14) * (Math.PI + 1.1), w = i % 2 ? 0.13 : -0.13;
    const q = (k: number, turn: number, z: number): Vec3 => [Math.cos(a + turn) * 0.6 * k, 0.78 + Math.sin(a + turn) * 0.68 * k, z];
    b.mat('marble', i % 2 ? stone : dark).tube([q(0.74, 0, -0.42), q(0.92, w, -0.46), q(1.1, -w, -0.36), q(1.24, w * 0.6, -0.24), q(1.2, w * 2, -0.2)], 0.085);
    if (a > 0.1 && a < Math.PI - 0.1) ball(...q(0.79, 0.1, -0.44), 0.085, [1, 1, 0.8], i % 2 ? dark : stone, 7);
  }
}

/** Everything under the street. Draw only at LOD 0. */
export function hall(b: ModelBuilderApi): void {
  const x1 = X0 + 138, z1 = Z0 + 64.6, h = SPRING + RISE + 0.5 - FLOOR;
  b.at({ x: (X0 + x1) / 2, z: (Z0 + z1) / 2 }, () => {
    b.collideBox(138, 0.4, 64.6, { y: FLOOR - 0.4 });
    for (let k = 0; k < 4; k++) {
      const len = k % 2 ? 64.6 : 138, off = k % 2 ? 69 : 32.3;
      b.at({ ry: (k * Math.PI) / 2 }, () => {
        b.mat('brick-byzantine', '#a87d63').quad([-len / 2, FLOOR, -off], [len / 2, FLOOR, -off], [len / 2, FLOOR + h, -off], [-len / 2, FLOOR + h, -off]);
        b.mat('brick-byzantine', '#3d4338').quad([-len / 2, WATER - h, -off], [len / 2, WATER - h, -off], [len / 2, WATER, -off], [-len / 2, WATER, -off]);
        b.collideBox(len, h, 0.6, { y: FLOOR, z: -off - 0.3 });
      });
    }
    // A lid keeps the daylight out above the vaults.
    b.mat('brick-old', '#5b463a').box(139, 0.3, 65.6, { y: FLOOR + h });
  });
  const columns = Array.from({ length: COLS * ROWS }, (_, i) => ({ x: X0 + ((i % COLS) + 1) * PX, y: FLOOR, z: Z0 + (Math.floor(i / COLS) + 1) * PZ }));
  const heads = MEDUSA.map(([x, , z]) => `${x.toFixed(1)},${z.toFixed(1)}`), free = columns.filter((c) => !heads.includes(`${c.x.toFixed(1)},${c.z.toFixed(1)}`));
  b.instances(free.filter((_, i) => i % 3 !== 1), (c) => column(c, false)).instances(free.filter((_, i) => i % 3 === 1), (c) => column(c, true));
  b.instances(Array.from({ length: (COLS + 1) * (ROWS + 1) }, (_, i) => ({ x: bayX(i % (COLS + 1)), y: SPRING, z: bayZ(Math.floor(i / (COLS + 1))) })), (v) => vault(v));

  // Still water is a mirror: the hall once more, upside down and darker. No pane of glass on top: glass takes no shadow, so the sun would light it down here.
  b.instances(columns.map((c) => ({ ...c, y: WATER })), sunkColumn);
  b.instances(Array.from({ length: (COLS + 1) * (ROWS + 1) }, (_, i) => ({ x: bayX(i % (COLS + 1)), y: 2 * WATER - SPRING, z: bayZ(Math.floor(i / (COLS + 1))) })), (v) => vault(v, -1));

  const [n, f, a, z] = [bayX(LOOP.near), bayX(LOOP.far), bayZ(LOOP.a), bayZ(LOOP.b)], end = bayX(28) + 2.2, half = WIDE / 2, west = bayX(1) - 1;
  const long = (n + f) / 2;
  deck(b, [f - half, a], [end, a], [{ side: 1, at: n - (f - half + end) / 2, w: WIDE }, { side: 1, at: half - (end - f + half) / 2, w: WIDE }]);
  deck(b, [n, a + half], [n, z - half]);
  deck(b, [f, a + half], [f, z - half]);
  deck(b, [west, z], [n + half, z], [{ side: -1, at: n - (west + n + half) / 2, w: WIDE }, { side: -1, at: f - (west + n + half) / 2, w: WIDE }]);
  b.collideBox(0.2, 1.2, WIDE, { x: f - half, y: DECK, z: a }).collideBox(0.2, 1.2, WIDE, { x: n + half, y: DECK, z }).collideBox(0.2, 1.2, WIDE, { x: west, y: DECK, z });
  // Steps up to the street and the door at their top, in the last bay.
  b.at({ x: end - 2, y: DECK, z: a, ry: Math.PI / 2 }, () => {
    b.mat('granite', '#8d857a').solid(() => b.stairs(2.2, 0.18, 0.3, 13));
    b.mat('wood-dark').box(1.5, 2.3, 0.1, { y: 2.34, z: 2.02 }).mat('limestone', '#a8977d').box(2.1, 2.7, 0.08, { y: 2.3, z: 2.1 });
  });

  // The two heads under their columns: one upside down, one on its side.
  MEDUSA.forEach(([x, , cz], i) => b.at({ x, y: FLOOR, z: cz }, () => {
    b.at(i ? { ry: Math.PI, y: 0.95, x: 0.78, rz: Math.PI / 2 } : { y: 1.72, rz: Math.PI }, () => medusa(b));
    b.mat('marble', '#c9bfae').box(1.5, 0.25, 1.3, { y: 1.75, z: 0.1 }).cylinder(0.42, SPRING - FLOOR - 3.3, { y: 2, segments: 8, caps: false }).cylinder(0.42, 1.3, { y: SPRING - FLOOR - 1.3, top: 0.74, segments: 8, caps: false });
  }));
  // Column of tears: rows of peacock eyes, always wet.
  b.at(TEARS[0], FLOOR, TEARS[2], () => {
    b.mat('marble', '#8fa08a').cylinder(0.47, 5.2, { y: 0.56, segments: 12, caps: false }).mat('marble', '#6f8270');
    for (let q = 0; q < 11; q++) b.ring(7, 0.47, () => b.at({ y: 1 + q * 0.43, rx: Math.PI / 2 }, () => b.torus(0.11, 0.022, { segments: 8 })), { start: q % 2 ? 0 : Math.PI / 7 });
  });
  const glow = (gx: number, gz: number, color: string, intensity = 46): void => void b.light([gx, WATER + 0.7, gz], { color, intensity, range: 24, when: 'always' });
  for (const i of [25, 20, 15, 10, 5]) glow(X0 + i * PX, a + PZ / 2 + 0.7, i % 10 ? '#ff9a3c' : '#ffb25e');
  for (const i of [22, 16, 10]) glow(X0 + i * PX, z - PZ / 2 - 0.7, '#ff8a34');
  glow(n - 2.2, (a + z) / 2, '#ffa64d'); glow(f + 2.2, (a + z) / 2, '#4fc7a6'); glow(bayX(1), z - 0.9, '#7fe0b8', 40); glow(-55, bayZ(6), '#3fb39a', 60);
  // Lamps at the feet of the columns along the way; what shines on the brick.
  b.mat('led-amber').repeat(24, [PX, 0, 0], () => b.box(0.3, 0.08, 0.3, { x: X0 + 3 * PX, y: WATER + 0.02, z: a + PZ / 2 + 0.75 }).box(0.3, 0.08, 0.3, { x: X0 + 3 * PX, y: WATER + 0.02, z: z - PZ / 2 - 0.75 }));
}
