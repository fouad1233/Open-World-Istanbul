/** Starting drawings for the usual body types; a vehicle overrides the lines that give it its own face. */
import type { Vec2 } from '@contracts';
import type { CurvePoint } from './curve.ts';
import type { CarShape, CabinShape } from './shape.ts';

export interface CarSize {
  length: number;
  width: number;
  height: number;
  wheelbase: number;
  /** Nose to front axle. */
  frontOverhang: number;
  /** Tyre radius and width. */
  wheel: { radius: number; width: number };
  /** Ground clearance under the sill. */
  clearance?: number;
}

/** Changes on top of a style; `cabin` is merged field by field. */
export type CarTune = Partial<Omit<CarShape, 'cabin'>> & { cabin?: Partial<CabinShape> };

/** The numbers in which body types differ. Heights are shares of the car height, distances metres. */
interface Sketch {
  /** Middle of the bonnet at nose, 0.25 m behind it, front axle, windscreen foot. */
  bonnet: readonly [number, number, number, number];
  /** Middle of the boot at the rear axle and at the tail. */
  boot: Vec2;
  /** Outer edge at nose, front axle, middle, rear axle, tail. */
  belt: readonly [number, number, number, number, number];
  /** Windscreen foot and roof edge behind the front axle; roof end and rear window foot behind the rear axle. */
  screen: Vec2;
  rear: Vec2;
  /** Roof at its front edge, highest point and back edge, and where the highest point lies (0 front .. 1 back). */
  roof: readonly [number, number, number];
  peak?: number;
  /** Half roof width in shares of the car width: front, middle, back. */
  roofWidth: readonly [number, number, number];
  /** Half width at nose and tail in shares of half the width. */
  taper?: Vec2;
}

function draw(size: CarSize, k: Sketch, own: CarTune, tune: CarTune = {}): CarShape {
  const { length: L, width: W, height: H } = size;
  const front = -L / 2, back = L / 2, fa = front + size.frontOverhang, ra = fa + size.wheelbase, low = size.clearance ?? 0.19, w = W / 2;
  const cowl = fa + k.screen[0], header = fa + k.screen[1], roofEnd = ra + k.rear[0], heel = ra + k.rear[1];
  const [t0, t1] = k.taper ?? [0.9, 0.88], top = header + (roofEnd - header) * (k.peak ?? 0.4), noseTop = H * k.bonnet[0], tailTop = H * k.boot[1];
  const base: CarShape = {
    length: L, width: W, height: H, frontAxle: fa, rearAxle: ra, wheel: size.wheel, tuck: 0.015, archGap: 0.04, flare: [0.022, 0.02],
    sill: [[front, low + 0.02], [fa - 0.4, low], [fa + 0.4, low - 0.01], [ra - 0.4, low], [ra + 0.4, low + 0.03], [back, low + 0.09]],
    spine: sorted([[front, noseTop], [front + 0.25, H * k.bonnet[1]], [fa, H * k.bonnet[2]], [Math.max(cowl + 0.12, fa + 0.2), H * k.bonnet[3]], [ra - 0.1, H * k.boot[0]], [back - 0.15, H * (k.boot[0] + k.boot[1]) / 2], [back, tailTop]]),
    belt: [[front, H * k.belt[0]], [front + 0.25, H * (k.belt[0] + 0.045)], [fa, H * k.belt[1]], [(fa + ra) / 2, H * k.belt[2]], [ra, H * k.belt[3]], [back, H * k.belt[4]]],
    waist: [[front, w * t0], [fa, w * 0.972], [(fa + ra) / 2, w * 0.985], [ra - 0.1, w * 0.985], [back, w * t1]],
    flank: [[0, 0.075], [0.1, 0.04], [0.24, 0.018, 'corner'], [0.45, 0.014], [0.65, 0.013, 'corner'], [0.715, 0, 'corner'], [0.86, 0.03], [1, 0.062]],
    nose: [[low, 0.07], [low + (noseTop - low) * 0.22, 0.02], [low + (noseTop - low) * 0.5, 0], [low + (noseTop - low) * 0.74, 0.012], [noseTop, 0.09]],
    tail: [[low + 0.05, 0.09], [low + (tailTop - low) * 0.2, 0.02], [low + (tailTop - low) * 0.42, 0], [low + (tailTop - low) * 0.51, 0.006, 'corner'], [low + (tailTop - low) * 0.57, 0.042, 'corner'], [low + (tailTop - low) * 0.8, 0.046], [tailTop, 0.036]],
    noseBow: 0.26, noseCorner: 0.3, tailBow: 0.17, tailCorner: 0.24, shoulder: [0.055, 0.05, 0.05], crown: 0.55,
    cabin: {
      cowl, header, roofEnd, heel,
      roof: [[header - 0.08, H * k.roof[0]], [(header + top) / 2, H * (k.roof[0] * 0.25 + k.roof[1] * 0.75)], [top, H * k.roof[1]], [(top + roofEnd) / 2, H * (k.roof[1] * 0.66 + k.roof[2] * 0.34)], [roofEnd + 0.02, H * k.roof[2]]],
      roofDrop: 0.05, roofWidth: [[header - 0.08, W * k.roofWidth[0]], [(header + roofEnd) / 2, W * k.roofWidth[1]], [roofEnd, W * k.roofWidth[2]]], seat: 0.012,
      screenBow: [0.3, 0.13], heelBow: [0.22, 0.12], screenCorner: [0.16, 0.12], heelCorner: [0.22, 0.16], bulge: [0.022, 0.035, 0.04], shoulder: [0.07, 0.05, 0.05],
    },
  };
  return { ...base, ...own, ...tune, cabin: { ...base.cabin, ...own.cabin, ...tune.cabin } };
}

