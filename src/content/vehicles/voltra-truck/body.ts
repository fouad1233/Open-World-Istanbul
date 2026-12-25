/** Everything that is steel, glass or black plastic on the outside. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { CLEAR_GLASS, CLOSED_GLASS, numberPlate, part, plateNumber } from '@kit/vehicle/index.ts';
import { arch, AXLES, BACK, fold, FOLD_X, FRONT, plate, ridge, roofX, side, sidePlate, SILL, top } from './sheet.ts';

/** Bare stainless steel; body panels never see paint. */
export const STEEL = ['steel', '#dfe3e6'] as const;
const PLASTIC = ['plastic', '#202224'] as const;
const LINING = ['plastic', '#2a2b2e'] as const;
/** Half of the gap between two panels. */
const G = 0.004;

/** Door edges along z: front door, rear door. */
export const DOORS = [-1.28, -0.1, 0.94] as const;
const WINDOW = { low: 0.035, high: 0.075 };

/** Side window between two z, following fold and roof line. */
const pane = (z0: number, z1: number): Vec2[] => [[z0, fold(z0) + WINDOW.low], [z1, fold(z1) + WINDOW.low], [z1, ridge(z1) - WINDOW.high], ...(z0 < -0.42 && z1 > -0.42 ? [[-0.42, ridge(-0.42) - WINDOW.high] as Vec2] : []), [z0, ridge(z0) - WINDOW.high]];

/** You look into the cabin only from close by. */
const glazing = (b: ModelBuilderApi): ModelBuilderApi => (b.detail ? b.mat(...CLEAR_GLASS) : b.mat(...CLOSED_GLASS));

export function body(b: ModelBuilderApi): void {
  if (b.lod === 2) return silhouette(b);
  b.mirrorX((c, sign) => {
    flank(c);
    doors(c, sign);
  });
  face(b);
  roof(b);
  tail(b);
  under(b);
}

/** Fenders, flares, sills and fixed windows of the right side. */
function flank(b: ModelBuilderApi): void {
  const [fa, ra] = AXLES, [d0, , d2] = DOORS, near = b.detail, nose = FRONT + 0.13;
  b.mat(...STEEL).ao(1);
  sidePlate(b, [[nose, 0.68], [nose, fold(nose)], [d0 - G, fold(d0)], [d0 - G, SILL + 0.1], ...arch(fa, true).reverse().slice(0, 5), [fa - 0.62, 0.68]]);
  sidePlate(b, [[d2 + G, fold(d2)], [BACK - 0.02, fold(BACK)], [BACK - 0.02, 0.68], [ra + 0.62, 0.68], ...arch(ra, true).reverse().slice(1, 5), [d2 + G, SILL + 0.1]]);
  // Upper side: a thin strip under the windscreen, the pillar behind the rear door and the long sail to the tail.
  const tip = -2.02;
  sidePlate(b, [[nose, fold(nose) + G], [tip, fold(tip) + G], [d0 - G, fold(d0) + G], [d0 - G, fold(d0) + WINDOW.low], [tip, fold(tip) + WINDOW.low], [tip, ridge(tip) - WINDOW.high], [d0 - G, ridge(d0) - WINDOW.high], [d0 - G, ridge(d0)], [nose, ridge(nose)]]);
  sidePlate(b, [[d2 + G, fold(d2) + G], [BACK - 0.02, fold(BACK) + G], [BACK - 0.02, ridge(BACK)], [d2 + G, ridge(d2)]]);
  glazing(b);
  sidePlate(b, [[tip, fold(tip) + WINDOW.low], [d0 - G, fold(d0) + WINDOW.low], [d0 - G, ridge(d0) - WINDOW.high], [tip, ridge(tip) - WINDOW.high]], { thick: 0 }, -0.006);
  if (!near) sidePlate(b, pane(d0, d2), { thick: 0 });

  for (const axle of AXLES) {
    const outer = arch(axle, true), inner = arch(axle, false), wide = 0.032;
    b.mat(...PLASTIC).ao(0.95);
    for (let i = 0; i < 5; i++) {
      const [p, q, r, s] = [outer[i]!, outer[i + 1]!, inner[i + 1]!, inner[i]!];
      plate(b, [side(p[0], p[1], wide), side(q[0], q[1], wide), side(r[0], r[1], wide), side(s[0], s[1], wide)], [1, 0, 0], { thick: 0 });
      if (near) plate(b, [side(p[0], p[1]), side(q[0], q[1]), side(q[0], q[1], wide), side(p[0], p[1], wide)], [0, 1, 0.3 * (i - 2)], { thick: 0 });
      // Lining of the well.
      const deep = (w: Vec2): Vec3 => [0.6, w[1], w[0]];
      b.ao(0.45).mat('black');
      plate(b, [side(s[0], s[1], wide), side(r[0], r[1], wide), deep(r), deep(s)], [0, i === 2 ? -1 : -0.3, 2 - i], { thick: 0 });
      b.mat(...PLASTIC).ao(0.95);
    }
    b.mat('black').ao(0.4).polygon(inner.map(([z, y]): Vec3 => [0.6, y, z]).reverse());
  }
  // Sill between the arches.
  const z0 = fa + 0.68, z1 = ra - 0.68;
  b.mat(...PLASTIC).ao(0.9);
  plate(b, [side(z0, SILL + 0.1, 0.02), side(z1, SILL + 0.1, 0.02), side(z1, SILL - 0.09, -0.01), side(z0, SILL - 0.09, -0.01)], [1, 0, 0], { thick: near ? 0.08 : 0 });
  if (!near) {
    b.mat(...STEEL).ao(1);
    sidePlate(b, [[d0, SILL + 0.1], [d2, SILL + 0.1], [d2, fold(d2)], [d0, fold(d0)]]);
    sidePlate(b, [[d0, ridge(d0) - WINDOW.high], [-0.42, ridge(-0.42) - WINDOW.high], [d2, ridge(d2) - WINDOW.high], [d2, ridge(d2)], [-0.42, ridge(-0.42)], [d0, ridge(d0)]]);
  }
}

