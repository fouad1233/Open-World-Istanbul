/** Tyres, rims, discs and callipers. A wheel is drawn with its axle along +Y (outer face up) and then turned to +X. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import type { CarShape, WheelSize } from './shape.ts';
import { part } from './doors.ts';

export type RimStyle = 'five' | 'ten' | 'twin' | 'multi' | 'turbine' | 'mesh' | 'star' | 'split' | 'aero' | 'steel' | 'cover' | 'classic' | 'wire' | 'truck' | 'dish' | 'race';

/** All rim designs, for catalogues. */
export const RIM_STYLES: readonly RimStyle[] = ['five', 'ten', 'twin', 'multi', 'turbine', 'mesh', 'star', 'split', 'aero', 'steel', 'cover', 'classic', 'wire', 'truck', 'dish', 'race'];

export interface WheelLook {
  rim: RimStyle;
  /** Rim radius as a share of the tyre radius: 0.62 = comfortable, 0.76 = sports car. */
  rimSize?: number;
  /** Rim colour; default silver. */
  color?: string;
  /** Polished outer lip in another material. */
  lip?: 'chrome' | 'paint' | null;
  calliper?: string;
  /** White or coloured ring on the side wall. */
  band?: string;
}

/** One wheel around the origin, outer face to +X. */
export function wheel(b: ModelBuilderApi, size: WheelSize, look: WheelLook): void {
  b.at({ rz: -Math.PI / 2 }, (c) => wheelFlat(c, size, look));
}

function wheelFlat(b: ModelBuilderApi, { radius: R, width: w }: WheelSize, look: WheelLook): void {
  const r = R * (look.rimSize ?? 0.66), h = w / 2;
  const color = look.color ?? '#b9bdc2';
  if (b.lod === 2) {
    b.mat('rubber').lathe([[R, -h], [R, h], [0, h]], { segments: 8, caps: false });
    return;
  }
  if (b.lod === 1) {
    b.mat('rubber').lathe([[R * 0.9, -h], [R, -h * 0.8], [R, h * 0.8], [r, h * 0.98]], { segments: 20, caps: false });
    // Dark gaps between five spokes.
    if (look.rim !== 'dish') b.mat('black').ring(5, 0, (c) => c.tri([-r * 0.24, h * 0.86, -r * 0.8], [0, h * 0.86, -r * 0.3], [r * 0.24, h * 0.86, -r * 0.8]));
    b.mat('metal-painted', color).lathe([[r, h * 0.98], [r * 0.9, h * 0.6], [0, h * 0.75]], { segments: 20, caps: false });
    return;
  }
  const seg = 32;
  b.mat('rubber').lathe([[r, -h * 0.84], [R * 0.98, -h * 0.93], [R, h * 0.72], [R * 0.965, h * 0.9], [(R + r) / 2 + 0.01, h], [r + 0.012, h * 0.95], [r + 0.002, h * 0.87]], { segments: seg, caps: false });
  if (look.band) b.mat('white', look.band).lathe([[r + (R - r) * 0.62, h * 0.985], [r + (R - r) * 0.42, h * 1.012]], { segments: seg, caps: false });
  // The barrel runs from the lip down into the wheel and looks at the axle.
  b.mat(look.lip === 'chrome' ? 'chrome' : 'metal-painted', look.lip === 'chrome' ? undefined : color).lathe([[r + 0.003, h * 0.87], [r - 0.004, h * 0.92], [r - 0.014, h * 0.9], [r - 0.02, h * 0.78]], { segments: seg, caps: false });
  b.mat('metal-painted', shade(color, 0.55)).ao(0.6).lathe([[r - 0.02, h * 0.78], [r - 0.034, -h * 0.6]], { segments: 16, caps: false });
  b.mat('black').ao(0.35).lathe([[r - 0.02, -h * 0.55], [0.03, -h * 0.55]], { segments: 12, caps: false });
  b.ao(1);
  const solid = ['steel', 'cover', 'aero', 'classic', 'truck', 'dish'].includes(look.rim);
  if (!solid) {
    b.mat('steel', '#8f9498').ao(0.75).lathe([[r * 0.78, -h * 0.12], [r * 0.4, -h * 0.12], [r * 0.38, h * 0.06], [0, h * 0.06]], { segments: 14, caps: false });
  }
  b.ao(1).mat('metal-painted', color);
  RIMS[look.rim](b, r - 0.016, h, color);
}

