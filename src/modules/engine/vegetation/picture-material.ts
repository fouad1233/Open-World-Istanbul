/** Plants as pictures that turn to the camera, 64 to an instance; and the same pictures turned to the sun as shadows. */
import type { DataArrayTexture, Node } from 'three/webgpu';
import { asin, atan, attribute, cos, dFdx, dFdy, float, floor, Fn, fract, int, ivec2, mix, normalLocal, positionWorld, select, sin, smoothstep, texture, textureLoad, transformNormalToView, varyingProperty, vec2, vec3, vec4, vertexIndex } from 'three/tsl';
import { LeafMaterial } from '@kit/render/foliage.ts';
import { globals, weather } from '@kit/render/index.ts';
import { BLOCK } from './instance.ts';
import { AROUND, COLUMNS, ELEVATIONS, FRAME, ROWS, type PictureAtlas } from './picture-atlas.ts';
import { cosSin, grain, grain2, ownColor, readCode, standing, turn, type F, type I, type PlantScene, type V2, type V3, type V4 } from './plant-nodes.ts';
import { BLEND, LEAF_SHADOW, TO_PICTURE } from './reach.ts';

type Out<T> = T & { assign(v: T): void };
const out = <T>(type: string, name: string): Out<T> => varyingProperty(type as 'float', name) as unknown as Out<T>;