/** Two doors with panes; no handles, only a lit button. */
function doors(b: ModelBuilderApi, sign: 1 | -1): void {
  if (!b.detail) return;
  for (const row of [0, 1] as const) {
    const z0 = DOORS[row] + G, z1 = DOORS[row + 1]! - G, low = SILL + 0.1 + 2 * G;
    part(b, `door.${'fr'[row]}${sign > 0 ? 'r' : 'l'}`, [FOLD_X - 0.05, 0.5, z0 + 0.02], (c) => {
      c.mat(...STEEL).ao(1);
      sidePlate(c, [[z0, low], [z1, low], [z1, fold(z1) - G / 2], [z0, fold(z0) - G / 2]], { thick: 0.07, back: LINING });
      const glass = pane(z0 + 0.035, z1 - 0.035), apex = z0 < -0.42 && z1 > -0.42 ? [[-0.42, ridge(-0.42) - G] as Vec2] : [];
      const frame: Vec2[] = [[z0, fold(z0) + G / 2], [z1, fold(z1) + G / 2], [z1, ridge(z1) - G], ...apex, [z0, ridge(z0) - G]];
      c.mat(...STEEL).ao(1);
      // Frame as strips around the pane.
      for (let i = 0; i < frame.length; i++) {
        const j = (i + 1) % frame.length;
        sidePlate(c, [frame[i]!, frame[j]!, glass[j]!, glass[i]!], { thick: 0.045, back: LINING });
        c.mat(...STEEL);
      }
      c.mat(...CLEAR_GLASS);
      sidePlate(c, glass, { thick: 0 }, -0.008);
      // Armrest, pocket and the button that opens the door.
      const mid = (z0 + z1) / 2;
      c.mat('plastic', '#d9d8d3').ao(0.8).box(0.07, 0.05, (z1 - z0) * 0.6, { x: FOLD_X - 0.13, y: 0.83, z: mid, bevel: 0.012 });
      c.mat(...LINING).box(0.045, 0.12, (z1 - z0) * 0.6, { x: FOLD_X - 0.13, y: 0.56, z: mid, bevel: 0.01 });
      const [x, y, z] = side(z1 - 0.012, fold(z1) + 0.16);
      c.mat('led-white', '#cfe4ff').ao(1).box(0.004, 0.035, 0.009, { x, y, z });
      if (row === 0) mirror(c, z0);
    });
  }
}