const shade = (hex: string, k: number): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')}`;

/** A spoke from radius a to b with a ridge along its top; widths and heights at both ends, `twist` = tip offset along the rim. */
function spoke(b: ModelBuilderApi, from: Vec3, to: Vec3, w0: number, w1: number, depth: number, ridge = 0.004): void {
  const [z0, y0, x0] = from, [z1, y1, x1] = to;
  const mid: Vec3 = [(z0 + z1) / 2, (y0 + y1) / 2 + (y1 - y0) * 0.18, (x0 + x1) / 2], wm = (w0 + w1) / 2 * 0.92;
  const rows: Array<[Vec3, number]> = [[[z0, y0, x0], w0], [mid, wm], [[z1, y1, x1], w1]];
  for (let i = 0; i < 2; i++) {
    const [[za, ya, xa], wa] = rows[i]!, [[zb, yb, xb], wb] = rows[i + 1]!;
    const [la, lb, ra, rb]: Vec3[] = [[xa - wa / 2, ya, -za], [xb - wb / 2, yb, -zb], [xa + wa / 2, ya, -za], [xb + wb / 2, yb, -zb]];
    const [ca, cb]: Vec3[] = [[xa, ya + ridge, -za], [xb, yb + ridge, -zb]];
    const low = (p: Vec3): Vec3 => [p[0] * 0.9, p[1] - depth, p[2]];
    b.quad(ca!, cb!, lb!, la!).quad(ra!, rb!, cb!, ca!);
    b.quad(la!, lb!, low(lb!), low(la!)).quad(low(ra!), low(rb!), rb!, ra!);
  }
}

function hub(b: ModelBuilderApi, r: number, y: number, bolts = 5, cap = 0.03): void {
  b.lathe([[r, y - 0.05], [r, y - 0.012], [r * 0.86, y], [cap + 0.004, y]], { segments: 18, caps: false });
  b.mat('iron-black').lathe([[cap + 0.004, y], [cap, y + 0.006], [0, y + 0.007]], { segments: 12, caps: false });
  if (bolts) b.mat('steel').ring(bolts, (r + cap) / 2 + 0.002, (c) => c.cylinder(0.0085, 0.008, { y: y - 0.004, segments: 6 }));
}

/** Flat dark hole. */
const spot = (b: ModelBuilderApi, r: number, y: number): void => void b.lathe([[r, y], [0, y]], { segments: 7, caps: false });