/** Drops points that would run backwards when the proportions are unusual. */
const sorted = (points: CurvePoint[]): CurvePoint[] => points.filter((p, i) => i === 0 || p[0] > points[i - 1]![0] + 0.03);

/** Three-box saloon: bonnet, cabin, boot. */
export const saloonShape = (size: CarSize, tune?: CarTune): CarShape => draw(size, {
  bonnet: [0.485, 0.535, 0.6, 0.66], boot: [0.705, 0.69], belt: [0.465, 0.56, 0.635, 0.67, 0.665], screen: [0.28, 1.08], rear: [-0.17, 0.4], roof: [0.945, 1, 0.925], roofWidth: [0.315, 0.33, 0.31],
}, {}, tune);

/** Two-box hatchback with a steep tailgate. */
export const hatchShape = (size: CarSize, tune?: CarTune): CarShape => {
  const over = size.length - size.frontOverhang - size.wheelbase;
  return draw(size, {
    bonnet: [0.5, 0.545, 0.6, 0.655], boot: [0.66, 0.64], belt: [0.475, 0.565, 0.63, 0.66, 0.635], screen: [0.18, 0.98], rear: [over - 0.42, over - 0.13], roof: [0.95, 1, 0.94], roofWidth: [0.32, 0.335, 0.3], taper: [0.9, 0.9],
  }, { tailBow: 0.12, tailCorner: 0.2, tail: tailOf(size, 0.64), cabin: { heelBow: [0.12, 0.1], heelCorner: [0.17, 0.14] } }, tune);
};

/** Estate car: long roof, upright tailgate. */
export const wagonShape = (size: CarSize, tune?: CarTune): CarShape => {
  const over = size.length - size.frontOverhang - size.wheelbase;
  return draw(size, {
    bonnet: [0.485, 0.535, 0.6, 0.655], boot: [0.665, 0.65], belt: [0.465, 0.56, 0.635, 0.665, 0.645], screen: [0.28, 1.08], rear: [over - 0.34, over - 0.12], roof: [0.945, 1, 0.96], peak: 0.35, roofWidth: [0.315, 0.33, 0.31], taper: [0.9, 0.91],
  }, { tailBow: 0.12, tailCorner: 0.2, tail: tailOf(size, 0.65), cabin: { heelBow: [0.12, 0.1], heelCorner: [0.17, 0.14] } }, tune);
};

/** Tall two-box body: high bonnet, short windows, big wheels. */
export const suvShape = (size: CarSize, tune?: CarTune): CarShape => {
  const over = size.length - size.frontOverhang - size.wheelbase;
  return draw({ clearance: 0.27, ...size }, {
    bonnet: [0.555, 0.6, 0.63, 0.665], boot: [0.665, 0.65], belt: [0.525, 0.6, 0.635, 0.66, 0.645], screen: [0.3, 1.02], rear: [over - 0.32, over - 0.12], roof: [0.96, 1, 0.965], peak: 0.35, roofWidth: [0.335, 0.35, 0.33], taper: [0.93, 0.93],
  }, {
    tailBow: 0.1, tailCorner: 0.18, noseBow: 0.2, noseCorner: 0.24, flare: [0.03, 0.03], tail: tailOf({ clearance: 0.27, ...size }, 0.65), crown: 0.7,
    flank: [[0, 0.06], [0.12, 0.03], [0.26, 0.018, 'corner'], [0.45, 0.012], [0.78, 0.002, 'corner'], [0.9, 0.022], [1, 0.05]],
    cabin: { heelBow: [0.1, 0.08], heelCorner: [0.15, 0.12] },
  }, tune);
};