/** Flat wedge on a short arm. */
function mirror(b: ModelBuilderApi, z0: number): void {
  const [x, y, z] = side(z0 + 0.14, fold(z0) + 0.1);
  b.mat(...PLASTIC).ao(1).box(0.14, 0.03, 0.05, { x: x + 0.02, y: y - 0.015, z, bevel: 0.006 });
  b.at({ x: x + 0.135, y: y - 0.045, z: z + 0.01 }, (c) => {
    c.extrude([[-0.12, 0.05], [-0.1, -0.05], [0.07, -0.02], [0.12, 0.05]], 0.15, { bevel: 0.006 });
    c.mat('chrome').box(0.21, 0.125, 0.004, { y: 0.012, z: 0.052 });
  });
}

/** Steel mask with the light bar, black bumper with the main lamps. */
function face(b: ModelBuilderApi): void {
  const near = b.detail, z0 = FRONT - 0.035, zc = FRONT + 0.13, flat = 0.74, out: Vec3 = [0, 0, -1];
  const strip = (y0: number, y1: number, lean: number, x0 = 0, x1 = 1): Vec3[][] => {
    // Middle piece and chamfered corner, both as shares 0..1 of their width.
    const at = (f: number, y: number): Vec3 => {
      const k = (y - 0.68) * lean;
      return f <= 0.7 ? [(f / 0.7) * flat, y, z0 + k] : [flat + ((f - 0.7) / 0.3) * (side(zc, y)[0] - flat), y, z0 + k + ((f - 0.7) / 0.3) * (zc - z0 - k)];
    };
    const cut = (a: number, c: number): Vec3[] => [at(a, y0), at(c, y0), at(c, y1), at(a, y1)];
    return x0 < 0.7 && x1 > 0.7 ? [cut(x0, 0.7), cut(0.7, x1)] : [cut(x0, x1)];
  };
  const high = fold(zc) - 0.02;
  b.mirrorX((c) => {
    c.mat(...STEEL).ao(1);
    for (const q of strip(0.7, high - 0.005, 0.12)) plate(c, q, out, { thick: 0.02 });
    // Light bar right under the edge of the bonnet.
    c.mat('black').ao(0.8);
    for (const q of strip(high - 0.005, high + 0.034, 0.12)) plate(c, q, out, { thick: 0 });
    c.mat('headlight', '#f4f8ff').ao(1);
    for (const q of strip(high + 0.004, high + 0.024, 0.12, 0, 0.88)) plate(c, q.map(([x, y, z]): Vec3 => [x, y, z - 0.004]), out, { thick: 0 });
    c.mat('indicator', '#e08a2c');
    for (const q of strip(high + 0.004, high + 0.024, 0.12, 0.89, 0.99)) plate(c, q.map(([x, y, z]): Vec3 => [x + 0.002, y, z - 0.004]), out, { thick: 0 });
    c.mat(...PLASTIC).ao(0.9);
    for (const q of strip(0.38, 0.69, -0.12)) plate(c, q.map(([x, y, z]): Vec3 => [x, y, z - 0.03]), out, { thick: 0 });
    // Shelf between mask and bumper, and the corner back to the wheel.
    plate(c, [[0, 0.69, z0 - 0.03], [flat, 0.69, z0 - 0.03], [side(zc, 0.69)[0], 0.69, zc - 0.03], [side(zc, 0.69)[0], 0.69, zc + 0.05], [0, 0.69, z0 + 0.05]], [0, 1, 0], { thick: 0 });
    plate(c, [side(zc - 0.03, 0.69), side(AXLES[0] - 0.6, 0.69), side(AXLES[0] - 0.68, SILL), side(zc - 0.03, SILL - 0.06)], [1, 0, 0], { thick: 0 });
    if (!near) return;
    c.at({ x: 0.6, y: 0.565, z: z0 - 0.052 }, (d) => {
      d.mat('black').ao(0.6).box(0.3, 0.085, 0.03, { bevel: 0.008 });
      for (const x of [-0.09, 0, 0.09]) d.mat('headlight', '#e8f0fa').ao(1).box(0.07, 0.045, 0.006, { x, y: 0.02, z: -0.016 });
    });
    c.mat('metal-painted', '#c21a14').ao(1).box(0.05, 0.05, 0.02, { x: 0.42, y: 0.46, z: z0 - 0.06, bevel: 0.006 });
    c.anchor('lamp.head.r', [0.6, 0.6, z0 - 0.12]);
  });
  if (!near) return;
  const number = plateNumber(b);
  b.at({ y: 0.5, z: z0 - 0.056 }, (c) => numberPlate(c, number));
  b.at({ y: 0.54, z: BACK + 0.077, ry: Math.PI }, (c) => numberPlate(c, number));
}