const RIMS: Record<RimStyle, (b: ModelBuilderApi, r: number, h: number, color: string) => void> = {
  five: (b, r, h) => {
    b.ring(5, 0, (c) => spoke(c, [0.05, h * 0.62, 0], [r, h * 0.8, 0], 0.07, 0.062, 0.05, 0.006));
    hub(b, 0.068, h * 0.66);
  },
  ten: (b, r, h) => {
    b.ring(10, 0, (c) => spoke(c, [0.05, h * 0.6, 0], [r, h * 0.82, 0], 0.03, 0.026, 0.045));
    hub(b, 0.066, h * 0.64);
  },
  twin: (b, r, h) => {
    b.ring(5, 0, (c) => {
      spoke(c, [0.05, h * 0.6, 0.012], [r, h * 0.82, 0.045], 0.032, 0.026, 0.045);
      spoke(c, [0.05, h * 0.6, -0.012], [r, h * 0.82, -0.045], 0.032, 0.026, 0.045);
    });
    hub(b, 0.068, h * 0.64);
  },
  multi: (b, r, h) => {
    b.ring(18, 0, (c) => spoke(c, [0.055, h * 0.66, 0], [r, h * 0.84, 0], 0.014, 0.015, 0.035, 0.002));
    hub(b, 0.07, h * 0.7);
  },
  turbine: (b, r, h) => {
    b.ring(14, 0, (c) => spoke(c, [0.06, h * 0.7, 0], [r, h * 0.84, 0.05], 0.022, 0.034, 0.03, 0.002));
    hub(b, 0.075, h * 0.72, 0);
  },
  mesh: (b, r, h) => {
    b.ring(12, 0, (c) => {
      spoke(c, [0.06, h * 0.55, 0], [r * 0.97, h * 0.74, 0.052], 0.016, 0.013, 0.03, 0.002);
      spoke(c, [0.06, h * 0.55, 0], [r * 0.97, h * 0.74, -0.052], 0.016, 0.013, 0.03, 0.002);
    });
    b.mat('gold').ring(24, r * 0.93, (c) => c.cylinder(0.005, 0.006, { y: h * 0.76, segments: 5 }));
    b.mat('metal-painted', '#b9bdc2');
    hub(b, 0.07, h * 0.62, 0, 0.036);
  },
  star: (b, r, h) => {
    // Deep dish: a five-pointed star far inside a wide lip.
    b.ring(5, 0, (c) => spoke(c, [0.045, h * 0.2, 0], [r * 0.86, h * 0.26, 0], 0.095, 0.04, 0.05, 0.01));
    b.lathe([[r, h * 0.78], [r * 0.87, h * 0.26], [r * 0.83, h * 0.24]], { segments: 26, caps: false });
    hub(b, 0.07, h * 0.28);
  },
  split: (b, r, h) => {
    b.ring(5, 0, (c) => {
      spoke(c, [0.05, h * 0.62, 0], [r * 0.55, h * 0.74, 0], 0.055, 0.05, 0.045, 0.005);
      spoke(c, [r * 0.5, h * 0.73, 0.012], [r, h * 0.84, 0.062], 0.026, 0.024, 0.04);
      spoke(c, [r * 0.5, h * 0.73, -0.012], [r, h * 0.84, -0.062], 0.026, 0.024, 0.04);
    });
    hub(b, 0.066, h * 0.66);
  },
  aero: (b, r, h) => {
    b.lathe([[r, h * 0.8], [r * 0.6, h * 0.9], [0.05, h * 0.86], [0, h * 0.86]], { segments: 26, caps: false });
    b.mat('black').ring(5, 0, (c) => c.quad([-0.052, h * 0.86, -r * 0.93], [-0.012, h * 0.915, -r * 0.4], [0.03, h * 0.91, -r * 0.42], [0.062, h * 0.86, -r * 0.93]));
    b.mat('chrome').cylinder(0.026, 0.004, { y: h * 0.86, segments: 14 });
  },
  steel: (b, r, h, color) => {
    b.lathe([[r, h * 0.55], [r * 0.86, h * 0.3], [r * 0.66, h * 0.36], [r * 0.5, h * 0.62], [r * 0.32, h * 0.6], [r * 0.3, h * 0.42], [0, h * 0.42]], { segments: 26, caps: false });
    b.mat('black').ring(10, r * 0.75, (c) => spot(c, 0.017, h * 0.35));
    b.mat('steel').ring(5, r * 0.4, (c) => c.cylinder(0.011, 0.014, { y: h * 0.6, segments: 6 }));
    b.mat('metal-painted', color).cylinder(0.034, 0.03, { y: h * 0.4, segments: 14 });
  },
  cover: (b, r, h) => {
    // Plastic wheel trim with seven openings.
    b.lathe([[r + 0.006, h * 0.86], [r * 0.9, h * 0.93], [r * 0.5, h * 0.9], [r * 0.25, h * 0.98], [0, h * 0.99]], { segments: 28, caps: false });
    b.mat('black').ring(7, 0, (c) => c.quad([-0.036, h * 0.935, -r * 0.84], [-0.013, h * 0.912, -r * 0.52], [0.013, h * 0.912, -r * 0.52], [0.036, h * 0.935, -r * 0.84]));
    b.mat('chrome').cylinder(0.024, 0.004, { y: h * 0.985, segments: 14 });
  },
  classic: (b, r, h, color) => {
    b.mat('metal-painted', color).lathe([[r, h * 0.72], [r * 0.88, h * 0.42], [r * 0.62, h * 0.52]], { segments: 26, caps: false });
    b.mat('chrome').lathe([[r * 0.66, h * 0.5], [r * 0.6, h * 0.66], [r * 0.42, h * 0.8], [r * 0.18, h * 0.88], [0, h * 0.9]], { segments: 24, caps: false });
    b.lathe([[r + 0.004, h * 0.9], [r - 0.006, h * 0.97], [r * 0.9, h * 0.78]], { segments: 26, caps: false });
  },
  wire: (b, r, h) => {
    b.mat('chrome').ring(24, 0, (c, i) => {
      const s = i % 2 ? 0.05 : -0.05, deep = i % 4 < 2;
      c.tube([[s * 0.4, deep ? h * 0.9 : h * 0.1, -0.03], [s, h * 0.35, -r * 0.99]], 0.0024, { segments: 3 });
    });
    b.lathe([[0.034, -h * 0.2], [0.034, h * 0.8], [0.02, h * 1.02], [0, h * 1.03]], { segments: 12, caps: false });
    b.ring(2, 0, (c) => c.box(0.022, 0.014, 0.075, { y: h, z: -0.034 }));
  },
  truck: (b, r, h, color) => {
    b.lathe([[r, h * 0.6], [r * 0.9, h * 0.1], [r * 0.6, h * 0.05], [r * 0.52, h * 0.5], [r * 0.36, h * 0.52], [r * 0.34, h * 0.75], [r * 0.26, h * 0.85], [0, h * 0.86]], { segments: 26, caps: false });
    b.mat('black').ring(10, r * 0.75, (c) => spot(c, 0.022, h * 0.1));
    b.mat('steel').ring(10, r * 0.44, (c) => c.cylinder(0.014, 0.022, { y: h * 0.5, segments: 6 }));
    b.mat('metal-painted', color);
  },
  dish: (b, r, h, color) => {
    // Rear wheel of a lorry: the disc lies deep inside.
    b.lathe([[r, h * 0.7], [r * 0.93, -h * 0.2], [r * 0.8, -h * 0.46], [r * 0.5, -h * 0.34], [r * 0.46, h * 0.1], [r * 0.4, h * 0.5], [r * 0.28, h * 0.62], [0, h * 0.64]], { segments: 28, caps: false });
    b.mat('black').ring(10, r * 0.66, (c) => spot(c, 0.024, -h * 0.37));
    b.mat('steel').ring(10, r * 0.43, (c) => c.cylinder(0.014, 0.022, { y: h * 0.3, segments: 6 }));
    b.mat('metal-painted', color);
  },
  race: (b, r, h) => {
    b.ring(6, 0, (c) => {
      spoke(c, [0.04, h * 0.5, 0], [r, h * 0.86, 0.036], 0.034, 0.018, 0.05);
      spoke(c, [0.04, h * 0.5, 0], [r, h * 0.86, -0.036], 0.034, 0.018, 0.05);
    });
    b.mat('metal-painted', '#c22318').cylinder(0.036, 0.05, { y: h * 0.45, segments: 6 });
  },
};

