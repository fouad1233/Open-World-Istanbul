/** Starting drawings for the usual body types; a vehicle overrides the lines that give it its own face. */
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

const merge = (base: CarShape, tune: CarTune = {}): CarShape => ({ ...base, ...tune, cabin: { ...base.cabin, ...tune.cabin } });

/** Three-box saloon: bonnet, cabin, boot. */
export function saloonShape(size: CarSize, tune?: CarTune): CarShape {
  const { length: L, width: W, height: H } = size;
  const front = -L / 2, back = L / 2, fa = front + size.frontOverhang, ra = fa + size.wheelbase, low = size.clearance ?? 0.19;
  const w = W / 2;
  return merge({
    length: L, width: W, height: H, frontAxle: fa, rearAxle: ra, wheel: size.wheel, tuck: 0.015, archGap: 0.04, flare: [0.022, 0.02],
    sill: [[front, low + 0.02], [fa - 0.4, low], [fa + 0.4, low - 0.01], [ra - 0.4, low], [ra + 0.4, low + 0.03], [back, low + 0.09]],
    spine: [[front, H * 0.485], [front + 0.25, H * 0.535], [fa, H * 0.6], [fa + 0.45, H * 0.645], [0, H * 0.68], [ra + 0.2, H * 0.705], [back - 0.25, H * 0.705], [back, H * 0.69]],
    belt: [[front, H * 0.465], [front + 0.25, H * 0.5], [fa, H * 0.56], [fa + 0.5, H * 0.61], [0, H * 0.635], [ra - 0.2, H * 0.665], [ra + 0.5, H * 0.68], [back, H * 0.665]],
    waist: [[front, w * 0.9], [fa, w * 0.972], [-0.2, w * 0.985], [ra - 0.2, w * 0.985], [back, w * 0.88]],
    flank: [[0, 0.075], [0.1, 0.04], [0.24, 0.022, 'corner'], [0.45, 0.012], [0.7, 0.004, 'corner'], [0.86, 0.03], [1, 0.062]],
    nose: [[low, 0.07], [0.3, 0.02], [0.45, 0], [0.56, 0.01], [H * 0.485, 0.09]],
    tail: [[low + 0.05, 0.08], [0.38, 0.015], [0.52, 0], [0.68, 0.02], [0.85, 0.045], [H * 0.69, 0.035]],
    noseBow: 0.26, noseCorner: 0.3, tailBow: 0.17, tailCorner: 0.24, shoulder: [0.055, 0.05, 0.05], crown: 0.55,
    cabin: {
      cowl: fa + 0.28, header: fa + 1.08, roofEnd: ra - 0.17, heel: ra + 0.4,
      roof: [[fa + 1.0, H * 0.945], [fa + 1.35, H * 0.985], [fa + 1.75, H], [ra - 0.55, H * 0.975], [ra - 0.15, H * 0.925]],
      roofDrop: 0.05, roofWidth: [[fa + 1, W * 0.315], [fa + 1.6, W * 0.33], [ra - 0.2, W * 0.31]], seat: 0.012,
      screenBow: [0.3, 0.13], heelBow: [0.22, 0.12], screenCorner: [0.16, 0.12], heelCorner: [0.22, 0.16], bulge: [0.022, 0.035, 0.04], shoulder: [0.07, 0.05, 0.05],
    },
  }, tune);
}

/** Points along a line moved by a constant: `shift(belt, 0.03)`. */
export const shift = (line: readonly CurvePoint[], dy: number): CurvePoint[] => line.map(([x, y, c]) => [x, y + dy, c] as CurvePoint);
