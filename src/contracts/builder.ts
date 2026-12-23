/**
 * The modelling language of the project; implementation and cheat sheet in `@kit/model`.
 *
 * Every call draws in the current transform with the current material and tint. Primitives stand ON y = 0
 * of the current frame and are centred in x and z unless noted. Angles are radians.
 */
import type { ColliderShape, Lod, ModelLight, ModelSign } from './model.ts';
import type { Vec2, Vec3 } from './common.ts';

export interface PrimitiveOptions {
  /** Offset inside the current frame. */
  x?: number;
  y?: number;
  z?: number;
  /** Rotation about +Y. */
  ry?: number;
}

export interface BoxOptions extends PrimitiveOptions {
  /** Edge chamfer. */
  bevel?: number;
  /** Radius of soft, smoothly shaded edges and corners: appliances, cushions, plastic. A plain box from LOD 1 on; ignores `skip`. */
  round?: number;
  /** Faces to leave out, for hidden sides: any of `t b l r f k` (k = back). */
  skip?: string;
  /** Top size factor for tapered blocks. */
  taper?: number | Vec2;
}

export interface RoundOptions extends PrimitiveOptions {
  /** Sides; reduced automatically at lower detail. */
  segments?: number;
  /** Start and sweep angle for partial shapes. */
  start?: number;
  sweep?: number;
  /** `false` leaves the ends open. */
  caps?: boolean;
  /** Flat facets instead of smooth shading. */
  flat?: boolean;
}

export interface ExtrudeOptions extends PrimitiveOptions {
  holes?: ReadonlyArray<readonly Vec2[]>;
  bevel?: number;
  /** Which ends to close. Default both. */
  caps?: 'both' | 'top' | 'bottom' | 'none';
  /** Scale of the top outline. */
  taper?: number;
  smooth?: boolean;
}

export interface LoftSection {
  /** Position along the loft axis (z). */
  z: number;
  /** Closed outline in x, y; every section has the same number of points. */
  outline: readonly Vec2[];
  /** A hard edge across the body at this section: foot of the windscreen, tail lip. */
  crease?: boolean;
}

export interface LoftOptions {
  smooth?: boolean;
  capStart?: boolean;
  capEnd?: boolean;
  /** `false`: the outline is an open strip, not a ring. */
  closed?: boolean;
  /** The outlines are right halves (x >= 0) from the bottom middle to the top middle; the left side is added. */
  mirror?: boolean;
  /** Smooth sections put between two given ones; halved at LOD 1, none at LOD 2. */
  between?: number;
  /** Smooth points put between two given outline points; halved at LOD 1, none at LOD 2. */
  around?: number;
  /** Outline points that run as a sharp line from front to back: shoulder line, sill, chine. */
  crease?: readonly number[];
  /**
   * Material per patch: `band` = outline edge that starts at point `band`, `section` = space after that section, both counted
   * in the points and sections as given. `null` leaves a hole, `undefined` keeps the current material.
   */
  skin?: (band: number, section: number) => string | null | undefined;
  /** Round cuts through the lower sides at both flanks, with a lining `depth` deep. */
  arches?: ReadonlyArray<{ z: number; y: number; r: number; depth?: number; lining?: string }>;
}

export type OpeningShape = 'rect' | 'round' | 'pointed' | 'ogee' | 'segmental' | 'circle';

export type LatticePattern = 'grid' | 'diamond' | 'vertical' | 'horizontal' | 'hex';

export interface LatticeOptions {
  pattern?: LatticePattern;
  /** Distance of the bars; across and up when two are given. */
  step?: number | Vec2;
  /** Width of one bar. */
  bar?: number;
  /** Thickness of the panel. */
  depth?: number;
  /** Width of the border; 0 = none. */
  border?: number;
  shape?: OpeningShape;
}