/** Bonnet, windscreen, roof glass and the slatted cover of the bed. */
function roof(b: ModelBuilderApi): void {
  const near = b.detail, up: Vec3 = [0, 1, 0], cowl = -1.92, header = -0.46, end = 0.86;
  const flat = (z0: number, z1: number, f = 1, lift = 0): Vec3[] => [top(z0, -f, lift), top(z1, -f, lift), top(z1, f, lift), top(z0, f, lift)];
  const lid = (c: ModelBuilderApi): void => {
    c.mat(...STEEL).ao(1);
    // The front corners are cut off like those of the mask below.
    const nose = FRONT - 0.03, corner = FRONT + 0.12, x = roofX(corner) * 0.99, flatX = 0.74;
    const edge = ([[-x, corner], [-flatX, nose], [flatX, nose], [x, corner]] as const).map(([at, z]): Vec3 => [at, ridge(z), z]);
    plate(c, [...edge, top(cowl - G, 0.985), top(cowl - G, -0.985)], up, { thick: 0.025, back: LINING });
  };
  part(b, 'bonnet', [0, ridge(cowl), cowl], lid);
  if (near) b.mat('carpet', '#1d1e20').ao(0.4).box(1.5, 0.02, 0.8, { y: 0.72, z: -2.35 });
  glazing(b).ao(1);
  plate(b, flat(cowl + G, header, 0.965), up, { thick: 0 });
  plate(b, flat(-0.4, end - 0.02, 0.93), up, { thick: 0 });
  b.mat('black');
  b.mirrorX((c) => {
    plate(c, [top(cowl, 0.965), top(header, 0.965), top(header, 1), top(cowl, 1)], up, { thick: 0 });
    c.mat(...STEEL);
    plate(c, [top(-0.42, 0.93), top(end, 0.93), top(end, 1), top(-0.42, 1)], up, { thick: near ? 0.03 : 0 });
    plate(c, [top(end, 0.93), top(BACK - 0.02, 0.93), top(BACK - 0.02, 1), top(end, 1)], up, { thick: near ? 0.06 : 0 });
    c.mat('black');
  });
  plate(b, [top(header, -1), top(header, 1), top(-0.42, 1), top(-0.42, -1)], up, { thick: 0 });
  plate(b, flat(end - 0.02, end + 0.03, 0.93), up, { thick: 0 });
  // Cover over the bed: slats that roll up.
  b.mat('iron-black').ao(0.8);
  plate(b, flat(end + 0.03, BACK - 0.05, 0.93, -0.03), up, { thick: 0 });
  if (!near) return;
  for (let z = end + 0.05; z < BACK - 0.12; z += 0.09) {
    b.ao(1);
    plate(b, [top(z, -0.925, -0.03), top(z + 0.07, -0.925, -0.016), top(z + 0.07, 0.925, -0.016), top(z, 0.925, -0.03)], up, { thick: 0 });
  }
  // One huge wiper on the driver's side.
  b.mat('black').tube([top(cowl + 0.05, 0.86, 0.012), top(-1.2, 0.93, 0.016), top(-0.78, 0.94, 0.012)], 0.011, { segments: 5 });
}