/** `blocks` holds 64 plants per row; `lonely` = the plants never exist as leaves (woods on the horizon). */
export function pictureMaterial(scene: PlantScene, atlas: PictureAtlas, blocks: DataArrayTexture, o: { shadow?: boolean; lonely?: boolean } = {}): LeafMaterial {
  const corner = out<V2>('vec2', 'vPicCorner'), view = out<V4>('vec4', 'vPicView'), spin = out<V4>('vec4', 'vPicSpin'), tint = out<V3>('vec3', 'vPicTint');
  const m = new LeafMaterial(float(0.7));

  const place = Fn(() => {
    const number = attribute<'float'>('block', 'float'), coming = number.lessThan(0), block = coming.select(number.add(1).negate(), number).toInt(), v = int(vertexIndex), k = v.mod(int(4)).toVar();
    const plant = (textureLoad(blocks, ivec2(v.div(int(4)), block.mod(int(BLOCK)))).depth(block.div(int(BLOCK))) as unknown as V4).toVar();
    const code = readCode(plant.w.max(0) as F), shape = scene.shape(code.shape).toVar(), seed = code.yaw.add(code.scale.mul(9.7)).toVar();
    const foot = plant.xyz.sub(scene.anchor).toVar(), height = shape.x.mul(code.scale).toVar();
    const to = scene.eye.sub(foot.add(vec3(0, height.mul(0.4), 0))).toVar(), distance = to.length().toVar(), near = distance.div(shape.w).toVar();
    const alive = o.shadow
      ? near.greaterThan(LEAF_SHADOW).and(distance.lessThan(scene.shadowReach)).select(float(1), float(0))
      : o.lonely ? standing(distance, code.rank, scene.fullFar, float(1) as F).mul(smoothstep(0.85, 1, distance.div(scene.farEnd)).oneMinus()) : standing(distance, code.rank, scene.full, shape.w);
    const level = o.lonely ? float(1) : smoothstep(TO_PICTURE * (1 - BLEND), TO_PICTURE, near);
    // Those that stay stand in for those that are gone.
    const wide = o.shadow ? float(1) : o.lonely ? distance.div(scene.fullFar).max(1).pow(0.45).mul(2.3) : distance.div(scene.full).max(1).pow(0.45).min(2.4);
    const size = alive.mul(plant.w.greaterThanEqual(0).and(o.shadow ? alive.greaterThan(0) : level.greaterThan(0)).select(float(1), float(0))).toVar();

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
    view.assign(vec4(around, row, code.shape, level.mul(coming.select(scene.coming, 1))) as V4);
    spin.assign(vec4(c, s, radius, height) as V4);
    tint.assign(ownColor(seed, code.rank));
    (normalLocal as unknown as Out<V3>).assign(vec3(flat.x.mul(0.5), 0.8, flat.z.mul(0.5)).normalize() as unknown as V3);
    const wind = globals.wind.xz.mul(0.01).mul(sin(globals.time.mul(0.9).add(seed.mul(17))).mul(0.4).add(0.6)).mul(cy.add(1)).mul(o.shadow ? 0 : 0.5);
    return foot.add(vec3(wind.x, height.mul(0.5), wind.y)).add(p.mul(size));
  });

  /** Two neighbouring pictures share the pixels while the view passes from one to the other. */
  const pick = (value: F, noise: F): F => {
    const whole = floor(value);
    return whole.add(smoothstep(0.34, 0.66, value.sub(whole)).greaterThan(noise).select(float(1), float(0))) as F;
  };
  const shape = view.z.add(0.5).floor(), column = shape.mod(COLUMNS), line = shape.div(COLUMNS).floor();
  const a = pick(view.x, o.shadow ? (float(0.5) as F) : (grain2() as unknown as F)).mod(AROUND), e = pick(view.y, o.shadow ? (float(0.5) as F) : (fract(grain2().add(0.5)) as unknown as F));
  const inside = vec2(corner.x.mul(0.5).add(0.5), corner.y.mul(-0.5).add(0.5)), cells = vec2(COLUMNS * AROUND, ROWS * ELEVATIONS.length);
  const at = vec2(column.mul(AROUND).add(a), line.mul(ELEVATIONS.length).add(e)).add(inside.clamp(0.008, 0.992)).div(cells);
  // The jump between two pictures must not choose a blurred level, so the steps come from the smooth coordinate.
  const dx = dFdx(inside).div(cells), dy = dFdy(inside).div(cells), read = (t: PictureAtlas['color']): V4 => (texture(t, at) as unknown as { grad(x: Node, y: Node): V4 }).grad(dx, dy);
  const c = read(atlas.color).toVar(), texels = dFdx(inside).mul(vec2(...atlas.cell)).length().max(dFdy(inside).mul(vec2(...atlas.cell)).length());
  const solid = c.a.greaterThan(mix(0.42, 0.2, texels.max(0.5).log2().add(1).div(4).clamp()));

  if (o.shadow) {
    m.positionNode = vec3(0, 0, 0);
    (m as unknown as { castShadowPositionNode: Node }).castShadowPositionNode = place();
    (m as unknown as { maskShadowNode: Node }).maskShadowNode = solid;
    m.colorNode = vec3(0.1);
    return m;
  }
  m.positionNode = place();
  m.maskNode = solid.and(grain().lessThan(view.w));
  const n = read(atlas.normal).div(c.a.max(0.05)), nx = n.x.mul(2).sub(1), nz = n.z.mul(2).sub(1), local = vec3(nx, nx.mul(nx).add(nz.mul(nz)).oneMinus().max(0.02).sqrt(), nz);
  const w = weather({ color: c.rgb.div(c.a.max(0.05)).pow(2).mul(tint) as V3, roughness: float(0.85), metalness: float(0), normal: vec3(0, 0, 1) }, { height: float(0.5), open: n.y as F });
  m.colorNode = w.color;
  m.roughnessNode = w.roughness;
  m.metalnessNode = float(0);
  m.normalNode = transformNormalToView(turn(local as V3, spin.x, spin.y)).normalize();
  m.aoNode = n.y.mul(0.9).add(0.1);
  // Its own shadow picture cuts through the middle of the plant; look for shadows in front of it.
  (m as unknown as { receivedShadowPositionNode: Node }).receivedShadowPositionNode = positionWorld.add(globals.sunDirection.mul(spin.z.mul(1.3)));
  return m;
}