/** Two-door coupe with a falling roof. */
export const coupeShape = (size: CarSize, tune?: CarTune): CarShape => draw({ clearance: 0.16, ...size }, {
  bonnet: [0.5, 0.555, 0.625, 0.68], boot: [0.74, 0.715], belt: [0.48, 0.6, 0.655, 0.7, 0.685], screen: [0.42, 1.24], rear: [-0.42, 0.48], roof: [0.94, 1, 0.9], peak: 0.32, roofWidth: [0.29, 0.305, 0.265],
}, { flare: [0.03, 0.036] }, tune);

/** Open two-seater or cabriolet: the roof is only the frame of the windscreen, `cabrio` builds its body. */
export const roadsterShape = (size: CarSize, tune?: CarTune): CarShape => draw({ clearance: 0.16, ...size }, {
  bonnet: [0.53, 0.59, 0.66, 0.715], boot: [0.75, 0.73], belt: [0.51, 0.63, 0.675, 0.73, 0.71], screen: [0.52, 1.18], rear: [-0.5, 0.2], roof: [0.95, 1, 0.92], peak: 0.3, roofWidth: [0.29, 0.3, 0.27],
}, { flare: [0.03, 0.034] }, tune);

/** Mid-engined supercar: cab far forward, short nose, wide haunches, falling engine cover. */
export const supercarShape = (size: CarSize, tune?: CarTune): CarShape => {
  const { height: H, width: W } = size, low = size.clearance ?? 0.12, fa = -size.length / 2 + size.frontOverhang, ra = fa + size.wheelbase;
  return draw({ clearance: 0.12, ...size }, {
    bonnet: [0.38, 0.47, 0.6, 0.665], boot: [0.79, 0.73], belt: [0.4, 0.69, 0.64, 0.775, 0.735], screen: [0.2, 1.06], rear: [-0.72, 0.3], roof: [0.955, 1, 0.92], peak: 0.36, roofWidth: [0.255, 0.265, 0.23], taper: [0.86, 0.93],
  }, {
    tuck: 0.012, archGap: 0.032, flare: [0.045, 0.05], noseBow: 0.42, noseCorner: 0.42, tailBow: 0.14, tailCorner: 0.22, crown: 0.25, shoulder: [0.09, 0.05, 0.03],
    flank: [[0, 0.11], [0.12, 0.05], [0.24, 0.03, 'corner'], [0.45, 0.05], [0.68, 0.012, 'corner'], [0.84, 0.035], [1, 0.09]],
    nose: [[low, 0.1], [low + 0.07, 0.03], [low + 0.15, 0], [low + 0.24, 0.03], [H * 0.38, 0.12]],
    tail: [[low + 0.1, 0.2], [low + 0.24, 0.1], [H * 0.5, 0.05], [H * 0.6, 0.02], [H * 0.73, 0]],
    waist: [[-size.length / 2, W * 0.42], [fa, W * 0.482], [fa + 0.75, W * 0.47], [(fa + ra) / 2 + 0.2, W * 0.472], [ra, W * 0.495], [size.length / 2, W * 0.462]],
    cabin: { screenBow: [0.42, 0.2], screenCorner: [0.24, 0.16], heelBow: [0.12, 0.08], heelCorner: [0.18, 0.12], bulge: [0.03, 0.05, 0.03], roofDrop: 0.045, seat: 0.03 },
  }, tune);
};