/** Calliper that stays still while the disc turns; origin at the wheel centre, outer face to +X. */
export function calliper(b: ModelBuilderApi, size: WheelSize, rimSize: number, color: string): void {
  if (!b.detail) return;
  const r = size.radius * rimSize * 0.78;
  b.mat('metal-painted', color).at({ rx: -0.5 }, (c) => c.box(0.05, 0.13, 0.05, { x: size.width * 0.02, y: -0.065, z: r - 0.02, bevel: 0.012 }));
}

/** Names of the four corner wheels in the order front left, front right, rear left, rear right. */
export const WHEEL_NODES = ['wheel.fl', 'wheel.fr', 'wheel.rl', 'wheel.rr'] as const;

/** x of the wheel centres of an axle. */
export function wheelX(s: CarShape, axle: 0 | 1, bodyHalf = s.width / 2): number {
  const w = axle === 0 ? s.wheel : (s.rearWheel ?? s.wheel);
  return bodyHalf - s.tuck - w.width / 2;
}

/** Four wheels as nodes `wheel.fl` ... `wheel.rr` with callipers behind them. */
export function wheels(b: ModelBuilderApi, s: CarShape, look: WheelLook, rear: Partial<WheelLook> = {}): void {
  for (const axle of [0, 1] as const) {
    const size = axle === 0 ? s.wheel : (s.rearWheel ?? s.wheel), l = axle === 0 ? look : { ...look, ...rear };
    const x = wheelX(s, axle), z = axle === 0 ? s.frontAxle : s.rearAxle;
    b.mirrorX((c, side) => {
      part(c, WHEEL_NODES[axle * 2 + (side > 0 ? 1 : 0)]!, [x, size.radius, z], (n) => n.at(x, size.radius, z, (m) => wheel(m, size, l)));
      if (b.detail && !['steel', 'cover', 'aero', 'classic', 'truck', 'wire'].includes(l.rim)) c.at(x, size.radius, z, (m) => calliper(m, size, l.rimSize ?? 0.66, l.calliper ?? '#55585c'));
    });
  }
}