export interface WindowOptions {
  shape?: OpeningShape;
  /** Sashes and glazing bars: columns, rows. */
  panes?: Vec2;
  /** Materials. `glass: 'none'` leaves it out. */
  frame?: string;
  glass?: string;
  /** Material of surround, sill and hood. */
  trim?: string;
  /** Width of the raised surround. 0 = none. */
  surround?: number;
  sill?: boolean;
  hood?: 'none' | 'flat' | 'pediment';
  /** Opening angle of louvred shutters at both sides: 0 closed, PI flat on the wall. */
  shutters?: number;
  shutter?: string;
  /** Iron bars in front of the glass. */
  grille?: LatticePattern | LatticeOptions;
}

export interface DoorOptions {
  shape?: OpeningShape;
  /** `panel` raised fields, `carved` star lattice as on Ottoman portals, `glass` glazed frame, `iron` scrolls before glass, `roller` shop shutter. */
  style?: 'panel' | 'carved' | 'glass' | 'iron' | 'roller';
  leaves?: 1 | 2;
  /** Material of the leaves. */
  leaf?: string;
  /** Material of the fixed frame. */
  frame?: string;
  trim?: string;
  surround?: number;
  /** Opening angle of the leaves, inwards. */
  open?: number;
  /** Height of the glazed part above the leaves. */
  fanlight?: number;
}

export interface OpeningSpec {
  /** Centre, measured from the left end as seen from outside. */
  x: number;
  /** Sill height. */
  y: number;
  w: number;
  h: number;
  shape?: OpeningShape;
  /** What stands in the opening instead of the plain glass and frame of the wall. */
  window?: Omit<WindowOptions, 'shape'>;
  door?: Omit<DoorOptions, 'shape'>;
}

export interface CardOptions extends PrimitiveOptions {
  /** Quads through one vertical axis: 1 = single, 2 = crossed, 3 = star. */
  cross?: number;
  /** Curl of the top towards the front, radians: drooping leaf, awning. */
  bend?: number;
  /** Depth of a sideways wave, metres: flag, curtain. */
  wave?: number;
  /** Part of the picture: left, bottom, right, top. Default 0, 0, 1, 1. */
  uv?: readonly [number, number, number, number];
  /** 0..1: turns the normals away from the foot, so a bunch of leaves is lit like one round volume. */
  soft?: number;
}

export interface BalustradeOptions {
  /** `bars` iron, `turned` stone or wood balusters, `glass` panes, `lattice` pierced panels as on minaret balconies. */
  style?: 'bars' | 'turned' | 'glass' | 'lattice';
  h?: number;
  /** Distance of the posts. */
  post?: number;
  /** Distance of bars or balusters. */
  step?: number;
  closed?: boolean;
  lattice?: LatticeOptions;
}

export interface WarpSpec {
  /** Size in x and z at the top, 1 = unchanged. */
  taper?: number | Vec2;
  /** Turn about +Y from the bottom to the top. */
  twist?: number;
  /** x and z offset of the top, growing with the square of the height: a palm, a leaning mast. */
  lean?: Vec2;
  /** Curls x round a vertical axis `bend` metres behind the front face; negative = in front of it. */
  bend?: number;
}

export interface CutPlane {
  /** A point on the plane. */
  at: Vec3;
  /** Points to the side that is thrown away. */
  normal: Vec3;
}

/** Roof and wall equipment. */
export type Greeble = 'ac' | 'tank' | 'solar' | 'dish' | 'vent' | 'chimney' | 'antenna' | 'hatch';

export interface ModelBuilderApi {
  readonly lod: Lod;
  /** True at LOD 0; wrap small details in it. */
  readonly detail: boolean;
  /** Deterministic random numbers for this model. */
  random(min?: number, max?: number): number;