/** Delivery van or minibus with a short bonnet and tall upright sides. */
export const vanShape = (size: CarSize, tune?: CarTune): CarShape => {
  const over = size.length - size.frontOverhang - size.wheelbase, H = size.height, W = size.width, low = size.clearance ?? 0.24;
  const sill = 1.08 / H;
  return draw({ clearance: 0.24, ...size }, {
    bonnet: [sill * 0.92, sill * 0.98, sill * 1.04, sill * 1.09], boot: [sill * 1.02, sill * 1.01], belt: [sill * 0.87, sill * 0.97, sill, sill, sill], screen: [0.02, 0.78], rear: [over - 0.12, over - 0.045], roof: [0.93, 1, 0.985], peak: 0.45, roofWidth: [0.38, 0.415, 0.4], taper: [0.92, 0.975],
  }, {
    tuck: 0.04, archGap: 0.05, flare: [0.014, 0.012], noseBow: 0.24, noseCorner: 0.32, tailBow: 0.03, tailCorner: 0.09, crown: 0.7, shoulder: [0.02, 0.05, 0.02],
    flank: [[0, 0.05], [0.12, 0.02], [0.3, 0.008, 'corner'], [0.5, 0.012], [0.75, 0, 'corner'], [1, 0.012]],
    tail: [[low + 0.05, 0.03], [low + 0.2, 0.0], [low + 0.35, 0.01], [H * sill * 1.01, 0.02]],
    cabin: { seat: 0.004, screenBow: [0.24, 0.13], screenCorner: [0.22, 0.16], heelBow: [0.03, 0.03], heelCorner: [0.09, 0.09], bulge: [0.03, 0.04, 0.012], shoulder: [0.12, 0.1, 0.05], roofDrop: 0.05, roofWidth: [[-size.length / 2 + size.frontOverhang + 0.7, W * 0.375], [0, W * 0.42], [size.length / 2, W * 0.41]] },
  }, tune);
};

/** Pickup: the cab ends behind the seats, a load bed follows (`rear: 'bed'` in the panel plan). */
export const pickupShape = (size: CarSize, tune?: CarTune & { cabEnd?: number }): CarShape => {
  const { cabEnd = 0.75, ...rest } = tune ?? {};
  return draw({ clearance: 0.3, ...size }, {
    bonnet: [0.54, 0.585, 0.615, 0.645], boot: [0.64, 0.635], belt: [0.515, 0.59, 0.62, 0.635, 0.63], screen: [0.3, 1.02], rear: [-cabEnd - 0.12, -cabEnd], roof: [0.955, 1, 0.975], peak: 0.45, roofWidth: [0.34, 0.355, 0.345], taper: [0.93, 0.95],
  }, {
    tuck: 0.02, archGap: 0.07, flare: [0.03, 0.03], noseBow: 0.16, noseCorner: 0.2, tailBow: 0.02, tailCorner: 0.05, crown: 0.75,
    cabin: { heelBow: [0.04, 0.04], heelCorner: [0.1, 0.1] },
  }, rest);
};

/** Seventies saloon: upright glass, thin pillars, straight waistline, chrome bumpers go on separately. */
export const classicShape = (size: CarSize, tune?: CarTune): CarShape => {
  const H = size.height, low = size.clearance ?? 0.2;
  return draw(size, {
    bonnet: [0.555, 0.575, 0.6, 0.625], boot: [0.64, 0.615], belt: [0.545, 0.585, 0.61, 0.62, 0.6], screen: [0.42, 0.92], rear: [-0.2, 0.22], roof: [0.955, 1, 0.95], roofWidth: [0.34, 0.355, 0.335], taper: [0.94, 0.93],
  }, {
    tuck: 0.05, archGap: 0.05, flare: [0, 0], noseBow: 0.07, noseCorner: 0.1, tailBow: 0.06, tailCorner: 0.1, crown: 0.8, shoulder: [0.03, 0.035, 0.03],
    flank: [[0, 0.09], [0.2, 0.035], [0.45, 0.006], [0.72, 0, 'corner'], [0.88, 0.02], [1, 0.045]],
    nose: [[low, 0.12], [low + 0.14, 0.05], [H * 0.36, 0.015], [H * 0.555, 0.02]], tail: [[low + 0.05, 0.12], [low + 0.18, 0.05], [H * 0.4, 0], [H * 0.615, 0.03]],
    cabin: { screenBow: [0.12, 0.08], heelBow: [0.1, 0.07], screenCorner: [0.12, 0.1], heelCorner: [0.14, 0.12], bulge: [0.015, 0.02, 0.02] },
  }, tune);
};

/** Upright tail of cars with a tailgate. */
const tailOf = (size: CarSize, top: number): CurvePoint[] => {
  const low = size.clearance ?? 0.19, h = size.height * top - low;
  return [[low + 0.05, 0.08], [low + h * 0.2, 0.015], [low + h * 0.36, 0], [low + h * 0.46, 0.006, 'corner'], [low + h * 0.52, 0.04, 'corner'], [low + h * 0.75, 0.05], [low + h, 0.06]];
};

/** Points along a line moved by a constant: `shift(belt, 0.03)`. */
export const shift = (line: readonly CurvePoint[], dy: number): CurvePoint[] => line.map(([x, y, c]) => [x, y + dy, c] as CurvePoint);
