/** Plants as pictures that turn to the camera, 64 to an instance; and the same pictures turned to the sun as shadows. */
import type { DataArrayTexture, Node } from 'three/webgpu';
import { asin, atan, attribute, cos, dFdx, dFdy, exp2, float, floor, Fn, fract, hash, int, ivec2, mix, normalLocal, positionWorld, select, sin, smoothstep, texture, textureLoad, transformNormalToView, varyingProperty, vec2, vec3, vec4, vertexIndex } from 'three/tsl';
import { globals, weather } from '@kit/render/index.ts';
import { PlantMaterial } from './lamp-shade.ts';
import { BLOCK } from './instance.ts';
import { AROUND, COLUMNS, ELEVATIONS, FRAME, ROWS, type PictureAtlas } from './picture-atlas.ts';
import { cosSin, own, ownColor, readCode, standing, turn, way, type F, type I, type PlantScene, type V2, type V3, type V4 } from './plant-nodes.ts';
import { COMPLETE, PICTURE, SHADOW } from './reach.ts';

type Out<T> = T & { assign(v: T): void };
const out = <T>(type: string, name: string): Out<T> => varyingProperty(type as 'float', name) as unknown as Out<T>;

/** The leaves of a spot look into different directions. What their average has lost in length belongs to the part towards the eye as well. */
const FACING = 0.65;
/** Leaves shade each other more than a flat picture knows. Measured against the leaves the picture takes the place of (`dev/`). */
const DIM = 0.87;
/** Alpha from which a spot is solid, near and far, and how much that differs from spot to spot: so a crown keeps its small holes and covers as much as its leaves did. */
const SOLID = [0.545, 0.3] as const, UNEVEN = 0.45;