  /* ---- state ---- */
  /** Material id from `@kit/materials`; resets the tint to the material default. */
  mat(id: string, tint?: string): this;
  tint(color: string): this;
  /** Multiplies texture scale for following calls. */
  uvScale(k: number): this;
  /** Ambient occlusion for following calls: 1 = open, 0.5 = deep corner. */
  ao(k: number): this;
  /** Runs `fn` in a child frame. Position, then Euler XYZ rotation, then scale. */
  at(x: number, y: number, z: number, fn: (b: this) => void): this;
  at(t: { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; s?: number | Vec3 }, fn: (b: this) => void): this;
  /** `fn` drawn `count` times, moved by the step each time. */
  repeat(count: number, step: Vec3, fn: (b: this, i: number) => void): this;
  /** `fn` drawn around +Y at a radius, looking outwards (-Z away from the centre). */
  ring(count: number, radius: number, fn: (b: this, i: number, angle: number) => void, opts?: { start?: number; sweep?: number }): this;
  /** `fn` drawn twice, mirrored in x. */
  mirrorX(fn: (b: this, side: 1 | -1) => void): this;
  /** Movable part with its own pivot; find it later with `ModelInstance.node(name)`. */
  node(name: string, pivot: Vec3, fn: (b: this) => void): this;
  /** Geometry once, drawn many times: columns, windows, bollards. */
  instances(transforms: ReadonlyArray<{ x: number; y?: number; z: number; ry?: number; s?: number }>, fn: (b: this) => void): this;