/** f = first axle, r = last, numbers between: the letters in `wheel.fl`, `wheel.2r`, `wheel.rl`. */
export const axleName = (i: number, count: number): string => (i === 0 ? 'f' : i === count - 1 ? 'r' : String(i + 1));

/** What has axles: a box body or a lorry. */
export interface Axled {
  readonly shape: { readonly axles: readonly number[]; readonly wheel: WheelSize; readonly twin?: readonly number[] };
  readonly tyreX: number;
}

/** Single or twin wheels on every axle of a box body or lorry; the nodes match `boxWheels`. */
export function axleWheels(b: ModelBuilderApi, box: Axled, look: WheelLook): void {
  const { axles, wheel: size, twin } = box.shape;
  axles.forEach((z, i) => wheelPair(b, `wheel.${axleName(i, axles.length)}`, box.tyreX, z, size, look, twin?.[i] === 2));
}

/** A wheel on each side whose outer walls lie at x; `twin` puts a second tyre behind each. */
export function wheelPair(b: ModelBuilderApi, name: string, x: number, z: number, size: WheelSize, look: WheelLook, twin = false): void {
  const w = size.width * (twin ? 2 : 1), mid = x - w / 2;
  b.mirrorX((c, side) => part(c, `${name}${side > 0 ? 'r' : 'l'}`, [mid, size.radius, z], (n) => n.at(mid, size.radius, z, (m) => {
    m.at({ x: (w - size.width) / 2 }, (d) => wheel(d, size, twin ? { ...look, rim: 'dish' } : look));
    if (twin && b.lod < 2) m.at({ x: -size.width / 2 - 0.004, rz: -Math.PI / 2 }, (d) => d.mat('rubber').lathe([[size.radius * 0.6, -size.width * 0.46], [size.radius, -size.width * 0.36], [size.radius, size.width * 0.36], [size.radius * 0.6, size.width * 0.46]], { segments: b.lod === 0 ? 28 : 12, caps: false }));
  })));
}