/** `blocks` holds 64 plants per row; `lonely` = the plants never exist as leaves (woods on the horizon). */
export function pictureMaterial(scene: PlantScene, atlas: PictureAtlas, blocks: DataArrayTexture, o: { shadow?: boolean; lonely?: boolean } = {}): PlantMaterial {
  const corner = out<V2>('vec2', 'vPicCorner'), view = out<V4>('vec4', 'vPicView'), spin = out<V4>('vec4', 'vPicSpin'), tint = out<V3>('vec3', 'vPicTint');
  const m = new PlantMaterial(float(0));

  const place = Fn(() => {
    const number = attribute<'float'>('block', 'float'), coming = number.lessThan(0), block = coming.select(number.add(1).negate(), number).toInt(), v = int(vertexIndex), k = v.mod(int(4)).toVar();
    const plant = (textureLoad(blocks, ivec2(v.div(int(4)), block.mod(int(BLOCK)))).depth(block.div(int(BLOCK))) as unknown as V4).toVar();
    const code = readCode(plant.w.max(0) as F), shape = scene.shape(code.shape).toVar(), seed = code.yaw.add(code.scale.mul(9.7)).toVar();
    const foot = plant.xyz.sub(scene.anchor).toVar(), height = shape.x.mul(code.scale).toVar();
    const to = scene.eye.sub(foot.add(vec3(0, height.mul(0.4), 0))).toVar(), distance = to.length().toVar(), near = distance.div(shape.w.mul(own(code.yaw))).toVar() as unknown as F;
    const alive = o.shadow
      ? near.greaterThan(SHADOW[0]).and(distance.lessThan(scene.shadowReach)).select(float(1), float(0))
      : o.lonely ? standing(distance, code.rank, scene.fullFar, float(1) as F).mul(smoothstep(0.85, 1, distance.div(scene.farEnd)).oneMinus()) : standing(distance, code.rank, scene.full, shape.w);
    const level = o.lonely ? float(1) : way(near, o.shadow ? SHADOW : PICTURE).div(COMPLETE).min(1);
    // Those that stay stand in for those that are gone.
    const wide = o.shadow ? float(1) : o.lonely ? distance.div(scene.fullFar).max(1).pow(0.45).mul(2.3) : distance.div(scene.full).max(1).pow(0.45).min(2.4);
    const size = alive.mul(plant.w.greaterThanEqual(0).and(level.greaterThan(0)).select(float(1), float(0))).toVar();

    const look = (o.shadow ? globals.sunDirection : to.div(distance)).toVar() as unknown as V3;
    const flat = vec3(look.x, look.y.max(0), look.z).normalize().toVar(), elevation = asin(flat.y.clamp(0, 1)).toVar();
    const right = vec3(flat.z, 0, flat.x.negate()).normalize().toVar(), up = vec3(flat.y.mul(right.z), flat.z.mul(right.x).sub(flat.x.mul(right.z)), flat.y.negate().mul(right.x)).toVar();
    const cx = k.equal(int(0)).or(k.equal(int(3))).select(float(-1), float(1)), cy = k.lessThan(int(2)).select(float(-1), float(1));
    const radius = shape.y.mul(code.scale).toVar(), halfHeight = height.mul(cos(elevation)).mul(0.5).add(radius.mul(wide).mul(sin(elevation)));
    const p = right.mul(cx.mul(radius).mul(wide).mul(FRAME)).add(up.mul(cy.mul(halfHeight).mul(FRAME))).add(flat.mul(o.shadow ? 0 : radius.mul(0.35)));

    const [c, s] = cosSin(code.yaw), local = turn(flat, c, s.negate() as F).toVar();
    const around = fract(atan(local.x, local.z).div(Math.PI * 2).add(1)).mul(AROUND), [e0, e1, e2] = ELEVATIONS;
    const row = select(elevation.lessThan(e1), elevation.sub(e0).div(e1 - e0), elevation.sub(e1).div(e2 - e1).add(1)).clamp(0, 2);
    corner.assign(vec2(cx, cy) as V2);
    view.assign(vec4(around, row, code.shape, o.shadow ? level : level.mul(coming.select(scene.coming, 1))) as V4);
    spin.assign(vec4(c, s, radius, height) as V4);
    tint.assign(ownColor(seed, code.rank));
    (normalLocal as unknown as Out<V3>).assign(vec3(flat.x.mul(0.5), 0.8, flat.z.mul(0.5)).normalize() as unknown as V3);
    // It leans like the leaves before it, but does not swing: that would be less than a pixel.
    const wind = globals.wind.xz.mul(0.005).mul(cy.add(1)).mul(shape.z).mul(o.shadow ? 0 : 1);
    return foot.add(vec3(wind.x, height.mul(0.5), wind.y)).add(p.mul(size));
  });

  /** Two neighbouring pictures share the pixels while the view passes from one to the other. */
  const pick = (value: F, noise: F): F => {
    const whole = floor(value);
    return whole.add(smoothstep(0.34, 0.66, value.sub(whole)).greaterThan(noise).select(float(1), float(0))) as F;
  };
  const shape = view.z.add(0.5).floor(), column = shape.mod(COLUMNS), line = shape.div(COLUMNS).floor();
  const inside = vec2(corner.x.mul(0.5).add(0.5), corner.y.mul(-0.5).add(0.5)), across = dFdx(inside).mul(vec2(...atlas.cell)).length(), down = dFdy(inside).mul(vec2(...atlas.cell)).length(), texels = across.max(down).toVar() as unknown as F;
  // Dice for every spot of the plant, never smaller than a pixel. They belong to the plant and not to the screen, so nothing runs through the crown while it moves.
  const spot = floor(inside.mul(vec2(...atlas.cell)).div(exp2(texels.max(1).log2().ceil()))), dice = hash(spot.x.add(spot.y.mul(131)).add(shape.mul(17389))).toVar() as unknown as F;
  const a = pick(view.x, dice).mod(AROUND), e = pick(view.y, fract(dice.mul(7).add(0.5)) as F), cells = vec2(COLUMNS * AROUND, ROWS * ELEVATIONS.length);
  const at = vec2(column.mul(AROUND).add(a), line.mul(ELEVATIONS.length).add(e)).add(inside.clamp(0.008, 0.992)).div(cells);
  // The jump between two pictures must not choose a blurred level, so the steps come from the smooth coordinate.
  const dx = dFdx(inside).div(cells), dy = dFdy(inside).div(cells), read = (t: PictureAtlas['color']): V4 => (texture(t, at) as unknown as { grad(x: Node, y: Node): V4 }).grad(dx, dy);
  const c = read(atlas.color).toVar(), solid = c.a.greaterThan(mix(SOLID[0], SOLID[1], across.mul(down).max(0.25).log2().mul(0.5).add(1).div(4).clamp()).add(fract(dice.mul(29)).sub(0.5).mul(UNEVEN))).and(fract(dice.mul(13)).lessThan(view.w));

  if (o.shadow) {
    m.positionNode = vec3(0, 0, 0);
    (m as unknown as { castShadowPositionNode: Node }).castShadowPositionNode = place();
    (m as unknown as { maskShadowNode: Node }).maskShadowNode = solid;
    m.colorNode = vec3(0.1);
    return m;
  }
  m.positionNode = place();
  m.maskNode = solid;
  const n = read(atlas.normal).div(c.a.max(0.05)).toVar(), nx = n.x.mul(2).sub(1), ny = n.z.mul(2).sub(1), nz = nx.mul(nx).add(ny.mul(ny)).oneMinus().max(0.02).sqrt().mul(FACING);
  m.leaf = n.w as F;
  // Back from the frame of the picture into that of the plant; the same axes as in `picture-atlas.ts`.
  const around = a.mul((Math.PI * 2) / AROUND), sa = sin(around), ca = cos(around), [low, middle, high] = ELEVATIONS, tilt = select(e.lessThan(0.5), low, select(e.lessThan(1.5), middle, high)), se = sin(tilt), ce = cos(tilt);
  const local = vec3(ca, 0, sa.negate()).mul(nx).add(vec3(sa.mul(se).negate(), ce, ca.mul(se).negate()).mul(ny)).add(vec3(sa.mul(ce), se, ca.mul(ce)).mul(nz));
  const w = weather({ color: c.rgb.div(c.a.max(0.05)).pow(2).mul(tint).mul(DIM) as V3, roughness: float(0.85), metalness: float(0), normal: vec3(0, 0, 1) }, { height: float(0.5), open: n.y as F });
  m.colorNode = w.color;
  m.roughnessNode = w.roughness;
  m.metalnessNode = float(0);
  m.normalNode = transformNormalToView(turn(local as V3, spin.x, spin.y)).normalize();
  m.aoNode = n.y;
  // Its own shadow picture cuts through the middle of the plant; look for shadows in front of it.
  (m as unknown as { receivedShadowPositionNode: Node }).receivedShadowPositionNode = positionWorld.add(globals.sunDirection.mul(spin.z.mul(1.3)));
  return m;
}