  /* ---- primitives ---- */
  box(w: number, h: number, d: number, opts?: BoxOptions): this;
  cylinder(radius: number, h: number, opts?: RoundOptions & { top?: number }): this;
  cone(radius: number, h: number, opts?: RoundOptions): this;
  sphere(radius: number, opts?: RoundOptions & { squash?: number }): this;
  /** Half sphere or raised dome standing on y = 0. `rise` defaults to the radius. */
  dome(radius: number, opts?: RoundOptions & { rise?: number; ribs?: number }): this;
  torus(radius: number, tube: number, opts?: RoundOptions): this;
  /** Revolves `[radius, y]` points about +Y. */
  lathe(profile: readonly Vec2[], opts?: RoundOptions): this;
  /** Vertical prism over an outline in x, z. */
  extrude(outline: readonly Vec2[], h: number, opts?: ExtrudeOptions): this;
  /** Moves a profile (x = outwards, y = up) along a path: cornices, kerbs, rails. */
  sweep(profile: readonly Vec2[], path: readonly Vec3[], opts?: { closed?: boolean; capEnds?: boolean; smooth?: boolean }): this;
  /** Round bar or pipe. `elbow` rounds the corners with this bending radius, `collar` puts thicker joints of this radius there. */
  tube(path: readonly Vec3[], radius: number, opts?: { segments?: number; closed?: boolean; elbow?: number; collar?: number }): this;
  /** Skin over cross-sections: hulls, car bodies, fuselages. */
  loft(sections: readonly LoftSection[], opts?: LoftOptions): this;
  /** Hanging cable between two points. */
  cable(a: Vec3, b: Vec3, sag: number, radius: number, segments?: number): this;
  tri(a: Vec3, b: Vec3, c: Vec3): this;
  /** Counter-clockwise seen from the front. */
  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3): this;
  polygon(points: readonly Vec3[]): this;
  /** Hipped, gabled or pyramid roof over a w x d rectangle, eaves at y = 0. */
  roof(kind: 'hip' | 'gable' | 'pyramid' | 'shed', w: number, d: number, h: number, opts?: PrimitiveOptions & { overhang?: number; thickness?: number }): this;
  /**
   * Straight wall centred in x. Its outer face lies on z = 0 and looks to -Z; the thickness goes inwards (+Z). Openings are real holes.
   * With `radius` the wall runs round an axis that far behind its face (negative = in front, a hollow wall); `length` is measured on the outer face.
   */
  wall(length: number, h: number, thickness: number, openings?: readonly OpeningSpec[], opts?: PrimitiveOptions & { glass?: string; frame?: string; reveal?: number; radius?: number }): this;
  /** Block with an arched opening w x h, passage along z, centred. `pier` = side width, `top` = masonry above the crown. */
  arch(w: number, h: number, depth: number, opts?: PrimitiveOptions & { shape?: 'round' | 'pointed' | 'ogee' | 'segmental'; pier?: number; top?: number }): this;
  /** Climbs from the front edge (z = 0) towards +Z. */
  stairs(w: number, rise: number, run: number, steps: number, opts?: PrimitiveOptions & { solid?: boolean }): this;
  /** Merges raw triangles; positions are in the current frame. */
  mesh(positions: ArrayLike<number>, indices: ArrayLike<number>, opts?: { normals?: ArrayLike<number>; uvs?: ArrayLike<number>; smooth?: boolean }): this;

  /** Quads with texture coordinates 0..1, foot at y = 0, seen from both sides: leaves, flags, posters, decals. */
  card(w: number, h: number, opts?: CardOptions): this;
  /** Panel of crossing bars: grille, wooden lattice, pierced marble. Fewer bars at LOD 1, gone at LOD 2. */
  lattice(w: number, h: number, opts?: PrimitiveOptions & LatticeOptions): this;
  /** Runs `fn` at even distances of about `step` metres along a path, front to the right of the way (outwards when the path runs counter-clockwise). */
  along(path: readonly Vec3[], step: number, fn: (b: this, i: number) => void, opts?: { closed?: boolean; ends?: boolean }): this;
  /** Railing with posts, rail and filling along a path on the floor. */
  balustrade(path: readonly Vec3[], opts?: BalustradeOptions): this;
  /** Laid rope along a path; two points and `sag` hang by themselves. A plain tube from LOD 1 on. */
  rope(path: readonly Vec3[], radius: number, opts?: { sag?: number; strands?: number; pitch?: number; closed?: boolean }): this;
  /** Chain of round wire with radius `wire`; `link` = outer length of a link. A plain tube from LOD 1 on. */
  chain(path: readonly Vec3[], wire: number, opts?: { sag?: number; link?: number }): this;
  /** Raised block letters, Turkish alphabet included, `size` metres high; back on z = 0, read from the front. Capitals stand on y = 0, the tails of ş, ç and g hang below. */
  text(text: string, size: number, opts?: PrimitiveOptions & { depth?: number; weight?: number; spacing?: number; align?: 'left' | 'center' | 'right' }): this;
  /** Ready window on a flat wall face (z = 0), sill at y = 0. One quad at LOD 1. In a `wall`, give the opening a `window` instead. */
  window(w: number, h: number, opts?: PrimitiveOptions & WindowOptions): this;
  /** Ready door on a flat wall face (z = 0). One quad at LOD 1. In a `wall`, give the opening a `door` instead. */
  door(w: number, h: number, opts?: PrimitiveOptions & DoorOptions): this;
  /** One piece of roof or wall equipment, foot at y = 0. */
  greeble(kind: Greeble, opts?: PrimitiveOptions): this;
  /** Scatters equipment over a w x d roof at y = 0 without overlaps. */
  clutter(w: number, d: number, opts?: { kinds?: readonly Greeble[]; count?: number }): this;

  /* ---- changes to a part ---- */
  /** Draws `fn`, then tapers, twists, leans or bends it, or moves every point with your own function. Faces are divided every `step` metres as needed. */
  warp(how: WarpSpec | ((x: number, y: number, z: number) => Vec3), fn: (b: this) => void, opts?: { step?: number }): this;
  /** Draws `fn` without what lies in front of the planes. `cap` closes the cut of solid bodies, in the current or the named material. */
  clip(planes: CutPlane | readonly CutPlane[], fn: (b: this) => void, opts?: { cap?: boolean | string }): this;

  /* ---- meaning ---- */
  sign(text: string, w: number, h: number, opts?: PrimitiveOptions & Partial<Omit<ModelSign, 'text' | 'corners'>>): this;
  light(at: Vec3, opts: Partial<Omit<ModelLight, 'position'>>): this;
  anchor(name: string, at: Vec3, yaw?: number): this;
  /** Shapes are in the current frame. */
  collide(shape: ColliderShape): this;
  /** Box collider, same placement rules as `box`. */
  collideBox(w: number, h: number, d: number, opts?: PrimitiveOptions): this;
  collideCylinder(radius: number, h: number, opts?: PrimitiveOptions): this;
  /** Uses the triangles drawn inside `fn` as collision mesh. */
  solid(fn: (b: this) => void): this;
}