/** Tailgate that folds down, light bar, bumper. */
function tail(b: ModelBuilderApi): void {
  const near = b.detail, out: Vec3 = [0, 0, 1], low = 0.7, high = ridge(BACK) - 0.012;
  const x = (y: number): number => side(BACK - 0.02, y)[0] - 0.012, z = (y: number): number => BACK - 0.02 + (y - low) * 0.05;
  const gate = (y0: number, y1: number, k0 = -1, k1 = 1, lift = 0): Vec3[] => [[x(y0) * k0, y0, z(y0) + lift], [x(y0) * k1, y0, z(y0) + lift], [x(y1) * k1, y1, z(y1) + lift], [x(y1) * k0, y1, z(y1) + lift]];
  const draw = (c: ModelBuilderApi): void => {
    c.mat(...STEEL).ao(1);
    plate(c, gate(low, fold(BACK)), out, { thick: 0.06, back: LINING });
    plate(c, gate(fold(BACK) + 0.05, high), out, { thick: 0.04 });
    c.mat('black').ao(0.8);
    plate(c, gate(fold(BACK), fold(BACK) + 0.05), out, { thick: 0 });
    c.ao(1);
    const bar = (mat: string, tint: string, k0: number, k1: number): void => {
      c.mat(mat, tint);
      plate(c, gate(fold(BACK) + 0.012, fold(BACK) + 0.038, k0, k1, 0.004), out, { thick: 0 });
    };
    bar('taillight', '#e01a10', -0.86, 0.86);
    bar('indicator', '#e08a2c', 0.87, 0.99);
    bar('indicator', '#e08a2c', -0.99, -0.87);
  };
  if (!near) draw(b);
  else {
    // The parent looks backwards: the game turns every lid upwards, seen from there that is down.
    b.at({ y: low, z: BACK - 0.03, ry: Math.PI }, (h) => h.node('hinge.boot', [0, 0, 0], (g) => g.node('boot', [0, 0, 0], (c) => c.at({ ry: Math.PI }, (d) => d.at(0, -low, -(BACK - 0.03), draw)))));
    // Bed behind it.
    const w = 0.8, y0 = 0.74, z0 = 1, z1 = BACK - 0.09, y1 = (at: number): number => ridge(at) - 0.05;
    b.mat('plastic', '#1b1c1e').ao(0.5);
    plate(b, [[-w, y0, z0], [w, y0, z0], [w, y0, z1], [-w, y0, z1]], [0, 1, 0], { thick: 0 });
    b.mirrorX((c) => plate(c, [[w, y0, z0], [w, y0, z1], [w, y1(z1), z1], [w, y1(z0), z0]], [-1, 0, 0], { thick: 0 }));
    plate(b, [[-w, y0, z0], [w, y0, z0], [w, y1(z0), z0], [-w, y1(z0), z0]], [0, 0, 1], { thick: 0 });
  }
  b.mat(...PLASTIC).ao(0.9);
  b.box(1.94, 0.3, 0.12, { y: 0.38, z: BACK - 0.01, bevel: near ? 0.03 : 0 });
  b.mirrorX((c) => {
    c.mat(...PLASTIC).ao(0.9);
    plate(c, [side(BACK - 0.02, 0.69), side(AXLES[1] + 0.6, 0.69), side(AXLES[1] + 0.68, SILL), side(BACK - 0.02, SILL - 0.06)], [1, 0, 0], { thick: 0 });
    if (!near) return;
    c.mat('taillight', '#e01a10').ao(1).box(0.24, 0.028, 0.008, { x: 0.76, y: 0.6, z: BACK + 0.052 });
    c.mat('headlight', '#dfe3e6').box(0.1, 0.028, 0.008, { x: 0.56, y: 0.6, z: BACK + 0.052 });
    c.anchor('lamp.tail.r', [0.76, 0.62, BACK + 0.1]);
  });
}

/** Battery box and floor between the wheels. */
function under(b: ModelBuilderApi): void {
  b.mat('black').ao(0.4).box(1.2, 0.1, BACK - FRONT - 0.1, { y: SILL - 0.09 });
  b.box(1.84, 0.1, AXLES[1] - AXLES[0] - 1.36, { y: SILL - 0.085, z: (AXLES[0] + AXLES[1]) / 2 });
}

/** The outline a child would draw: enough from far away. */
function silhouette(b: ModelBuilderApi): void {
  const zs = [FRONT, -0.42, BACK] as const;
  b.mirrorX((c) => {
    for (const [z0, z1] of [[zs[0], zs[1]], [zs[1], zs[2]]] as const) {
      c.mat(...STEEL);
      sidePlate(c, [[z0, SILL], [z1, SILL], [z1, fold(z1)], [z0, fold(z0)]]);
      sidePlate(c, [[z0, fold(z0)], [z1, fold(z1)], [z1, ridge(z1)], [z0, ridge(z0)]]);
      c.mat('black');
      plate(c, [[0, ridge(z0), z0], [0, ridge(z1), z1], [roofX(z1), ridge(z1), z1], [roofX(z0), ridge(z0), z0]], [0, 1, 0]);
    }
    c.mat(...CLOSED_GLASS);
    sidePlate(c, pane(-1.9, 0.9), {}, 0.012);
    for (const [z, out] of [[FRONT, -1], [BACK, 1]] as const) {
      c.mat(...STEEL);
      plate(c, [[0, SILL, z], [side(z, SILL)[0], SILL, z], side(z, fold(z)), side(z, ridge(z)), [0, ridge(z), z]], [0, 0, out]);
    }
  });
}
