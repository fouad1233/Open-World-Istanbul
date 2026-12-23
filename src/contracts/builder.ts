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
}

export interface OpeningSpec {
  /** Centre, measured from the left end as seen from outside. */
  x: number;
  /** Sill height. */
  y: number;
  w: number;
  h: number;
  shape?: 'rect' | 'round' | 'pointed' | 'ogee' | 'segmental' | 'circle';
}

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
  tube(path: readonly Vec3[], radius: number, opts?: { segments?: number; closed?: boolean }): this;
  /** Skin over cross-sections: hulls, car bodies, fuselages. */
  loft(sections: readonly LoftSection[], opts?: { smooth?: boolean; capStart?: boolean; capEnd?: boolean; closed?: boolean }): this;
  /** Hanging cable between two points. */
  cable(a: Vec3, b: Vec3, sag: number, radius: number, segments?: number): this;
  tri(a: Vec3, b: Vec3, c: Vec3): this;
  /** Counter-clockwise seen from the front. */
  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3): this;
  polygon(points: readonly Vec3[]): this;
  /** Hipped, gabled or pyramid roof over a w x d rectangle, eaves at y = 0. */
  roof(kind: 'hip' | 'gable' | 'pyramid' | 'shed', w: number, d: number, h: number, opts?: PrimitiveOptions & { overhang?: number; thickness?: number }): this;
  /** Straight wall centred in x. Its outer face lies on z = 0 and looks to -Z; the thickness goes inwards (+Z). Openings are real holes. */
  wall(length: number, h: number, thickness: number, openings?: readonly OpeningSpec[], opts?: PrimitiveOptions & { glass?: string; frame?: string; reveal?: number }): this;
  /** Block with an arched opening w x h, passage along z, centred. `pier` = side width, `top` = masonry above the crown. */
  arch(w: number, h: number, depth: number, opts?: PrimitiveOptions & { shape?: 'round' | 'pointed' | 'ogee' | 'segmental'; pier?: number; top?: number }): this;
  /** Climbs from the front edge (z = 0) towards +Z. */
  stairs(w: number, rise: number, run: number, steps: number, opts?: PrimitiveOptions & { solid?: boolean }): this;
  /** Merges raw triangles; positions are in the current frame. */
  mesh(positions: ArrayLike<number>, indices: ArrayLike<number>, opts?: { normals?: ArrayLike<number>; uvs?: ArrayLike<number>; smooth?: boolean }): this;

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
